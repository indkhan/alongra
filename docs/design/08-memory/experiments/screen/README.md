# Screen-reading experiments (§8)

Read-only experiments for [REPORT.md](REPORT.md). Nothing here clicks, types, focuses a window or changes a setting.

## Setup

A local venv outside the repo (Python 3.11):

```
py -3.11 -m venv <scratch>\venv
<scratch>\venv\Scripts\python -m pip install comtypes uiautomation mss pillow numpy psutil pywin32 ^
  winrt-Windows.Media.Ocr winrt-Windows.Graphics.Imaging winrt-Windows.Storage.Streams ^
  winrt-Windows.Foundation winrt-Windows.Foundation.Collections winrt-Windows.Globalization ^
  rapidocr-onnxruntime windows-capture
```

Run every script from this folder.

## Scripts

| Script | What it measures |
|---|---|
| `windows_list.py` | Visible top-level windows: process, monitor, z-order, minimized, cloaked (other virtual desktop), sensitive (bank, password manager, private window). |
| `uia_probe.py` | Per window, twice (first touch, then warm): title, element-from-handle, browser address bar, Document URL, one cached UIA subtree snapshot, Document TextPattern. Falls back to WebView2 child windows when the top-level tree is thin. |
| `ocr_probe.py` | Whole-monitor GDI capture, Windows.Media.Ocr and RapidOCR (PP-OCRv4 mobile, ONNX on CPU) per monitor, Windows.Graphics.Capture per window (occluded and minimized), UIA-vs-OCR word overlap, change-detection cost. |
| `sensor_sim.py` | An event-driven sensor (WinEvent hooks for foreground, title change, restore) that reads the foreground object on each change, for N minutes, and reports its own CPU. |
| `gmail_token.py` | Decodes Gmail web view tokens (`#inbox/FMfcg…`) to API thread ids. Self-test on Arsenal Recon's 10 published pairs. |
| `identity.py` | The resolver: URL ids first, then a content fingerprint against connector items, then title + time, with three levels (sure, likely, unsure). |
| `identity_sim.py` | Synthetic accuracy check of `identity.py` with traps (repeated subjects, same names, quoted threads, items missing from the index, connector lag, OCR noise). |

## Privacy

The repo is public. Committed outputs in `results/` hold numbers, counts, lengths and URL shapes only (`https://web.whatsapp.com/`, `#inbox/<32c>`). Screenshots, raw screen text and titles were written to a scratch folder outside the repo and are not committed. `--raw` and `--dump` exist for local debugging only.

Sensitive windows (bank, password manager, private window) are skipped by title and process name. None were open during the runs.
