# Renders the newest wacli QR code to out/qr.png and keeps out/qr.html refreshing.
import json, sys, time, pathlib, qrcode
out = pathlib.Path(sys.argv[1]); ev = out / "events.log"
(out / "qr.html").write_text("""<!doctype html><meta charset=utf-8><title>Link WhatsApp</title>
<style>body{font:16px system-ui;text-align:center;background:#fff;margin-top:40px}</style>
<h2>alongra: link WhatsApp (read-only)</h2><p>Phone: WhatsApp → Linked devices → Link a device → scan</p>
<img id=q width=360><p id=s></p>
<script>setInterval(()=>{q.src='qr.png?'+Date.now();fetch('status.txt?'+Date.now()).then(r=>r.text()).then(t=>s.textContent=t).catch(()=>{})},1500)</script>""", encoding="utf-8")
seen = 0; last = None
while True:
    lines = ev.read_text(encoding="utf-8", errors="ignore").splitlines() if ev.exists() else []
    for line in lines[seen:]:
        try: e = json.loads(line)
        except Exception: continue
        if e.get("event") == "qr_code":
            last = e["data"]["code"]; qrcode.make(last).save(out / "qr.png")
            (out / "status.txt").write_text("QR updated " + time.strftime("%H:%M:%S"))
        elif e.get("event") not in ("warning",):
            (out / "status.txt").write_text(e.get("event", ""))
            print(line, flush=True)
    seen = len(lines); time.sleep(0.5)
