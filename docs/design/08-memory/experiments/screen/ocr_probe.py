"""Read-only capture + OCR probe.
 1. Whole-monitor capture (GDI via mss) per monitor, timed.
 2. Windows.Media.Ocr (built in, CPU) and RapidOCR (PP-OCRv4 mobile, ONNX on CPU) on each monitor.
 3. Windows.Graphics.Capture of single windows (works for occluded windows; not for minimized ones).
 4. Accuracy proxy: for windows where UIA exposes text, the share of UIA words (>=4 letters)
    that OCR also found, and the share of OCR words that UIA also has.
 5. Change-detection cost: DXGI duplication "has anything changed?" and a 64x36 thumbnail diff.
Monitors showing a sensitive window (bank, password manager, private window) are skipped.
Screenshots and text stay in --scratch (outside the repo); the repo copy holds numbers only.
"""
import asyncio, ctypes, json, re, sys, time, statistics as st
ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
import numpy as np, mss, psutil, win32gui
from PIL import Image
from windows_list import windows
from uia_probe import snapshot
from winrt.windows.media.ocr import OcrEngine
from winrt.windows.graphics.imaging import SoftwareBitmap, BitmapPixelFormat, BitmapAlphaMode
from winrt.windows.storage.streams import DataWriter
from winrt.windows.globalization import Language

args = sys.argv
scratch = args[args.index("--scratch") + 1] if "--scratch" in args else None
out_path = args[args.index("--out") + 1] if "--out" in args else "results/ocr_run.json"
R = {}

def t(): return time.perf_counter()
def ms(t0): return round((time.perf_counter() - t0) * 1000, 1)
WORD = re.compile(r"[A-Za-zÄÖÜäöüß]{4,}")
def words(s): return set(w.lower() for w in WORD.findall(s))

# ---------- engines ----------
langs = [l.language_tag for l in OcrEngine.available_recognizer_languages]
R["windows_ocr_languages"] = langs
wocr = OcrEngine.try_create_from_user_profile_languages() or OcrEngine.try_create_from_language(Language(langs[0]))
R["windows_ocr_max_dim"] = OcrEngine.max_image_dimension

def to_sbmp(bgra: np.ndarray):
    h, w = bgra.shape[:2]
    dw = DataWriter()
    dw.write_bytes(bytes(np.ascontiguousarray(bgra)))
    return SoftwareBitmap.create_copy_from_buffer(dw.detach_buffer(), BitmapPixelFormat.BGRA8, w, h, BitmapAlphaMode.PREMULTIPLIED)

async def _wocr(sb):
    res = await wocr.recognize_async(sb)
    return "\n".join(l.text for l in res.lines), sum(len(l.words) for l in res.lines)

def windows_ocr(bgra):
    t0 = t(); sb = to_sbmp(bgra); conv = ms(t0)
    t0 = t(); text, nwords = asyncio.run(_wocr(sb)); rec = ms(t0)
    return dict(convert_ms=conv, ocr_ms=rec, words=nwords, chars=len(text)), text

t0 = t()
from rapidocr_onnxruntime import RapidOCR
rocr = RapidOCR()
R["rapidocr_load_ms"] = ms(t0)

def rapid_ocr(bgra):
    rgb = np.ascontiguousarray(bgra[:, :, 2::-1])
    t0 = t(); res, _ = rocr(rgb); el = ms(t0)
    text = "\n".join(r[1] for r in (res or []))
    return dict(ocr_ms=el, boxes=len(res or []), chars=len(text)), text

# ---------- sensitive check ----------
ws = [w for w in windows() if not w["cloaked"] and not w["minimized"]]
sens_monitors = {w["monitor"] for w in ws if w["sensitive"]}
R["skipped_monitors"] = sorted(sens_monitors)

# ---------- 1+2: whole monitors ----------
mon_results = []
with mss.MSS() as sct:
    import win32api
    devs = [m[0] for m in win32api.EnumDisplayMonitors()]
    for i, mon in enumerate(sct.monitors[1:], 1):
        dev = win32api.GetMonitorInfo(devs[i - 1])["Device"] if i - 1 < len(devs) else f"#{i}"
        if dev in sens_monitors:
            mon_results.append(dict(monitor=dev, skipped="sensitive window visible")); continue
        times = []
        for _ in range(5):
            t0 = t(); img = sct.grab(mon); times.append(ms(t0))
        bgra = np.asarray(img)  # BGRA
        r = dict(monitor=dev, size=[mon["width"], mon["height"]], grab_ms_median=st.median(times))
        r["windows_ocr"], wtext = windows_ocr(bgra)
        r["windows_ocr_2nd"], _ = windows_ocr(bgra)
        r["rapidocr"], rtext = rapid_ocr(bgra)
        r["rapidocr_2nd"], _ = rapid_ocr(bgra)
        wW, rW = words(wtext), words(rtext)
        r["engines_word_overlap"] = round(len(wW & rW) / max(1, len(wW | rW)), 3)
        # half resolution test for Windows OCR (speed vs text loss)
        half = np.ascontiguousarray(bgra[::2, ::2])
        r["windows_ocr_half_res"], htext = windows_ocr(half)
        r["half_res_word_recall_vs_full"] = round(len(words(htext) & wW) / max(1, len(wW)), 3)
        mon_results.append(r)
        if scratch:
            Image.fromarray(bgra[:, :, 2::-1]).save(f"{scratch}/mon{i}.png")
            open(f"{scratch}/mon{i}_wocr.txt", "w", encoding="utf-8").write(wtext)
            open(f"{scratch}/mon{i}_rapid.txt", "w", encoding="utf-8").write(rtext)
        print(json.dumps(r), flush=True)
R["monitors"] = mon_results

# ---------- 3+4: per-window WGC capture + UIA vs OCR ----------
from windows_capture import WindowsCapture

def wgc_grab(hwnd, timeout=3.0):
    box = {}
    cap = WindowsCapture(cursor_capture=False, draw_border=False, window_hwnd=hwnd)
    @cap.event
    def on_frame_arrived(frame, control):
        if "f" not in box:
            box["f"] = frame.frame_buffer.copy(); box["t"] = time.perf_counter()
        control.stop()
    @cap.event
    def on_closed():
        pass
    t0 = t()
    try:
        ctl = cap.start_free_threaded()
    except Exception as ex:
        return None, dict(error=repr(ex)[:100])
    while "f" not in box and t() - t0 < timeout:
        time.sleep(0.005)
    try: ctl.stop()
    except Exception: pass
    if "f" not in box:
        return None, dict(first_frame_ms=None, note="no frame within timeout")
    f = box["f"]
    return f, dict(first_frame_ms=round((box["t"] - t0) * 1000, 1), size=[f.shape[1], f.shape[0]],
                   mean_pixel=round(float(f[:, :, :3].mean()), 1))

win_results = []
for w in windows():
    if w["cloaked"] or w["sensitive"]:
        continue
    r = dict(proc=w["proc"], z=w["z"] if "z" in w else None, minimized=w["minimized"])
    frame, r["wgc"] = wgc_grab(w["hwnd"])
    try:
        snap, texts = snapshot(w["hwnd"], "control")
        r["uia_visible_chars"] = snap["visible_chars"]
    except Exception as ex:
        texts, r["uia_error"] = [], repr(ex)[:80]
    if frame is not None and frame.shape[0] > 50:
        r["windows_ocr"], otext = windows_ocr(frame)
        uW, oW = words(" ".join(texts)), words(otext)
        if len(uW) >= 20:
            r["uia_words"] = len(uW); r["ocr_words"] = len(oW)
            r["uia_words_found_by_ocr"] = round(len(uW & oW) / len(uW), 3)
            r["ocr_words_found_in_uia"] = round(len(uW & oW) / max(1, len(oW)), 3)
        if scratch:
            Image.fromarray(np.ascontiguousarray(frame[:, :, 2::-1])).save(f"{scratch}/win_{w['proc']}_{w['hwnd']}.png")
            open(f"{scratch}/win_{w['proc']}_{w['hwnd']}_ocr.txt", "w", encoding="utf-8").write(otext)
            open(f"{scratch}/win_{w['proc']}_{w['hwnd']}_uia.txt", "w", encoding="utf-8").write("\n".join(texts))
    win_results.append(r)
    print(json.dumps(r), flush=True)
R["windows"] = win_results

# ---------- 5: change detection cost ----------
from windows_capture import DxgiDuplicationSession
cd = {}
try:
    sess = DxgiDuplicationSession(monitor_index=1)
    p = psutil.Process(); c0 = p.cpu_times(); t0 = t(); got = 0; polls = 0; acq = []
    while t() - t0 < 10:
        a0 = t(); fr = sess.acquire_frame(timeout_ms=0); acq.append((t() - a0) * 1000); polls += 1
        if fr is not None: got += 1
        time.sleep(0.25)
    c1 = p.cpu_times(); wall = t() - t0
    cd["dxgi"] = dict(polls=polls, frames_with_change=got, acquire_ms_median=round(st.median(acq), 3),
                      cpu_pct_one_core=round(100 * ((c1.user - c0.user) + (c1.system - c0.system)) / wall, 2))
except Exception as ex:
    cd["dxgi"] = dict(error=repr(ex)[:120])
with mss.MSS() as sct:
    p = psutil.Process(); c0 = p.cpu_times(); t0 = t(); prev = {}; diffs = []; n = 0
    while t() - t0 < 10:
        for mon in sct.monitors[1:]:
            a = np.asarray(sct.grab(mon))[::30, ::30, 1].astype(np.int16)
            if mon["left"] in prev:
                diffs.append(float(np.abs(a - prev[mon["left"]]).mean()))
            prev[mon["left"]] = a
        n += 1
        time.sleep(1.0)
    c1 = p.cpu_times(); wall = t() - t0
    cd["gdi_thumb_diff_1hz_all_monitors"] = dict(ticks=n, cpu_pct_one_core=round(100 * ((c1.user - c0.user) + (c1.system - c0.system)) / wall, 2),
                                                 mean_abs_diff_median=round(st.median(diffs), 3) if diffs else None)
R["change_detection"] = cd
print(json.dumps(cd))
json.dump(R, open(out_path, "w"), indent=1)
