"""Read Wispr Flow Notetaker meetings without disturbing Wispr.

Stdlib only (Python 3.11). Prints one JSON record per meeting (JSON Lines) in the
shape of docs/design/12-v1-gaps/meetings.md section 7.1.

Safety:
  * flow.sqlite is opened with `?mode=ro` (SQLite refuses every write on that
    connection). Each read is one short transaction, so Wispr's WAL checkpoints
    are not held up.
  * `--snapshot` copies the database into memory first (backup API over the
    read-only connection) and closes the Wispr file at once.
  * Meeting folders are only listed and read, never opened for writing.

Usage:
  python wispr_reader.py                      # all live meetings -> stdout
  python wispr_reader.py --out out/meetings.jsonl
  python wispr_reader.py --id 9877fdc7-...    # one meeting
  python wispr_reader.py --include-deleted --no-text   # shape only, no transcript text
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

WISPR_DIR = Path(os.environ.get("WISPR_DIR") or Path(os.environ["APPDATA"]) / "Wispr Flow")

# upload.ogg is stereo Opus. The encoder interleaves t[2i] = mic, t[2i+1] = system
# (seen in Wispr Flow 1.6.1772 app.asar, class with micBuffer/systemBuffer).
AUDIO_CHANNELS = {"0": "mic (owner)", "1": "system (everyone else)"}
AUDIO_FILES = ["upload.ogg", "upload.wav", "mic.pcm", "system.pcm", "live.pcm"]

MEETING_COLS = """
  m.id, m.title, m.createdAt, m.modifiedAt, m.endedAt, m.isDeleted, m.finalized,
  m.transcriptReady, m.summaryReady, m.refineStatus, m.recordedMs, m.liveCapturedMs,
  m.calendarEventExternalId, m.calendarOccurrenceStartAtUtc, m.participantNames,
  m.speakerMap, m.identityContacts, m.summary, m.deliveredSummary, m.notes,
  m.shareSlug, m.historyLocked, m.contentWithheld, m.serverRecordingLive,
  m.timezoneOffsetMinutes, m.summaryLanguage, m.importSource,
  c.title AS cal_title, c.startAtUtc AS cal_start, c.endAtUtc AS cal_end,
  c.conferenceUrl AS cal_url, c.participants AS cal_participants,
  c.participantNames AS cal_participant_names, c.selfIsOrganizer AS cal_self_organizer
"""


@contextlib.contextmanager
def open_db(snapshot: bool = False):
    src = WISPR_DIR / "flow.sqlite"
    uri = f"file:{src.as_posix()}?mode=ro"
    ro = sqlite3.connect(uri, uri=True, timeout=5)
    try:
        if snapshot:
            mem = sqlite3.connect(":memory:")
            ro.backup(mem)
            ro.close()
            ro = None
            conn = mem
        else:
            conn = ro
        conn.row_factory = sqlite3.Row
        yield conn
    finally:
        if ro is not None:
            ro.close()


def _json(s):
    if not s:
        return None
    try:
        return json.loads(s)
    except (TypeError, ValueError):
        return None


def _iso_from_ms(ms):
    if ms is None:
        return None
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).isoformat().replace("+00:00", "Z")


def _ms_from_db_date(s):
    """'2026-11-28 23:32:44.258 +00:00' -> epoch ms."""
    if not s:
        return None
    try:
        return int(datetime.strptime(s, "%Y-%m-%d %H:%M:%S.%f %z").timestamp() * 1000)
    except ValueError:
        return None


def _read_ndjson(path: Path):
    try:
        raw = path.read_text(encoding="utf-8")
    except OSError:
        return []
    out = []
    for line in raw.splitlines():
        if not line.strip():
            continue
        try:
            out.append(json.loads(line))
        except ValueError:
            break  # Wispr itself stops at the first bad line (onInvalidLine: "stop")
    return out


def _legacy_speaker(label: str):
    """Old entries carry 'Local N' / 'Remote N' / 'Speaker N' strings."""
    for prefix, source in (("Local ", "mic"), ("Remote ", "system"), ("Speaker ", "refined")):
        if label.startswith(prefix) and label[len(prefix):].isdigit():
            return {"id": int(label[len(prefix):]), "source": source, "name": None}
    return None


def _person_for_speaker(speaker_map, speaker_id):
    """speakerMap.assignments[<n>] = {user?, dom?, mic?, llm?, consensus?: personId}.
    Wispr prefers user > dom > mic > llm (same order as its own label code)."""
    if not speaker_map:
        return None
    a = (speaker_map.get("assignments") or {}).get(str(speaker_id))
    if isinstance(a, str):
        pid = a
    elif isinstance(a, dict):
        pid = next((a[k] for k in ("user", "dom", "mic", "llm", "consensus") if a.get(k)), None)
    else:
        pid = None
    if not pid:
        return None
    p = (speaker_map.get("people") or {}).get(pid)
    return {"person_id": pid, **p} if p else {"person_id": pid}


def build_segments(entries, speaker_map, created_ms, with_text=True):
    segs = []
    owner_name = next((p.get("name") for p in (speaker_map.get("people") or {}).values()
                       if p.get("origin") == "self"), None)
    for e in entries:
        if not isinstance(e, dict) or e.get("marker") or e.get("entryKind") == "marker":
            continue
        if not isinstance(e.get("text"), str):
            continue
        sp = e.get("speaker")
        if isinstance(sp, str):
            sp = _legacy_speaker(sp)
        if not isinstance(sp, dict):
            continue
        src = sp.get("source")
        # assignments are keyed by the refined (server-diarized) speaker number;
        # mic/system ids are a separate, per-channel numbering.
        person = _person_for_speaker(speaker_map, sp.get("id")) if src == "refined" else None
        if src == "mic":
            is_owner = True          # the mic channel is the owner
            name = sp.get("name") or owner_name
        elif person:
            is_owner = person.get("origin") == "self"   # diarized speaker the owner/Wispr named
            name = person.get("name") or sp.get("name")
        elif src == "system":
            is_owner = False
            name = sp.get("name")
        else:
            is_owner = None          # unknown: model may infer, marked unsure
            name = sp.get("name")
        if "startRecordingMs" in e:
            t0, t1 = e["startRecordingMs"] / 1000, e.get("endRecordingMs", e["startRecordingMs"]) / 1000
        elif "startEpochMs" in e and created_ms:
            t0 = (e["startEpochMs"] - created_ms) / 1000
            t1 = (e.get("endEpochMs", e["startEpochMs"]) - created_ms) / 1000
        else:
            t0 = t1 = None
        segs.append({
            "t_start": None if t0 is None else round(t0, 2),
            "t_end": None if t1 is None else round(t1, 2),
            "speaker": name or f"{src} {sp.get('id')}",
            "speaker_source": src,
            "is_owner": is_owner,
            "text": e["text"] if with_text else f"<{len(e['text'].split())} words>",
            "wispr_entry_id": e.get("id"),
        })
    segs.sort(key=lambda s: (s["t_start"] is None, s["t_start"] or 0))
    return segs


def meeting_state(row, folder: Path):
    refined = folder / "refined.ndjson"
    refined_size = refined.stat().st_size if refined.exists() else None
    ended = row["endedAt"] is not None
    done = bool(row["finalized"]) and ended and bool(row["transcriptReady"]) and bool(row["summaryReady"])
    return {
        "recording": bool(row["serverRecordingLive"]) or (not ended and not row["finalized"]),
        "ended": ended,
        "finalized": bool(row["finalized"]),
        "transcript_ready": bool(row["transcriptReady"]),
        "summary_ready": bool(row["summaryReady"]),
        "refine_status": row["refineStatus"],
        "refined_bytes": refined_size,
        "done": done,
        "locked_by_plan": bool(row["historyLocked"]) or bool(row["contentWithheld"]),
        "deleted": bool(row["isDeleted"]),
    }


def to_record(row, with_text=True):
    folder = WISPR_DIR / "meetings" / row["id"]
    speaker_map = _json(row["speakerMap"]) or {}
    identity = _json(row["identityContacts"]) or {}
    created_ms = _ms_from_db_date(row["createdAt"])

    entries = _read_ndjson(folder / "refined.ndjson")
    transcript_source = "refined.ndjson"
    if not any("text" in e for e in entries):
        entries = _read_ndjson(folder / "live.ndjson")
        transcript_source = "live.ndjson" if any("text" in e for e in entries) else None

    people = []
    for pid, p in (speaker_map.get("people") or {}).items():
        people.append({"name": p.get("name"), "person_id": pid, "contact_id": p.get("contactId"),
                       "is_owner": p.get("origin") == "self", "from": "wispr-speakerMap"})
    for cid, v in identity.items():
        c = v.get("contact") or {}
        if not any(x["contact_id"] == cid for x in people):
            people.append({"name": c.get("displayName"), "contact_id": cid,
                           "is_owner": bool(c.get("isSelf")), "from": "wispr-identityContacts"})
    for n in _json(row["participantNames"]) or []:
        if isinstance(n, str) and not any(x["name"] == n for x in people):
            people.append({"name": n, "is_owner": None, "from": "wispr-participantNames"})

    cal = None
    if row["calendarEventExternalId"]:
        cal = {
            "external_id": row["calendarEventExternalId"],
            "occurrence_start": _iso_from_ms(row["calendarOccurrenceStartAtUtc"]),
            "title": row["cal_title"],
            "start": _iso_from_ms(row["cal_start"]),
            "end": _iso_from_ms(row["cal_end"]),
            "conference_url": row["cal_url"],
            "attendees": _json(row["cal_participants"]) or _json(row["cal_participant_names"]),
            "self_is_organizer": bool(row["cal_self_organizer"]) if row["cal_self_organizer"] is not None else None,
        }

    devices = _json((folder / "audio-devices.json").read_text(encoding="utf-8")) if (folder / "audio-devices.json").exists() else {}
    audio = []
    for name in AUDIO_FILES:
        p = folder / name
        if p.exists():
            audio.append({"path": str(p), "bytes": p.stat().st_size,
                          "channels": AUDIO_CHANNELS if name.startswith("upload") else name.split(".")[0]})

    return {
        "source": "wispr-flow",
        "native_id": row["id"],
        "title": row["title"] or None,
        "started_at": _iso_from_ms(created_ms),
        "ended_at": _iso_from_ms(row["endedAt"]),
        "recorded_s": None if row["recordedMs"] is None else round(row["recordedMs"] / 1000, 1),
        "captured_ms": _json(row["liveCapturedMs"]),
        "calendar_event": cal,
        "app": (devices or {}).get("meetingPlatform"),
        "people": people,
        "segments": build_segments(entries, speaker_map, created_ms, with_text),
        "transcript_source": transcript_source,
        "tool_summary": (row["deliveredSummary"] or row["summary"]) if with_text else bool(row["summary"]),
        "tool_notes": (row["notes"] or None) if with_text else bool(row["notes"]),
        "tool_share_slug": row["shareSlug"],
        "language": row["summaryLanguage"],
        "audio": audio,
        "state": meeting_state(row, folder),
        "folder": str(folder) if folder.exists() else None,
    }


def read_meetings(ids=None, include_deleted=False, snapshot=False, with_text=True):
    sql = f"SELECT {MEETING_COLS} FROM Meetings m LEFT JOIN CalendarEvents c ON c.externalId = m.calendarEventExternalId"
    where, args = [], []
    if not include_deleted:
        where.append("m.isDeleted = 0")
    if ids:
        where.append(f"m.id IN ({','.join('?' * len(ids))})")
        args += ids
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += " ORDER BY m.createdAt"
    with open_db(snapshot) as db:
        rows = db.execute(sql, args).fetchall()
    return [to_record(r, with_text) for r in rows]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", action="append")
    ap.add_argument("--include-deleted", action="store_true")
    ap.add_argument("--snapshot", action="store_true", help="copy DB to memory first")
    ap.add_argument("--no-text", action="store_true", help="replace transcript/summary text by word counts")
    ap.add_argument("--out")
    a = ap.parse_args()
    recs = read_meetings(a.id, a.include_deleted, a.snapshot, not a.no_text)
    fh = open(a.out, "w", encoding="utf-8") if a.out else sys.stdout
    for r in recs:
        fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    if a.out:
        fh.close()
        print(f"{len(recs)} meeting(s) -> {a.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
