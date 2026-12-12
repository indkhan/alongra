# Alongra · A Hundred Strangers

Two-minute fictional product concept set in Berlin. The interfaces are animated mockups. The film combines original generated stills, procedural graphics, synthesized narration and a score synthesized for this cut.

## Local production

Run the scripts from this directory. The workstation uses Python 3.11 with packages in the ignored .deps directory (skia-python 144.1, ModernGL 5.13, NumPy 2.4.6, SciPy 1.17.1 and kokoro-onnx 0.6.1), Windows fonts, OpenGL and FFmpeg with NVENC and libass. Set $env:PYTHONPATH = '.deps' in PowerShell.

1. Run python voice.py for the narration. The local Kokoro v1.0 model and voice pack are kokoro.onnx and voices.bin. The voice is af_heart.
2. Run python sound.py for the stereo mix.
3. Run python master.py board for a contact sheet, then python master.py to render Master.mp4 at 24 fps.
4. Run ./export.ps1 to produce Alongra.mp4 with optional English subtitles and Alongra-Share.mp4 with a dedicated caption strip.

The images in stills.png and second.png are original generated film plates. The star field, waveforms, Windows layers and interface interactions are drawn per frame in master.py. The release files, intermediate renders, narration model and local dependencies stay out of version control.
