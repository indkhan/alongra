"""Build the bake-off corpus from what is on this laptop. Output is git-ignored.

Sources (all read-only):
  1. Wispr Flow dictations (flow.sqlite History.audio, 16 kHz mono WAV) with
     Wispr's own ASR text (History.asrText) as the reference. The owner's real
     voice and accent. --dictations N longest clips.
  2. Wispr Notetaker meetings (meetings\\<id>\\upload.ogg, stereo: ch0 = mic,
     ch1 = system). Split into mic.wav / system.wav / mix.wav. Reference = Wispr's
     refined.ndjson if it has text.
  3. Extra files given with --extra name[:lang]=path (e.g. the earlier Spoken
     Wikipedia de/en clips). No reference; eyeball only.
  4. A synthetic 3-speaker "call" (--synthetic): owner dictation turns
     alternating with the extra speakers, so diarization can be scored against a
     known truth. Truth turns are written to the manifest.

Writes <out>/corpus/*.wav, <out>/corpus/*.ref.txt and <out>/corpus/manifest.json.
Needs ffmpeg on PATH.
"""
from __future__ import annotations

import argparse
import json
import os
import sqlite3
import subprocess
import wave
from pathlib import Path

WISPR_DIR = Path(os.environ.get("WISPR_DIR") or Path(os.environ["APPDATA"]) / "Wispr Flow")


def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


def wav_seconds(p: Path) -> float:
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


def export_dictations(corpus: Path, n: int, min_s: float):
    con = sqlite3.connect(f"file:{(WISPR_DIR / 'flow.sqlite').as_posix()}?mode=ro", uri=True)
    rows = con.execute(
        """SELECT transcriptEntityId, audio, asrText, duration, coalesce(detectedLanguage, language)
           FROM History WHERE length(audio) > 0 AND asrText IS NOT NULL AND asrText != ''
             AND duration >= ? ORDER BY duration DESC LIMIT ?""", (min_s, n)).fetchall()
    con.close()
    items = []
    for i, (tid, audio, ref, dur, lang) in enumerate(rows):
        name = f"dict{i:02d}"
        raw = corpus / f"{name}.raw.wav"
        raw.write_bytes(audio)
        ff("-i", str(raw), "-ac", "1", "-ar", "16000", str(corpus / f"{name}.wav"))
        raw.unlink()
        (corpus / f"{name}.ref.txt").write_text(ref, encoding="utf-8")
        items.append({"name": name, "kind": "dictation", "wav": f"{name}.wav", "ref": f"{name}.ref.txt",
                      "ref_source": "wispr asrText", "lang": lang, "seconds": round(dur, 1),
                      "wispr_id": tid})
    return items


def export_meetings(corpus: Path):
    items = []
    mdir = WISPR_DIR / "meetings"
    for d in sorted(mdir.iterdir()) if mdir.exists() else []:
        up = d / "upload.ogg"
        if not up.exists():
            continue
        base = f"meet-{d.name[:8]}"
        ff("-i", str(up), "-af", "pan=mono|c0=c0", "-ar", "16000", str(corpus / f"{base}-mic.wav"))
        ff("-i", str(up), "-af", "pan=mono|c0=c1", "-ar", "16000", str(corpus / f"{base}-system.wav"))
        ff("-i", str(up), "-ac", "1", "-ar", "16000", str(corpus / f"{base}-mix.wav"))
        ref = None
        refined = d / "refined.ndjson"
        if refined.exists() and refined.stat().st_size:
            lines = [json.loads(l) for l in refined.read_text(encoding="utf-8").splitlines() if l.strip()]
            text = " ".join(e["text"] for e in lines if isinstance(e.get("text"), str))
            if text.strip():
                ref = f"{base}-mix.ref.txt"
                (corpus / ref).write_text(text, encoding="utf-8")
        for ch in ("mic", "system", "mix"):
            items.append({"name": f"{base}-{ch}", "kind": f"meeting-{ch}", "wav": f"{base}-{ch}.wav",
                          "ref": ref if ch == "mix" else None, "ref_source": "wispr refined" if ref else None,
                          "seconds": round(wav_seconds(corpus / f"{base}-{ch}.wav"), 1), "wispr_id": d.name})
    return items


def export_extra(corpus: Path, extras):
    items = []
    for spec in extras:  # "name[:lang]=path"
        key, path = spec.split("=", 1)
        name, _, lang = key.partition(":")
        ff("-i", path, "-ac", "1", "-ar", "16000", str(corpus / f"{name}.wav"))
        items.append({"name": name, "kind": "extra", "wav": f"{name}.wav", "ref": None,
                      "lang": lang or None, "seconds": round(wav_seconds(corpus / f"{name}.wav"), 1)})
    return items


def build_synthetic(corpus: Path, owner_items, other_items, turn_s=25.0, turns=8):
    """Alternate turns: owner, other1, owner, other2, ... Truth is exact."""
    import array
    srcs = {"owner": [corpus / it["wav"] for it in owner_items]}
    for i, it in enumerate(other_items):
        srcs[f"other{i + 1}"] = [corpus / it["wav"]]
    order = []
    others = [k for k in srcs if k != "owner"]
    for t in range(turns):
        order.append("owner" if t % 2 == 0 else others[(t // 2) % len(others)])
    offsets = {k: 0.0 for k in srcs}
    owner_file_idx = 0
    pcm = array.array("h")
    truth = []
    t = 0.0
    for spk in order:
        if spk == "owner":
            src = srcs["owner"][owner_file_idx % len(srcs["owner"])]
            owner_file_idx += 1
            start = 0.0
        else:
            src = srcs[spk][0]
            start = offsets[spk]
        with wave.open(str(src)) as w:
            sr = w.getframerate()
            w.setpos(min(int(start * sr), w.getnframes()))
            frames = w.readframes(int(turn_s * sr))
        offsets[spk] = start + turn_s
        chunk = array.array("h")
        chunk.frombytes(frames)
        dur = len(chunk) / 16000
        truth.append({"speaker": spk, "t_start": round(t, 2), "t_end": round(t + dur, 2)})
        pcm.extend(chunk)
        pcm.extend(array.array("h", [0]) * 8000)  # 0.5 s gap between turns
        t += dur + 0.5
    out = corpus / "synthetic-call.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(pcm.tobytes())
    return {"name": "synthetic-call", "kind": "synthetic-diarization", "wav": out.name, "ref": None,
            "seconds": round(t, 1), "truth_turns": truth,
            "note": "owner = Wispr dictation clips; others = extra clips; 0.5 s gaps"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).with_name("out")))
    ap.add_argument("--dictations", type=int, default=10)
    ap.add_argument("--min-seconds", type=float, default=40)
    ap.add_argument("--extra", action="append", default=[], help="name[:lang]=path")
    ap.add_argument("--synthetic", action="store_true")
    a = ap.parse_args()
    corpus = Path(a.out) / "corpus"
    corpus.mkdir(parents=True, exist_ok=True)
    items = export_dictations(corpus, a.dictations, a.min_seconds)
    items += export_meetings(corpus)
    extra = export_extra(corpus, a.extra)
    items += extra
    if a.synthetic and extra:
        # skip the longest clip: it may hold more than one voice
        owners = [i for i in items if i["kind"] == "dictation" and i.get("lang") == "en"][1:5]
        items.append(build_synthetic(corpus, owners, extra))
    (corpus / "manifest.json").write_text(json.dumps(items, indent=1), encoding="utf-8")
    total = sum(i["seconds"] for i in items)
    print(f"{len(items)} items, {total / 60:.1f} min -> {corpus}")


if __name__ == "__main__":
    main()
