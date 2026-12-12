# Friday, Somehow

An Alongra concept film told in the first person. One Berlin student has a presentation, a key pickup and a café shift on Friday. A question he emailed on Monday gets answered by a website change on Friday evening.

Harbor Hack, the sample records and the funding policy are fictional. All product interactions are animated mockups. The film uses original generated photo plates, scripted animation, a locally synthesized voice (Kokoro am_michael) and an original procedural score.

## Rendering

Use the Windows production environment described in the [first film notes](../README.md). From this directory set $env:PYTHONPATH = (Resolve-Path ../.deps).Path in PowerShell.

1. Run python voice.py to generate the English voice clips with the model files in the parent directory.
2. Run python mix.py for the soundtrack and timed subtitles. The music uses synthesis functions from the first film.
3. Run python friday.py board to preview the cut. Run python friday.py to render the full 24 fps master.
4. Run ./export.ps1 to package Friday.mp4 with optional English subtitles and Friday-Share.mp4 with visible captions in a strip below the picture.

The edit, graphics, scoring and outputs live here, separate from the first film.
