# Spike 6: transcription bake-off (2026-12-11)

Verdict: local PASS (measured). Cloud: NOT RUN. No cloud key exists in this environment, so no cloud numbers are given and none are invented.

## Harness
`export_corpus.py` builds a corpus from the owner's Wispr data into `out/corpus` (git-ignored). `bakeoff.py` runs engines, scores WER and word overlap, and scores diarization on the synthetic call. Engines wired in the harness: local faster-whisper, Soniox, OpenAI (plain and diarize), ElevenLabs Scribe, Deepgram, AssemblyAI. An engine without a key is skipped and never called. `python bakeoff.py --list` shows what is ready.

## Local result (faster-whisper large-v3-turbo, RTX 3050)
16 items, 41.9 min of audio. Mean speed 14.7x real time, range 8.4-28.2x. Clean long files run 19-28x; slower items are the first loads and a hallucination-prone one. The ADR figure of 22-36x holds only for the best case, and I would say "roughly 10-28x" instead. A 1 h call takes about 2-6 min.

Accuracy against references (the reference is Wispr's own `asrText`, so it is not ground truth; WER is a rough guide):
- Clean English dictations: WER 0.013-0.13 (dict02-06, 08, 09), overlap 0.91-0.99.
- dict00 0.22, dict07 0.26 (hyp 354 vs 288 words, probably repeats).
- dict01 (Hindi/Hinglish): 0.79, 416 vs 1329 words, so Whisper turbo drops code-switched speech or the reference is wrong. Needs a human look.
- Mean WER 0.17, pooled 0.33 (dominated by dict01).
- German (wiki-de) and English (wiki-en) read speech ran at 19x and 24x. No WER, no reference text was exported for these.
- The 3 real Wispr meeting audio files are 4.4 s of silence, so they say nothing about call quality.
- Diarization: local has none, `-` in the table. Owner separation has to come from the mic/system split.

## Cloud keys needed to finish
Set any of these (env var) and run `python bakeoff.py --engines all`: `SONIOX_API_KEY`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `DEEPGRAM_API_KEY`, `ASSEMBLYAI_API_KEY`. Model ids were checked against vendor docs on 2026-12-10 and can be overridden by env. Also needed: 3 real recordings from the owner (a real call, ideally mixed German/English), because the corpus has no real multi-speaker call yet; the synthetic call is TTS.

## Change in ADR 0028 / spec
- "The cloud model is picked by a test on 3 real recordings" stays open; the test is ready and blocked on keys plus recordings.
- Restate local speed as 10-28x, not 22-36x, and drop "near-perfect German" until a German reference is scored.
- Keep local as an owner setting, with mixed-language (Hindi) caveat.
- Because local gives no diarization, the meeting item should take diarization from the two capture streams (mic = owner), not from the engine.
