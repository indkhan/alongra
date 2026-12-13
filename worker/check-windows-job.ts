import { host, Computer } from "./windows.js";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
const signal = AbortSignal.timeout(90000);
const result = await host("Write-Output (11*13)", process.cwd(), signal, () => {});
assert.equal(result.code, 0);
assert.match(result.output, /143/);
console.log("Host PTY verified");
const c = new Computer(resolve("dist/test-leases"));
try {
  await c.start();
  console.log("MXC started");
  const text = await c.terminal("Write-Output (17*11)", signal);
  assert.match(text, /187/);
  console.log("Isolated PowerShell verified");
  await c.connect();
  const ping = await c.request({ op: "ping" });
  assert.ok(ping.session);
  const frame = await c.request({ op: "shot" });
  assert.ok(frame.b64.length > 100);
  console.log("Agent desktop frame verified");
} finally {
  await c.close();
  console.log("Session released");
}
