"""List visible top-level windows (read-only): process, monitor, cloaked, z-order.
Titles are masked in output unless --raw is passed (repo is public)."""
import ctypes, ctypes.wintypes as wt, hashlib, json, sys, time
import win32gui, win32process, win32api, win32con, psutil

dwm = ctypes.windll.dwmapi
SENSITIVE = ("bank", "sparkasse", "volksbank", "ing-diba", "comdirect", "dkb", "n26", "paypal",
             "password", "1password", "bitwarden", "keepass", "lastpass", "dashlane", "proton pass",
             "inprivate", "incognito", "private browsing", "privates fenster", "inkognito")

def cloaked(h):
    v = ctypes.c_int(0)
    dwm.DwmGetWindowAttribute(h, 14, ctypes.byref(v), 4)  # DWMWA_CLOAKED
    return v.value != 0

def mask(t):
    return f"<{len(t)} chars #{hashlib.sha1(t.encode()).hexdigest()[:6]}>"

def is_sensitive(title, proc):
    s = (title + " " + proc).lower()
    return any(k in s for k in SENSITIVE)

def windows():
    out = []
    def cb(h, _):
        if not win32gui.IsWindowVisible(h):
            return True
        t = win32gui.GetWindowText(h)
        if not t:
            return True
        ex = win32gui.GetWindowLong(h, win32con.GWL_EXSTYLE)
        if ex & win32con.WS_EX_TOOLWINDOW:
            return True
        _, pid = win32process.GetWindowThreadProcessId(h)
        try:
            proc = psutil.Process(pid).name()
        except Exception:
            proc = "?"
        r = win32gui.GetWindowRect(h)
        mon = win32api.MonitorFromWindow(h, win32con.MONITOR_DEFAULTTONEAREST)
        out.append(dict(hwnd=h, proc=proc, title=t, rect=r, monitor=win32api.GetMonitorInfo(mon)["Device"],
                        cloaked=cloaked(h), minimized=bool(win32gui.IsIconic(h)),
                        cls=win32gui.GetClassName(h), sensitive=is_sensitive(t, proc)))
        return True
    win32gui.EnumWindows(cb, None)  # z-order, top first
    return out

if __name__ == "__main__":
    t0 = time.perf_counter()
    ws = windows()
    dt = (time.perf_counter() - t0) * 1000
    fg = win32gui.GetForegroundWindow()
    raw = "--raw" in sys.argv
    for i, w in enumerate(ws):
        w["z"] = i
        w["foreground"] = w["hwnd"] == fg
        if not raw:
            w["title"] = mask(w["title"])
    print(json.dumps({"enum_ms": round(dt, 2), "windows": ws}, indent=1))
