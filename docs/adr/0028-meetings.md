# 0028 — Meetings and calls: the owner's notetaker first, own capture as fallback

- Status: Accepted
- Date: 2026-12-10
- Amends: [0008](0008-sensing.md) (call detection, audio capture), [0019](0019-crew-model.md) and [0020](0020-brains-and-routing.md) (local transcription allowed), [0024](0024-ai-call-categories.md) (Listening may be local)
- Details: [meetings.md](../design/12-v1-gaps/meetings.md) · decisions: [DECISIONS.md](../design/12-v1-gaps/DECISIONS.md)

## Context
Meetings and calls hold promises in both directions, dates and decisions that memory needs. The owner wants alongra to use what they already have. They have Wispr Flow, whose Notetaker records calls on Windows without a bot. If there is nothing, alongra does it itself. Privacy of other participants is not a constraint (personal use).

## Decision
- **Detect, then use what's there.** At setup and when apps change, alongra finds the notetakers and call apps the owner has.
  - Wispr Flow is read through its official MCP, with its local database as the "meeting finished" signal. The database is opened `mode=ro` only (never written; Wispr keeps running), watched by a stat of the file, WAL and meetings folder, then one short query. A meeting is `ready` when `finalized` AND `transcriptReady` AND `summaryReady`=1 AND `refineStatus`='complete' AND NOT `isDeleted` (about 8 s after stop; later changes arrive as "updated"). If `refined.ndjson` is empty while `transcriptReady`=1, the text comes from the MCP. Wispr audio is stereo (channel 0 mic = owner, channel 1 system = others).
  - Other tools (Granola, Fireflies, Fathom, Read.ai, Gemini/Zoom notes by mail) are read through their MCP or API when present.
- **Own capture when nothing records:** 60 s into a real call, if no notetaker is recording, alongra records silently. The mic and the call audio are separate streams, so the owner's words are known.
- **Only real calls:** a live call in a call app (Teams, Zoom, Meet, WhatsApp, Discord…) with other people's voices. Never videos, music or dictation. Detection uses mic capture sessions, call controls in UIA, and meeting URLs.
- **Every real call is kept**, personal ones too, with or without a calendar event. Audio and transcripts are kept forever.
- **Transcription (Listening):** a cloud model by default, picked by a test on 3 of the owner's real recordings. Local Whisper turbo on the GPU (measured at roughly 10–28× real time, mean 14.7×; a 1 h call takes about 2–6 min; German not yet scored; mixed-language speech such as Hindi/Hinglish is poor) is an owner setting. Local has no diarization. This is the one exception to "no local models".
- **After the call, straight to consider (Deep).** No triage gate. It produces:
  - loops in both directions ("you promised", "they owe you");
  - closed loops;
  - fixed points for agreed dates;
  - people/project lines and a journal entry;
  - at most one ready offer.
- **The owner's spoken words count as "heard in a meeting"** (sourced like sent mail, `[src:meeting:<id>#time]`), not as `[you:]`.
- **Nothing during the call.** Results wait (ADR 0018): "Call with Lena · 3 you promised · 2 they owe you · notes ↗", on the pill or at the source (the calendar event, the chat, the tool's page).
- Notes live in alongra and link to the tool's own page. Nothing is written back to the calendar by default.

## Consequences
- The sensor gains a `call` event and WASAPI loopback + mic capture.
- Diarization comes from the two capture streams (mic = owner), not from the engine.
- The record gains a meeting item: segments with a speaker and `is_owner`, the calendar link, the tool's summary, and audio blobs.
- Calendar linking: the tool's own link, otherwise a meeting-URL or caller match, otherwise time overlap as a hint only.
- Spikes 5 and 6 (2026-12-11): the Wispr read-only reader and ready signal pass; transcript parsing is untested on real speech (parse one real meeting before calling the adapter done). The cloud bake-off harness is ready but needs API keys and 3 real recordings, so the cloud pick stays open.
- Build order: Wispr adapter, call detection and meeting → consider come in memory step 2; own capture and the local option in step 3.
