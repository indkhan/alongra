"""Watch Wispr Flow for "meeting started / ended / ready" without touching it.

How it works (stdlib only, polling; the Rust sensor would use
ReadDirectoryChangesW on the same paths instead of polling):
  1. Every --interval seconds, stat flow.sqlite, flow.sqlite-wal and the
     meetings\\ folder (names + upload/refined file sizes). Cheap, no DB access.
  2. Only when one of those changed, run ONE short read-only query over the
     Meetings state columns and diff against the last state.
  3. Emit one JSON line per transition:
       started   new row (or folder) and endedAt is NULL
       ended     endedAt set (the owner or auto-end stopped recording)
       ready     finalized=1, transcriptReady=1, summaryReady=1  -> hand to alongra
       updated   ready meeting changed later (speaker names fixed, summary regenerated)
       deleted   isDeleted flipped to 1

Usage:
  python watch_wispr.py               # run forever, events to stdout
  python watch_wispr.py --once        # print current state of every meeting and exit
  python watch_wispr.py --timeline ID # rebuild the end-of-meeting timeline from stored timestamps
"""
from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

WISPR_DIR = Path(os.environ.get("WISPR_DIR") or Path(os.environ["APPDATA"]) / "Wispr Flow")
DB = WISPR_DIR / "flow.sqlite"

STATE_SQL = """
SELECT id, createdAt, modifiedAt, endedAt, isDeleted, finalized, transcriptReady,
       summaryReady, refineStatus, serverRecordingLive, recordedMs, serverModifiedAt,
       latestRecordingStopSeq, refinePipelineRanThroughStopSeq
FROM Meetings
"""


def query_state():
    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True, timeout=5)
    try:
        con.row_factory = sqlite3.Row
        return {r["id"]: dict(r) for r in con.execute(STATE_SQL)}
    finally:
        con.close()


def fs_fingerprint():
    fp = []
    for p in (DB, DB.with_name("flow.sqlite-wal")):
        try:
            st = p.stat()
            fp.append((p.name, st.st_size, st.st_mtime_ns))
        except OSError:
            fp.append((p.name, None, None))
    mdir = WISPR_DIR / "meetings"
    if mdir.exists():
        for d in sorted(mdir.iterdir()):
            for f in ("upload.ogg", "refined.ndjson", "live.ndjson", "mic.pcm", "system.pcm"):
                try:
                    st = (d / f).stat()
                    fp.append((d.name, f, st.st_size, st.st_mtime_ns))
                except OSError:
                    pass
    return tuple(fp)


def is_ready(s):
    return bool(s["finalized"] and s["endedAt"] and s["transcriptReady"] and s["summaryReady"])


def diff(old, new):
    events = []
    for mid, s in new.items():
        o = old.get(mid)
        if o is None:
            if s["isDeleted"]:
                continue
            if s["endedAt"] is None:
                events.append(("started", mid, s))
            elif is_ready(s):
                events.append(("ready", mid, s))
            else:
                events.append(("ended", mid, s))
            continue
        if s["isDeleted"] and not o["isDeleted"]:
            events.append(("deleted", mid, s))
            continue
        if s["endedAt"] and not o["endedAt"]:
            events.append(("ended", mid, s))
        if is_ready(s) and not is_ready(o):
            events.append(("ready", mid, s))
        elif is_ready(s) and s["modifiedAt"] != o["modifiedAt"]:
            events.append(("updated", mid, s))
    return events


def emit(kind, mid, s):
    print(json.dumps({"event": kind, "meeting_id": mid, "at": datetime.now(timezone.utc).isoformat(),
                      "endedAt": s["endedAt"], "refineStatus": s["refineStatus"],
                      "modifiedAt": s["modifiedAt"]}), flush=True)


def watch(interval: float):
    state = query_state()
    fp = fs_fingerprint()
    print(json.dumps({"event": "watching", "meetings": len(state),
                      "ready": sum(is_ready(s) for s in state.values())}), flush=True)
    while True:
        time.sleep(interval)
        nfp = fs_fingerprint()
        if nfp == fp:
            continue
        fp = nfp
        try:
            new = query_state()
        except sqlite3.OperationalError as e:  # busy during a checkpoint: try next tick
            print(json.dumps({"event": "retry", "error": str(e)}), flush=True)
            continue
        for kind, mid, s in diff(state, new):
            emit(kind, mid, s)
        state = new


def _ms(dbdate):
    return int(datetime.strptime(dbdate, "%Y-%m-%d %H:%M:%S.%f %z").timestamp() * 1000)


def timeline(mid):
    con = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    r = con.execute("SELECT * FROM Meetings WHERE id = ?", (mid,)).fetchone()
    con.close()
    if r is None:
        sys.exit("no such meeting")
    t0 = _ms(r["createdAt"])
    pts = {
        "createdAt (recording starts)": t0,
        "endedAt (recording stops)": r["endedAt"],
        "liveTranscriptUploadedAt": r["liveTranscriptUploadedAt"],
        "audioUploadedAt": r["audioUploadedAt"],
    }
    for k in ("serverRefinedUploadedAt", "refinedFetchedThroughAt", "serverModifiedAt"):
        v = r[k]
        if v and not v.startswith("1970"):
            pts[k] = int(datetime.fromisoformat(v.replace("Z", "+00:00")).replace(
                tzinfo=timezone.utc).timestamp() * 1000)
    pts["modifiedAt (last row write)"] = _ms(r["modifiedAt"])
    ic = json.loads(r["identityContacts"] or "{}")
    for v in ic.values():
        if v.get("requestedAt"):
            pts["identityContacts.requestedAt"] = v["requestedAt"]
    folder = WISPR_DIR / "meetings" / mid
    if folder.exists():
        for f in sorted(folder.iterdir()):
            pts[f"file {f.name} mtime"] = int(f.stat().st_mtime * 1000)
    end = r["endedAt"]
    for k, v in sorted(pts.items(), key=lambda kv: kv[1] or 0):
        rel = "" if v is None or end is None else f"{(v - end) / 1000:+7.1f} s vs end"
        print(f"{datetime.fromtimestamp(v / 1000, tz=timezone.utc).isoformat()[:23] if v else '-':24} {rel:16} {k}")
    print("finalized", r["finalized"], "transcriptReady", r["transcriptReady"],
          "summaryReady", r["summaryReady"], "refineStatus", r["refineStatus"])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--interval", type=float, default=2.0)
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--timeline")
    a = ap.parse_args()
    if a.timeline:
        timeline(a.timeline)
    elif a.once:
        for mid, s in query_state().items():
            print(json.dumps({"meeting_id": mid, "ready": is_ready(s), **s}))
    else:
        watch(a.interval)
