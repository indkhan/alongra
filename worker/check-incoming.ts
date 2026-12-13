import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { home } from "./settings.js";
import { FocusRecord } from "./record.js";
import { WhatsApp, wispr } from "./incoming.js";
import { listen } from "./listening.js";
const r = new FocusRecord(":memory:");
const signal = AbortSignal.timeout(120000);
try {
  const reader = new WhatsApp(r, join(home, "whatsapp"), "test");
  const first = await reader.scan(signal, 60);
  assert.ok(first.added);
  assert.equal((await reader.scan(signal)).added, 0);
  const old = await reader.scan(signal, 30, true);
  assert.ok(old.added);
  const meetings = await wispr(r, join(process.env.APPDATA!, "Wispr Flow"), Date.now());
  assert.equal((await wispr(r, join(process.env.APPDATA!, "Wispr Flow"), Date.now())).added, 0);
  assert.equal(r.corpus().attention.next(Date.now()), undefined);
  console.log({ first, old, meetings });
  const voice = await listen(resolve("dist/listen.wav"), signal);
  assert.match(voice, /lantern/i);
  assert.match(voice, /Thursday/i);
  console.log("Local Listening passed");
} finally {
  r.close();
}
