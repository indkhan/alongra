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
segments, info = model.transcribe(sys.argv[1], vad_filter=True, multilingual=True, beam_size=5)
print(json.dumps([{"start": s.start, "end": s.end, "text": s.text.strip()} for s in segments]))
