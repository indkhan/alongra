"""Event-driven sensor simulation (read-only). Hooks foreground and title-change WinEvents,
and on each change of the foreground "object" reads: title, browser address bar, document URL,
visible UIA text; decodes Gmail tokens; retries once after 1.5 s if the tree was still empty
(Chromium/Electron build their accessibility tree lazily on first query).
Logs masked stats (repo is public); raw text goes to --dump only (keep it outside the repo).
Usage: python sensor_sim.py --minutes 20 --out sensor_run.json [--dump raw.jsonl]
"""
import ctypes, ctypes.wintypes as wt, json, sys, time, hashlib, psutil, win32gui, win32process
from urllib.parse import urlsplit, unquote
from uia_probe import uia, U, CT_EDIT, CT_DOC, snapshot, first_value, host, mask
from windows_list import is_sensitive
import gmail_token

try:
    uia.QueryInterface(U.IUIAutomation2).TransactionTimeout = 2000
except Exception:
    pass

user32 = ctypes.windll.user32
WINEVENTPROC = ctypes.WINFUNCTYPE(None, wt.HANDLE, wt.DWORD, wt.HWND, wt.LONG, wt.LONG, wt.DWORD, wt.DWORD)
EV_FG, EV_MINEND, EV_NAME = 0x0003, 0x0017, 0x800C
BROWSERS = {"chrome.exe", "brave.exe", "msedge.exe", "firefox.exe", "opera.exe", "vivaldi.exe", "arc.exe"}

args = sys.argv
minutes = float(args[args.index("--minutes") + 1]) if "--minutes" in args else 20
out_path = args[args.index("--out") + 1] if "--out" in args else "sensor_run.json"
dump = open(args[args.index("--dump") + 1], "a", encoding="utf-8") if "--dump" in args else None

counts = {"fg": 0, "minend": 0, "name_all": 0, "name_toplevel_fg": 0}
pending = {}   # hwnd -> due time
records = []
last_key = {}

def cb(hook, ev, hwnd, idObj, idChild, thread, t):
    if ev == EV_NAME:
        counts["name_all"] += 1
        if idObj != 0 or idChild != 0 or hwnd != user32.GetForegroundWindow():
            return
        counts["name_toplevel_fg"] += 1
    elif ev == EV_FG:
        counts["fg"] += 1
    else:
        counts["minend"] += 1
    pending[hwnd] = time.perf_counter() + 0.3   # debounce 300 ms

proc_ref = WINEVENTPROC(cb)
hooks = [user32.SetWinEventHook(EV_FG, EV_FG, 0, proc_ref, 0, 0, 0),
         user32.SetWinEventHook(EV_MINEND, EV_MINEND, 0, proc_ref, 0, 0, 0),
         user32.SetWinEventHook(EV_NAME, EV_NAME, 0, proc_ref, 0, 0, 0)]

def classify(proc, url, title):
    h = (urlsplit(url if "://" in url else "https://" + url).hostname or "") if url else ""
    if "mail.google.com" in h: return "gmail"
    if "calendar.google.com" in h: return "gcal"
    if "notion.so" in h or proc.lower().startswith("notion"): return "notion"
    if "web.whatsapp.com" in h or proc.lower().startswith("whatsapp"): return "whatsapp"
    if url and (url.lower().split("?")[0].endswith(".pdf")): return "pdf"
    if proc in BROWSERS: return "web"
    return "app"

def read(hwnd):
    rec = {"t": round(time.time(), 1)}
    title = win32gui.GetWindowText(hwnd)
    _, pid = win32process.GetWindowThreadProcessId(hwnd)
    try: proc = psutil.Process(pid).name()
    except Exception: proc = "?"
    rec["proc"] = proc
    if is_sensitive(title, proc):
        rec["skipped"] = "sensitive"; return rec, None
    rec["title"] = mask(title)
    raw = {"title": title}
    t0 = time.perf_counter()
    root = uia.ElementFromHandle(hwnd)
    url = first_value(root, CT_EDIT) if proc in BROWSERS else None
    rec["addr_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    t0 = time.perf_counter()
    doc = first_value(root, CT_DOC)
    rec["doc_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    url = url or (doc if doc and "://" in doc else None)
    raw["url"], raw["doc"] = url, doc
    rec["url"] = host(url) if url and " " not in url else (mask(url) if url else None)
    rec["kind"] = classify(proc, url or "", title)
    if rec["kind"] == "gmail" and url and "#" in url:
        tok = unquote(url.split("#", 1)[1]).split("/")[-1].split("?")[0]
        if tok.startswith("FM") or tok.startswith("KtbxL") or tok.startswith("QgrcJ"):
            try:
                d = gmail_token.decode(tok); rec["gmail_decode"] = d["kind"] or "unknown"; raw["gmail"] = d
            except Exception as ex:
                rec["gmail_decode"] = "error"
        elif len(tok) == 16 and all(c in "0123456789abcdef" for c in tok):
            rec["gmail_decode"] = "legacy-hex"
        else:
            rec["gmail_decode"] = "list-view"
    snap, texts = snapshot(hwnd, "control")
    rec["snap"] = snap
    if snap["visible_chars"] < 200:
        time.sleep(1.5)
        snap2, texts = snapshot(hwnd, "control")
        rec["snap_retry"] = snap2
    raw["texts"] = texts[:400]
    return rec, raw

cpu0 = psutil.Process().cpu_times(); wall0 = time.perf_counter()
end = wall0 + minutes * 60
msg = wt.MSG()
while time.perf_counter() < end:
    user32.MsgWaitForMultipleObjects(0, None, False, 100, 0x04FF)
    while user32.PeekMessageW(ctypes.byref(msg), 0, 0, 0, 1):
        user32.TranslateMessage(ctypes.byref(msg)); user32.DispatchMessageW(ctypes.byref(msg))
    now = time.perf_counter()
    for h, due in list(pending.items()):
        if due > now: continue
        del pending[h]
        if h != user32.GetForegroundWindow() or not win32gui.IsWindow(h):
            continue
        key = (h, win32gui.GetWindowText(h))
        if last_key.get("k") == key:
            continue
        last_key["k"] = key
        t0 = time.perf_counter()
        try:
            rec, raw = read(h)
        except Exception as ex:
            rec, raw = {"error": repr(ex)[:120]}, None
        rec["total_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        records.append(rec)
        print(json.dumps(rec), flush=True)
        if dump and raw:
            dump.write(json.dumps({"t": rec.get("t"), "proc": rec.get("proc"), **raw}, ensure_ascii=False) + "\n"); dump.flush()

cpu1 = psutil.Process().cpu_times(); wall = time.perf_counter() - wall0
cpu = (cpu1.user - cpu0.user) + (cpu1.system - cpu0.system)
summary = {"minutes": round(wall / 60, 1), "events": counts, "reads": len(records),
           "cpu_seconds": round(cpu, 2), "avg_cpu_pct_one_core": round(100 * cpu / wall, 2),
           "avg_cpu_pct_machine": round(100 * cpu / wall / psutil.cpu_count(), 3)}
json.dump({"summary": summary, "records": records}, open(out_path, "w"), indent=1)
print(json.dumps(summary))
