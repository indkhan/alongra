# 0027 — WhatsApp through wacli, read-only

- Status: Accepted
- Date: 2026-12-10
- Supersedes: [0016](0016-whatsapp-web.md)
- Details: [whatsapp.md](../design/12-v1-gaps/whatsapp.md) · decisions: [DECISIONS.md](../design/12-v1-gaps/DECISIONS.md)

## Context
Memory (ADR 0023) needs every WhatsApp message and voice note in the record as it arrives, written by code. Driving WhatsApp Web as a person would is slow and costs a model call per message. It fetches media by clicking, breaks when the UI changes, and marks chats read on the owner's phone. OpenClaw, Hermes and Beeper all use linked-device libraries instead.

## Decision
- **`wacli`** (whatsmeow, Go, MIT/MPL-2.0) runs as a sidecar the worker supervises, like the sensor. It is linked once as a device by QR (or a pairing code), and runs `sync --follow` in quiet presence mode with media download.
- **Read-only.** alongra never sends a WhatsApp message.
- **alongra never marks a chat read. No exceptions.** A chat is marked read only when the owner opens it.
- **Every event goes into the record by code:** messages, edits, deletes, media as files by hash. Voice notes go to Listening on arrival, then to triage.
- **History on first link:** full history up to 2 GB. Media from the last 90 days is fetched at once; older media on demand.
- **Replies:** alongra drafts them. "Open in WhatsApp ↗" opens the owner's own WhatsApp with the text prefilled (`whatsapp://send?phone=…&text=…`), and the owner presses Send. For a group, the text is copied and the chat is opened. Opening a chat marks it read; that is the owner's click, and the button says so.
- **Backup:** if linking is blocked (for example a passkey step), WhatsApp Web in an agent browser profile is used for reading, and only in a way that sends no read receipts.

## Consequences
- The owner accepts a low but real risk of account restriction. Reported bans cluster on bots, bulk sends, unknown and new numbers; none were found for read-only personal use.
- WhatsApp has no commit type, because the owner sends. UC2 no longer fetches audio by browser; the audio is already in the record.
- Spike 4 (2026-12-10): linking on Windows by QR works with no passkey step; wacli v0.28.0. First link brought only the recent window (687 messages, 272 chats, about 15 per chat, ~20 s), so older history needs a paced background `history fill` per chat, newest first, capped at 2 GB, with the phone online. `--read-only` cannot be used with `sync` (it writes the local store), so read-only is enforced in code: an allowlist of `sync` and read commands; never `send`, `chats mark-read`, `presence`, `profile`, `groups` or `poll`. Quiet presence never announces a device. App-state sync warnings on first link are known noise. Still to check with the owner: phone notifications, unread state kept, a live voice note, backfill depth.
- Verify before building:
  - linking the owner's number on Windows without a passkey step;
  - quiet presence keeps phone notifications;
  - full-history size and time;
  - a 15-minute voice note end to end.
- We keep wacli current when WhatsApp changes its protocol.
