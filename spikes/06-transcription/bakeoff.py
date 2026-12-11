"""Transcription bake-off: local Whisper turbo vs cloud engines, on the corpus
built by export_corpus.py. Prints a table of speed, WER vs reference, and
diarization quality on the synthetic call. Hypotheses go to out/hyp/<engine>/.

  python bakeoff.py --list                      # which engines are ready (keys found)
  python bakeoff.py --engines local             # local only (run with the GPU venv python)
  python bakeoff.py --engines soniox,deepgram   # cloud engines whose keys are set
  python bakeoff.py --engines all --items dict02,synthetic-call
  python bakeoff.py --score-only                # re-score saved hypotheses, no API calls

Keys (env vars; an engine without its key is skipped, never called):
  SONIOX_API_KEY       Soniox async            (model: SONIOX_MODEL, default stt-async-v6)
  OPENAI_API_KEY       OpenAI                  (OPENAI_STT_MODEL default gpt-transcribe; diarized
                                               run uses OPENAI_DIARIZE_MODEL default gpt-4o-transcribe-diarize)
  ELEVENLABS_API_KEY   ElevenLabs Scribe       (ELEVENLABS_MODEL default scribe_v3)
  DEEPGRAM_API_KEY     Deepgram                (DEEPGRAM_MODEL default nova-3)
  ASSEMBLYAI_API_KEY   AssemblyAI              (ASSEMBLYAI_MODEL default assemblyai-stt-3-7)
Model ids were checked against vendor docs on 2026-12-10; override if they moved.

Stdlib only for the cloud part (urllib). Local needs faster-whisper + CUDA.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
import uuid
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
OUT = Path(os.environ.get("BAKEOFF_OUT") or HERE / "out")
CORPUS = OUT / "corpus"

# ---------------------------------------------------------------- metrics

_NUM = {"zero": "0", "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6",
        "seven": "7", "eight": "8", "nine": "9", "ten": "10"}


def norm_words(text: str):
    t = unicodedata.normalize("NFKC", text).lower()
    t = t.replace("’", "'")
    t = re.sub(r"[^\w\s']", " ", t)
    words = [w.strip("'") for w in t.split()]
    return [_NUM.get(w, w) for w in words if w]


def wer(ref: list[str], hyp: list[str]):
    """Word error rate and counts (S, D, I) by Levenshtein on words."""
    n, m = len(ref), len(hyp)
    if n == 0:
        return (float(m > 0), 0, 0, m)
    prev = list(range(m + 1))
    ops_prev = [(0, 0, j) for j in range(m + 1)]
    for i in range(1, n + 1):
        cur = [i] + [0] * m
        ops_cur = [(0, i, 0)] + [None] * m
        for j in range(1, m + 1):
            if ref[i - 1] == hyp[j - 1]:
                cur[j], ops_cur[j] = prev[j - 1], ops_prev[j - 1]
            else:
                s, d, ins = prev[j - 1], prev[j], cur[j - 1]
                best = min(s, d, ins)
                cur[j] = best + 1
                if best == s:
                    o = ops_prev[j - 1]; ops_cur[j] = (o[0] + 1, o[1], o[2])
                elif best == d:
                    o = ops_prev[j]; ops_cur[j] = (o[0], o[1] + 1, o[2])
                else:
                    o = ops_cur[j - 1]; ops_cur[j] = (o[0], o[1], o[2] + 1)
        prev, ops_prev = cur, ops_cur
    S, D, I = ops_prev[m]
    return ((S + D + I) / n, S, D, I)


def overlap(ref, hyp):
    """Bag-of-words recall of the reference (order-free; robust to segmentation)."""
    r, h = Counter(ref), Counter(hyp)
    return sum(min(c, h[w]) for w, c in r.items()) / max(1, sum(r.values()))


def diarization_score(words, truth_turns):
    """words: [{t, speaker}] ; truth_turns: [{speaker, t_start, t_end}].
    purity   = words whose label's majority truth speaker equals their truth speaker
    coverage = per truth speaker, share held by its most common label (catches over-splitting)
    owner_ok = the label that wins the 'owner' turns wins nothing else."""
    def truth_at(t):
        for tt in truth_turns:
            if tt["t_start"] - 0.25 <= t <= tt["t_end"] + 0.25:
                return tt["speaker"]
        return None
    pairs = [(w["speaker"], truth_at(w["t"])) for w in words if w.get("speaker") is not None and w.get("t") is not None]
    pairs = [(l, s) for l, s in pairs if s is not None]
    if not pairs:
        return None
    by_label = defaultdict(Counter)
    by_truth = defaultdict(Counter)
    for l, s in pairs:
        by_label[l][s] += 1
        by_truth[s][l] += 1
    purity = sum(c.most_common(1)[0][1] for c in by_label.values()) / len(pairs)
    coverage = sum(c.most_common(1)[0][1] for c in by_truth.values()) / len(pairs)
    owner_label = by_truth["owner"].most_common(1)[0][0] if by_truth.get("owner") else None
    owner_clean = owner_label is not None and by_label[owner_label].most_common(1)[0][0] == "owner" \
        and sum(v for k, v in by_label[owner_label].items() if k != "owner") / sum(by_label[owner_label].values()) < 0.1
    return {"labels": len(by_label), "true_speakers": len(by_truth), "purity": round(purity, 3),
            "coverage": round(coverage, 3), "owner_label_clean": owner_clean}


# ---------------------------------------------------------------- http helpers

def _req(method, url, headers=None, data=None, timeout=600):
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {url} -> {e.code}: {e.read()[:400]!r}") from None
    return json.loads(body) if body else {}


def _multipart(fields: dict, file_field: str, path: Path, mime="audio/wav"):
    b = uuid.uuid4().hex
    parts = []
    for k, v in fields.items():
        vals = v if isinstance(v, list) else [v]
        for vv in vals:
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{vv}\r\n'.encode())
    parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{file_field}"; filename="{path.name}"\r\n'
                 f"Content-Type: {mime}\r\n\r\n".encode() + path.read_bytes() + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={b}"


# ---------------------------------------------------------------- engines
# Each returns {"text": str, "words": [{"t": sec, "speaker": label|None}], "raw": ...}

def run_soniox(wav: Path, lang_hints):
    key = os.environ["SONIOX_API_KEY"]
    base = "https://api.soniox.com/v1"
    H = {"Authorization": f"Bearer {key}"}
    body, ct = _multipart({}, "file", wav)
    f = _req("POST", f"{base}/files", {**H, "Content-Type": ct}, body)
    cfg = {"model": os.environ.get("SONIOX_MODEL", "stt-async-v6"), "file_id": f["id"],
           "language_hints": lang_hints, "enable_speaker_diarization": True,
           "enable_language_identification": True}
    tr = _req("POST", f"{base}/transcriptions", {**H, "Content-Type": "application/json"}, json.dumps(cfg).encode())
    while True:
        st = _req("GET", f"{base}/transcriptions/{tr['id']}", H)
        if st["status"] in ("completed", "error"):
            break
        time.sleep(2)
    if st["status"] == "error":
        raise RuntimeError(st.get("error_message"))
    res = _req("GET", f"{base}/transcriptions/{tr['id']}/transcript", H)
    for url in (f"{base}/transcriptions/{tr['id']}", f"{base}/files/{f['id']}"):  # clean up
        try:
            _req("DELETE", url, H)
        except RuntimeError:
            pass
    toks = res.get("tokens", [])
    words = [{"t": t["start_ms"] / 1000, "speaker": t.get("speaker")} for t in toks if t.get("text", "").strip()]
    return {"text": res.get("text") or "".join(t["text"] for t in toks), "words": words, "raw": res}


def run_openai(wav: Path, lang_hints, diarize=False):
    key = os.environ["OPENAI_API_KEY"]
    H = {"Authorization": f"Bearer {key}"}
    if diarize:
        fields = {"model": os.environ.get("OPENAI_DIARIZE_MODEL", "gpt-4o-transcribe-diarize"),
                  "response_format": "diarized_json", "chunking_strategy": "auto"}
    else:
        fields = {"model": os.environ.get("OPENAI_STT_MODEL", "gpt-transcribe"), "response_format": "json"}
    body, ct = _multipart(fields, "file", wav)
    res = _req("POST", "https://api.openai.com/v1/audio/transcriptions", {**H, "Content-Type": ct}, body)
    words = []
    for s in res.get("segments", []) or []:
        n = max(1, len(s.get("text", "").split()))
        for k in range(n):  # spread segment words evenly over its span
            words.append({"t": s["start"] + (s["end"] - s["start"]) * (k + 0.5) / n, "speaker": s.get("speaker")})
    return {"text": res.get("text", ""), "words": words, "raw": res}


def run_elevenlabs(wav: Path, lang_hints):
    key = os.environ["ELEVENLABS_API_KEY"]
    fields = {"model_id": os.environ.get("ELEVENLABS_MODEL", "scribe_v3"), "diarize": "true",
              "tag_audio_events": "false", "timestamps_granularity": "word"}
    body, ct = _multipart(fields, "file", wav)
    res = _req("POST", "https://api.elevenlabs.io/v1/speech-to-text", {"xi-api-key": key, "Content-Type": ct}, body)
    words = [{"t": w.get("start"), "speaker": w.get("speaker_id")} for w in res.get("words", []) if w.get("type") == "word"]
    return {"text": res.get("text", ""), "words": words, "raw": res}


def run_deepgram(wav: Path, lang_hints):
    key = os.environ["DEEPGRAM_API_KEY"]
    model = os.environ.get("DEEPGRAM_MODEL", "nova-3")
    lang = "&language=" + lang_hints[0] if len(lang_hints) == 1 else "&detect_language=true"
    url = f"https://api.deepgram.com/v1/listen?model={model}&diarize=true&smart_format=true&punctuate=true{lang}"
    res = _req("POST", url, {"Authorization": f"Token {key}", "Content-Type": "audio/wav"}, wav.read_bytes())
    alt = res["results"]["channels"][0]["alternatives"][0]
    words = [{"t": w["start"], "speaker": w.get("speaker")} for w in alt.get("words", [])]
    return {"text": alt.get("transcript", ""), "words": words, "raw": res}


def run_assemblyai(wav: Path, lang_hints):
    key = os.environ["ASSEMBLYAI_API_KEY"]
    base = "https://api.assemblyai.com/v2"
    H = {"authorization": key}
    up = _req("POST", f"{base}/upload", {**H, "Content-Type": "application/octet-stream"}, wav.read_bytes())
    cfg = {"audio_url": up["upload_url"], "speaker_labels": True, "punctuate": True,
           "speech_models": [os.environ.get("ASSEMBLYAI_MODEL", "assemblyai-stt-3-7")]}
    if len(lang_hints) == 1:
        cfg["language_code"] = lang_hints[0]
    else:
        cfg["language_detection"] = True
        cfg["language_detection_options"] = {"expected_languages": lang_hints, "code_switching": True}
    tr = _req("POST", f"{base}/transcript", {**H, "Content-Type": "application/json"}, json.dumps(cfg).encode())
    while True:
        st = _req("GET", f"{base}/transcript/{tr['id']}", H)
        if st["status"] in ("completed", "error"):
            break
        time.sleep(3)
    if st["status"] == "error":
        raise RuntimeError(st.get("error"))
    words = [{"t": w["start"] / 1000, "speaker": w.get("speaker")} for w in st.get("words", [])]
    return {"text": st.get("text", ""), "words": words, "raw": st}


_LOCAL = {}


def run_local(wav: Path, lang_hints):
    if "model" not in _LOCAL:
        import glob
        venv = Path(sys.executable).parent.parent
        for d in glob.glob(str(venv / "Lib" / "site-packages" / "nvidia" / "*" / "bin")):
            os.add_dll_directory(d)
            os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
        from faster_whisper import WhisperModel
        _LOCAL["model"] = WhisperModel(os.environ.get("LOCAL_WHISPER_MODEL", "large-v3-turbo"),
                                       device="cuda", compute_type="float16")
    # multilingual=True re-detects the language per 30 s window. Without it a
    # German turn inside an English call was dropped and the tail hallucinated.
    one = len(lang_hints) == 1
    segs, info = _LOCAL["model"].transcribe(str(wav), beam_size=5, vad_filter=True,
                                            language=lang_hints[0] if one else None,
                                            multilingual=not one)
    segs = list(segs)
    return {"text": " ".join(s.text.strip() for s in segs),
            "words": [],  # no diarization; own capture separates owner/others by channel
            "raw": {"language": info.language, "language_probability": info.language_probability,
                    "segments": [{"start": s.start, "end": s.end, "text": s.text} for s in segs]}}


ENGINES = {
    "local": (run_local, None),
    "soniox": (run_soniox, "SONIOX_API_KEY"),
    "openai": (run_openai, "OPENAI_API_KEY"),
    "openai-diarize": (lambda w, l: run_openai(w, l, diarize=True), "OPENAI_API_KEY"),
    "elevenlabs": (run_elevenlabs, "ELEVENLABS_API_KEY"),
    "deepgram": (run_deepgram, "DEEPGRAM_API_KEY"),
    "assemblyai": (run_assemblyai, "ASSEMBLYAI_API_KEY"),
}


def ready(name):
    fn, key = ENGINES[name]
    if key is None:
        try:
            import faster_whisper  # noqa: F401
            return True, "faster-whisper importable"
        except ImportError:
            return False, "faster-whisper not installed in this python"
    return (bool(os.environ.get(key)), f"{key} {'set' if os.environ.get(key) else 'missing'}")


# ---------------------------------------------------------------- run + score

def lang_hints(item):
    lang = item.get("lang")
    if lang in ("de", "en"):
        return [lang]
    return ["de", "en"]  # owner's default: German + English, code switching


def score(item, hyp):
    row = {}
    if item.get("ref"):
        ref = norm_words((CORPUS / item["ref"]).read_text(encoding="utf-8"))
        h = norm_words(hyp["text"])
        w, S, D, I = wer(ref, h)
        row.update(wer=round(w, 3), overlap=round(overlap(ref, h), 3), ref_words=len(ref), hyp_words=len(h))
    if item.get("truth_turns") and hyp.get("words"):
        row["diar"] = diarization_score(hyp["words"], item["truth_turns"])
    return row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--engines", default="local")
    ap.add_argument("--items", help="comma list of corpus item names (default all)")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--score-only", action="store_true")
    ap.add_argument("--force", action="store_true", help="re-run even if a hypothesis exists")
    a = ap.parse_args()

    if a.list:
        for n in ENGINES:
            ok, why = ready(n)
            print(f"{n:15} {'ready' if ok else 'skip':6} {why}")
        return

    manifest = json.loads((CORPUS / "manifest.json").read_text(encoding="utf-8"))
    if a.items:
        want = set(a.items.split(","))
        manifest = [m for m in manifest if m["name"] in want]
    names = list(ENGINES) if a.engines == "all" else a.engines.split(",")
    results = []
    for eng in names:
        ok, why = ready(eng)
        hypdir = OUT / "hyp" / eng
        if not ok and not a.score_only:
            print(f"[{eng}] skipped: {why}")
            continue
        hypdir.mkdir(parents=True, exist_ok=True)
        for item in manifest:
            hp = hypdir / f"{item['name']}.json"
            if hp.exists() and not a.force:
                hyp = json.loads(hp.read_text(encoding="utf-8"))
            elif a.score_only:
                continue
            else:
                t0 = time.time()
                try:
                    hyp = ENGINES[eng][0](CORPUS / item["wav"], lang_hints(item))
                except Exception as e:  # keep going; report the error
                    print(f"[{eng}] {item['name']}: ERROR {e}")
                    continue
                hyp["wall_s"] = round(time.time() - t0, 2)
                hp.write_text(json.dumps(hyp, ensure_ascii=False), encoding="utf-8")
            row = {"engine": eng, "item": item["name"], "seconds": item["seconds"],
                   "wall_s": hyp.get("wall_s"), "x_rt": round(item["seconds"] / hyp["wall_s"], 1) if hyp.get("wall_s") else None}
            row.update(score(item, hyp))
            results.append(row)
            print(json.dumps(row))

    # summary per engine
    print("\nengine          items  audio_min  x_rt   WER(mean)  WER(pooled)  overlap  diarization(purity/coverage/labels/owner_clean)")
    for eng in names:
        rs = [r for r in results if r["engine"] == eng]
        if not rs:
            continue
        aud = sum(r["seconds"] for r in rs)
        wall = sum(r["wall_s"] or 0 for r in rs)
        wr = [r for r in rs if "wer" in r]
        pooled = (sum(r["wer"] * r["ref_words"] for r in wr) / sum(r["ref_words"] for r in wr)) if wr else None
        mean = sum(r["wer"] for r in wr) / len(wr) if wr else None
        ov = sum(r["overlap"] for r in wr) / len(wr) if wr else None
        d = next((r["diar"] for r in rs if r.get("diar")), None)
        ds = f"{d['purity']}/{d['coverage']}/{d['labels']}/{d['owner_label_clean']}" if d else "-"
        f = lambda v: "-" if v is None else f"{v:.3f}"
        print(f"{eng:15} {len(rs):5}  {aud / 60:9.1f}  {aud / wall if wall else 0:5.1f}  {f(mean):9}  {f(pooled):11}  {f(ov):7}  {ds}")
    (OUT / "results.json").write_text(json.dumps(results, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
