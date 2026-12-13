$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
function Write-VoiceFixture([string]$name, [string]$words) {
    $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try {
        $speaker.SetOutputToWaveFile((Join-Path $PWD "dist/$name.wav"))
        $speaker.Speak($words)
    } finally { $speaker.Dispose() }
}
Write-VoiceFixture 'listen' 'The blue lantern will arrive on Thursday. Please update the shipping manifest.'
Write-VoiceFixture 'other' 'I promise to bring the paper maps to our next meeting.'
ffmpeg -v error -y -i dist/listen.wav -i dist/other.wav -filter_complex '[0:a]apad=whole_dur=12[a];[1:a]adelay=6000[b];[a][b]amerge=inputs=2' -ac 2 dist/meeting.wav
if ($LASTEXITCODE) { throw 'Stereo fixture failed' }
ffmpeg -v error -y -i dist/listen.wav -i dist/other.wav -filter_complex '[0:a]apad=whole_dur=900[a];[1:a]adelay=894000[b];[a][b]amix=inputs=2' -ac 1 -ar 16000 -c:a libopus dist/long-note.ogg
if ($LASTEXITCODE) { throw 'Voice note fixture failed' }
