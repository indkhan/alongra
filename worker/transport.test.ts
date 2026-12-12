import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "./mcp.js";
import { fileURLToPath } from "node:url";
test("added stdio MCP exposes only unambiguous declared reads", async (t) => {
  const c = new AbortController();
  const reader = await connect(
    {
      kind: "stdio",
      command: process.execPath,
      args: [fileURLToPath(new URL("./fixtures/mcp-server.js", import.meta.url))],
    },
    c.signal,
  );
  t.after(() => reader.close());
  assert.deepEqual(
    reader.tools.map((x) => x.name),
    ["inspect"],
  );
  assert.equal(await reader.read("inspect", { topic: "tides" }), "fixture tides");
  for (const name of ["unknown", "mutate", "conflict"])
    await assert.rejects(reader.read(name, { topic: "tides" }), /read-only/);
  c.abort();
  await assert.rejects(reader.read("inspect", { topic: "tides" }));
});
