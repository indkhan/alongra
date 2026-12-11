# Spike 5: Wispr Flow reader (2026-12-11)

Verdict: PASS for read-only access and the "finished" signal. PARTIAL for transcript extraction (no real-speech meeting exists on this machine yet).

## What was run
- `wispr_reader.py` opens `%APPDATA%\Wispr Flow\flow.sqlite` with `?mode=ro` (optional in-memory `--snapshot`). It never writes, and Wispr kept running. Tables used: Meetings, plus calendar join.
- `watch_wispr.py --once`, `--timeline <id>`: state diff on stat of flow.sqlite/-wal/meetings folder, one short read-only query only when something changed.

## Findings
- 3 meetings in the DB: 2 deleted (Oct, not transcribed), 1 live (2026-11-28, 6.2 s, silent test).
- Reader emits a record in the meetings.md 7.1 shape: ids, start/end, owner (`is_owner` from speakerMap), mic/system captured ms, audio path (`upload.ogg`, stereo Opus: ch0 mic = owner, ch1 system = others), share slug, summary flag.
- "Finished meeting" signal, from the stored timestamps of the one live meeting (offsets vs `endedAt`):
  - 0.0 s `endedAt` set (recording stopped; fires "ended")
  - +1.1 s liveTranscriptUploadedAt, +1.5 s audioUploadedAt
  - +6.0 s serverRefinedUploadedAt
  - +7.8 s modifiedAt, finalized=1, transcriptReady=1, summaryReady=1, refineStatus=complete (fires "ready")
  - Rule: `ready` = finalized AND transcriptReady AND summaryReady AND refineStatus='complete' AND NOT isDeleted. The whole pipeline took about 8 s after stop. Later row changes (speaker rename, summary regen) arrive as "updated".
- Transcript text: lives in `meetings\<id>\live.ndjson` (live) and `refined.ndjson` (refined, speaker-labelled). The reader parses "Local"/"Remote"/"Speaker N" prefixes into segments with `is_owner`. In the only live meeting both files hold no speech (live.ndjson is just a pause marker; refined.ndjson is 0 bytes), so segments = [] and the text path is untested against real data. The parser is written from the Wispr 1.6.1772 app.asar, not from a sample.

## Not proven
- Segment parsing on a real conversation. Needs one real call recorded with Notetaker (owner action: record a 1 minute chat with someone), then rerun `python wispr_reader.py --id <id>`.
- Whether the owner's plan locks content (`historyLocked`/`contentWithheld` are read and surfaced, never seen set).
- Wispr's official MCP was not touched; DB read is the signal, MCP the content path as ADR 0028 says.

## Change in ADR 0028 / spec
- State the exact ready rule above and the ~8 s latency; the DB (via folder + WAL stat, then one ro query) is the signal, no polling of Wispr's UI.
- Say the DB read is `mode=ro` only, and that the reader falls back to the MCP for text if `refined.ndjson` is empty while `transcriptReady=1`.
- Add: audio is stereo (mic = owner, system = others), so own-voice labelling is free from Wispr audio too.
- Keep step-2 acceptance: parse one real meeting before declaring the adapter done.
