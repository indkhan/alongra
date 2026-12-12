$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONPATH = Join-Path $PSScriptRoot '.deps'
python captions.py
if ($LASTEXITCODE) { throw 'Caption generation failed' }
ffmpeg -v error -y -i Master.mp4 -i Alongra.srt -map 0:v -map 0:a -map 1:s -c copy -c:s mov_text -metadata:s:s:0 language=eng -disposition:s:0 0 -metadata title="Alongra - A Hundred Strangers" -movflags +faststart Alongra.mp4
if ($LASTEXITCODE) { throw 'HD export failed' }
ffmpeg -v error -y -i Master.mp4 -vf "scale=1280:720:flags=lanczos,pad=1280:840:0:0:0x080917,subtitles=Alongra.srt:force_style='Fontname=Segoe UI,FontSize=14,Outline=0,Shadow=0,MarginV=7,Bold=1'" -c:v h264_nvenc -preset p5 -rc vbr -cq 24 -b:v 1600k -maxrate 2900k -bufsize 4800k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart Alongra-Share.mp4
if ($LASTEXITCODE) { throw 'Captioned export failed' }

