import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { listen } from "./listening.js";
const audio = spawn("dist/call-audio.exe", ["--fixture", "dist/listen.wav"], { windowsHide: true });
const buffers: Buffer[] = [];
audio.stdout.on("data", (b) => buffers.push(b));
assert.equal((await once(audio, "close"))[0], 0);
const pcm = Buffer.concat(buffers);
assert.ok(pcm.length > 6 * 192000);
let energy = 0;
for (let i = 0; i < pcm.length; i += 4) {
  assert.equal(pcm.readInt16LE(i), 0);
  energy += Math.abs(pcm.readInt16LE(i + 2));
}
assert.ok(energy > 100000);
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-f",
    "s16le",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-i",
    "pipe:0",
    "-ar",
    "16000",
    "dist/loopback.flac",
  ],
  { input: pcm, windowsHide: true },
);
const transcript = await listen("dist/loopback.flac", new AbortController().signal, true);
assert.match(transcript, /Participant .*lantern/i);
assert.doesNotMatch(transcript, /Owner/);
console.log("Process loopback → participant only → offline Whisper verified.");
