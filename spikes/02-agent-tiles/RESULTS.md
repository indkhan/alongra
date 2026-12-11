# Spike 2 results: agent tiles and take-over

Date 2026-12-11. Machine: i5-12450HX (12 threads), 16 GB, Windows 11, display scale 1.25. Chrome 158.0.8127.108 (headless, throwaway profiles under `profile/`), Electron 45.7.0. Local test pages only (`server.js`); the owner's Chrome profiles and real accounts were never touched.

Run: `npm test` (T1-T5, Electron wall window) and `node t6.js` (three separate profiles, plain node). Raw output: `results/results.json`, `results/t6.json`, `results/run-*.log`, frames in `results/*.jpg|png`.

## Verdict: PASS. Tiles, take-over, hand back and concurrency all work. Four things to change in the docs (below).

## What was tested

| # | Test | Result |
|---|---|---|
| T1 | 3 live tiles (CDP `Page.startScreencast`, JPEG, 400x224, in an Electron wall) | PASS. All three stream at once. Costs below |
| T1 | Frames stop when tile hidden / window minimized | PASS. `stopScreencast` on hide: 0 fps, 0 KB/s, Electron CPU about 0 |
| T2 | Owner clicks inside a tile land on the right element (tile 320 and 800 CSS px wide, i.e. 0.25x and 0.63x scaling) | PASS 14/14, max error 2.2 page px, including 10-13 px targets |
| T2 | Typing: umlauts and symbols (102 chars), Backspace, arrows, Tab, Ctrl+A, Enter (submit and newline), page sees real key codes | PASS all |
| T2 | Ctrl+C / Ctrl+V between owner clipboard and tile (also multi-line with umlauts) | PASS (headless Chrome has no clipboard of its own, so alongra's wall must bridge it; done in `main.js`) |
| T2 | Wheel scroll | PASS |
| T2 | Input latency, key in wall to next frame in tile | median 8 ms, p95 16 ms (best run); 13 / 54 ms with the machine busy |
| T3 | Take over: first owner click/key/wheel pauses the agent before the input is forwarded | PASS. Agent noticed within 38-44 ms, typed 0 chars while paused (2 s) |
| T3 | Owner text goes to the owner's field, "Agent paused / Hand back" banner shows, hover alone does not pause | PASS |
| T3 | Hand back: agent re-focuses its field and finishes its text intact (159/159 chars), banner clears | PASS |
| T4 | Is a QR readable in a tile (WhatsApp pairing via hand me the wheel)? | PASS only when large. See below |
| T5 | Open in window: close headless, relaunch the same profile headed, tab URLs restored; screencast also works on the headed window; back to headless tile | PASS with one caveat (below). 0.57 s out, 1.0 s back (0.7 s without carry) |
| T6 | Three separate headless Chrome profiles at once (the ADR 0026 shape), all typing, all casting; take over profile 1 while 0 and 2 continue | PASS. Others typed 21 chars in the 2 s while profile 1 was paused, owner text landed in profile 1, resume typed again. Cookies isolated per profile |

## Numbers

CPU is in cores of one core (100 = one full core) for Chrome plus Electron combined; machine % is of 12 threads.

| Scenario (3 tiles) | CPU | fps per tile | Bandwidth per tile |
|---|---|---|---|
| Static pages, 3 visible | 0.8 | 0 (frames only on change) | 0 |
| Agent working (typing + scrolling), 3 visible | 47 (3.9 %) | 10.7 | 30-210 KB/s |
| Same, 0 visible (tiles off) | 22 (1.9 %) | 0 | 0 |
| Worst case: full-screen animation in all 3, 3 visible | 376 (31 %) | 95 | 226-1723 KB/s |
| Same, 1 visible | 232 (19 %) | 92 | 288 |
| Same, window minimized | 112 (9 %) | 0 | 0 |
| Same, full-res 1280x800 frames | 621 (52 %) | 44 | 600-5800 |
| Same, 6th frame only (`everyNthFrame 6`) | 227 (19 %) | 16 | 40-290 |

- Launch: Chrome CDP-ready 0.4-0.7 s per profile (1.3 s once), page loaded about 1.5 s. Close 3 profiles: 1.8 s.
- RAM: about 0.56-0.59 GB per headless profile (11 processes each, working set summed, so shared pages are overcounted; matches ADR 0.4-0.8 GB). Three profiles about 1.7 GB. The Electron wall adds little (the T6 node driver +4 MB).
- Three profiles with agents working and tiles live: 51 cores-% Chrome total (about 4 % of the machine), 11 fps and 36 KB/s each.

## Surprises

1. **Without throttling, a busy page casts at about 95 fps and 30 % of the machine for 3 tiles.** Screencast only sends on repaint, so quiet pages are free, but an animated page is not. The fix is cheap: ack frames late (cap about 10 fps: 269 vs 376 cores-%) or `everyNthFrame` (227). Cap tiles at about 10 fps; take-over view can go higher.
2. **Hidden tiles must stop casting, not just hide.** 0 visible dropped Electron CPU from 160 to 0.
3. **QR codes need a big tile.** A 57-module WhatsApp-style QR decodes from a screencast frame only at 640 CSS px wide or more (about 2.7 px per module); at 320 and 480 it fails. So "scan this QR" needs the tile opened large (or a one-shot full-res `Page.captureScreenshot` of the QR element); small tiles are only for watching.
4. **Open in window loses session-only state.** Relaunching the same profile headed kept persistent cookies and localStorage and the tab URLs, but lost session cookies, sessionStorage, half-typed drafts and scroll position (restored only if the host re-injects them; the spike's "carry" path did cookies+sessionStorage+draft+scroll via CDP). Headed Chrome is also not the same process: the pop-out is a close and relaunch, not a move.
5. Headed relaunch no longer reports a headless user agent (good for sites that flag it); in headless the UA must be overridden, as ADR 0026 says.
6. Electron has no clipboard in headless Chrome; copy/paste in a tile has to go through the owner's clipboard (works, tested).
7. A pop-in crashed once (`Object has been destroyed` on the old window); fixed in `main.js`, second full run clean.

## Changes for ADR 0026 / spec / ux

- **ADR 0026**, `browser:<profile>` row: add "tiles stream at most about 10 fps, only while visible; opened-large tile or snapshot for QR codes". Consequences: take-over is proven in Electron (change "Spikes before M3" to done for this item). Add that three profiles at once is about 1.7 GB and 4 % CPU when working.
- **ADR 0026**, Open in window: say it is a profile relaunch (about 1 s) and that session-only state is carried by alongra (cookies, sessionStorage, draft, scroll) or lost; plain "keeps logins" is true only for persistent cookies.
- **ux.md** (E, hand me the wheel and WhatsApp QR): the QR step opens the tile large (at least 640 px wide), never in the small wall tile. Take-over trigger: first click, key or wheel in the tile (not hover); show the "Agent paused / Hand back" banner; agent stops within about 50 ms.
- **Spec**: add a tile budget rule (default 10 fps, 400x224 JPEG q70, stop when not visible) and a clipboard bridge for tiles.
