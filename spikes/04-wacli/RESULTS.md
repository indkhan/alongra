# Spike 4: WhatsApp through wacli (2026-12-10)

ADR [0027](../../docs/adr/0027-whatsapp-wacli-read-only.md). wacli v0.28.0 (Windows amd64; its SHA-256 matched the release `checksums.txt`). Store: `%USERPROFILE%\.alongra\whatsapp`.

## Results

| Check | Result |
|---|---|
| Linking the owner's number on Windows by QR | **Pass.** No passkey step was asked. The QR was rendered to a local page that refreshed itself (`qr_watch.py`), and the owner scanned it on the first try. |
| First history on link (`--full-history --history-size-mb 2048`) | **Partly.** 687 messages, 272 chats, 262 contacts and 116 groups arrived in about 20 s. But the phone sent only its recent window, about 15 messages per chat. Older history has to be requested per chat with `wacli history backfill` / `fill`, with the phone online. |
| Live sync (`sync --follow --presence-mode quiet --download-media --events`) | **Running.** It connected; offline sync completed. |
| Presence | The "available" presence was never sent (no PushName), so the phone isn't told a device is online. Quiet mode keeps it that way. |
| `--read-only` flag | **Can't be used with sync:** sync writes the local store, so the flag rejects it. alongra enforces read-only in code instead: the wrapper only runs `sync` and read commands, never `send`, `chats mark-read`, `presence`, `profile`, `groups` or `poll`. |
| Warnings | App-state sync warnings (LTHash mismatch, missing app-state keys) and unhandled protocol payloads. These are known whatsmeow noise on first link; messages still stored. Watch whether app state (archive/pin/mute labels) recovers. |
| Store lock | `sync --follow` holds the lock. Reads (`messages`, `history coverage`, `doctor`) still work alongside it. |

## Still to check with the owner
1. Notifications on the phone still arrive while wacli is linked (quiet presence).
2. A chat that was unread before linking is still unread on the phone (nothing marked read).
3. A new incoming message and a voice note show up in the store within seconds, with media downloaded.
4. A history backfill for one chat: how far back it goes and how long it takes.

## For the real build
- The worker supervises `wacli sync --follow …` with `--webhook http://127.0.0.1:<port> --webhook-secret …`. Each POST becomes a record item, written by code.
- An allowlist of wacli subcommands lives in code. Send and mark-read are never reachable.
- History: after linking, run a background `history fill` across chats, paced, newest chats first, capped at 2 GB. Media older than 90 days is fetched on demand.
