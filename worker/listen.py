"""Local-only timestamped transcription. Use the existing GPU environment when available."""
import json
import os
import sys
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
handles = []
for folder in (Path(sys.executable).parent.parent / "Lib/site-packages/nvidia").glob("*/bin"):
    handles.append(os.add_dll_directory(str(folder)))
    os.environ["PATH"] = str(folder) + os.pathsep + os.environ["PATH"]

from faster_whisper import WhisperModel
import ctranslate2

gpu = ctranslate2.get_cuda_device_count() > 0
model = WhisperModel(os.environ.get("LOCAL_WHISPER_MODEL", "large-v3-turbo"),
                     device="cuda" if gpu else "cpu", compute_type="float16" if gpu else "int8",
                     local_files_only=True)
tracks = [("", sys.argv[1])]
if sys.argv[2:] == ["stereo"]:
    import av
    from faster_whisper.audio import decode_audio
    with av.open(sys.argv[1]) as audio:
        if audio.streams.audio[0].channels != 2:
            raise ValueError("Wispr stereo required")
    mic, system = decode_audio(sys.argv[1], split_stereo=True)
    tracks = [("Owner · ", mic), ("Participant · ", system)]

result = []
for speaker, track in tracks:
    segments, _ = model.transcribe(track, vad_filter=True, multilingual=True, beam_size=5)
    result.extend({"start": s.start, "end": s.end, "text": speaker + s.text.strip()} for s in segments)
print(json.dumps(sorted(result, key=lambda row: row["start"])))
