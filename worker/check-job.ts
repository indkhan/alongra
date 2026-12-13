import { mkdtempSync, writeFileSync, rmSync, readFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { stringify } from "smol-toml";
if (!process.argv.includes("--fixture")) {
  const root = mkdtempSync(join(tmpdir(), "alongra-runtime-"));
  try {
    const path = join(root, ".alongra");
    mkdirSync(path);
    writeFileSync(
      join(path, "settings.toml"),
      stringify({
        servers: {
          observations: {
            kind: "stdio",
            command: process.execPath,
            args: [resolve("dist/worker/fixtures/mcp-server.js")],
          },
        },
      }),
    );
    const c = spawnSync(process.execPath, ["dist/worker/check-job.js", "--fixture"], {
      windowsHide: true,
      env: { ...process.env, HOME: root, USERPROFILE: root },
      stdio: "inherit",
    });
    assert.equal(c.status, 0);
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
} else {
  const { FocusRecord } = await import("./record.js");
  const { Board } = await import("./board.js");
  const { home } = await import("./settings.js");
  const r = new FocusRecord(join(home, "test.sqlite"));
  let status = "";
  const b = new Board(r, (m) => {
    if ("workStatus" in m) status = String(m.workStatus);
  });
  try {
    await b.start();
    await b.handle({ op: "discover", server: "observations" });
    assert.match(status, /1 read tools/);
    await b.handle({
      op: "plan",
      request: "Prepare an observation note",
      direct: {
        summary: "Read observations and write a note",
        steps: [
          {
            kind: "mcp",
            target: "observations",
            value: JSON.stringify({ tool: "inspect", args: { topic: "the lantern is teal" } }),
            check: "teal",
          },
          {
            kind: "report",
            target: "note.md",
            value: "Write a short field observation preserving the exact color word.",
            check: "teal",
          },
        ],
      },
    });
    const [j] = r.corpus().jobs();
    assert.ok(j, status);
    await b.handle({ op: "approve", id: j.id, version: j.version, due: 0 });
    const [done] = r.corpus().jobs();
    assert.equal(done.state, "done", done.note ?? done.receipts.at(-1)?.evidence);
    assert.match(readFileSync(done.receipts[1].ref, "utf8"), /teal/);
    assert.equal(done.receipts.length, 2);
    console.log("Verified MCP discovery, approved read, local composition and saved document");
  } finally {
    await b.close();
    r.close();
  }
}
