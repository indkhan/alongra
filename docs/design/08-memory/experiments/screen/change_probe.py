"""Cost of "has anything on screen changed?" per monitor, read-only.
 a) DXGI Desktop Duplication: poll acquire_frame(0) at 4 Hz; a frame comes back only if the
    desktop changed. Works only for outputs on the adapter it binds to.
 b) Windows.Graphics.Capture per monitor, capped at 1 update/s: frames arrive only on change,
    on any adapter (laptop iGPU panel and dGPU-driven external screens).
 c) Brute force: GDI grab of every monitor at 1 Hz + 1/30-scale thumbnail diff.
Reports frames-with-change and this process's CPU (% of one core)."""
import ctypes, json, sys, time, statistics as st, psutil, numpy as np, mss
ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
from windows_capture import DxgiDuplicationSession, WindowsCapture

SECS = 20
proc = psutil.Process()
def cpu(): c = proc.cpu_times(); return c.user + c.system
R = {"seconds_per_test": SECS}

n_mon = len(mss.MSS().monitors) - 1
for idx in range(1, n_mon + 1):
    try:
        s = DxgiDuplicationSession(monitor_index=idx)
    except Exception as ex:
        R[f"dxgi_monitor{idx}"] = {"error": str(ex)[:100]}; continue
    c0, t0, got, acq = cpu(), time.perf_counter(), 0, []
    while time.perf_counter() - t0 < SECS:
        a = time.perf_counter(); f = s.acquire_frame(timeout_ms=0); acq.append((time.perf_counter() - a) * 1000)
        got += f is not None
        time.sleep(0.25)
    R[f"dxgi_monitor{idx}"] = {"polls": len(acq), "polls_with_change": got, "acquire_ms_median": round(st.median(acq), 3),
                               "cpu_pct_one_core": round(100 * (cpu() - c0) / (time.perf_counter() - t0), 2)}

for idx in range(1, n_mon + 1):
    box = {"n": 0}
    cap = WindowsCapture(cursor_capture=False, draw_border=False, monitor_index=idx, dirty_region=True, minimum_update_interval=1000)
    @cap.event
    def on_frame_arrived(frame, control):
        box["n"] += 1
    @cap.event
    def on_closed():
        pass
    c0, t0 = cpu(), time.perf_counter()
    try:
        ctl = cap.start_free_threaded()
        time.sleep(SECS); ctl.stop()
        R[f"wgc_monitor{idx}"] = {"frames_with_change": box["n"], "cpu_pct_one_core": round(100 * (cpu() - c0) / (time.perf_counter() - t0), 2)}
    except Exception as ex:
        R[f"wgc_monitor{idx}"] = {"error": str(ex)[:100]}

with mss.MSS() as sct:
    c0, t0, prev, diffs, n = cpu(), time.perf_counter(), {}, [], 0
    while time.perf_counter() - t0 < SECS:
        for m in sct.monitors[1:]:
            a = np.asarray(sct.grab(m))[::30, ::30, 1].astype(np.int16)
            if m["left"] in prev: diffs.append(float(np.abs(a - prev[m["left"]]).mean()))
            prev[m["left"]] = a
        n += 1; time.sleep(1.0)
    R["gdi_thumb_diff_1hz_all_monitors"] = {"ticks": n, "changed_ticks": sum(d > 0.5 for d in diffs),
                                            "cpu_pct_one_core": round(100 * (cpu() - c0) / (time.perf_counter() - t0), 2)}
print(json.dumps(R, indent=1))
json.dump(R, open("results/change_detection.json", "w"), indent=1)
