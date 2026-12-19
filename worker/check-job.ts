import { mkdtempSync, writeFileSync, rmSync, readFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir, tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { stringify } from "smol-toml";
if (!process.argv.includes("--fixture")) {
  const subscription = process.argv.includes("--subscription");
  const model = subscription
    ? (await import("./settings.js")).configuration().models.orchestrator
    : "qwen3:4b";
  if (subscription)
    assert.ok(model.startsWith("codex::"), "Select a signed-in Codex orchestrator for this live check");
  const root = mkdtempSync(join(tmpdir(), "alongra-runtime-"));
  try {
    const path = join(root, ".alongra");
    mkdirSync(path);
    writeFileSync(
      join(path, "settings.toml"),
      stringify({
        models: { orchestrator: model },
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
      env: {
        ...process.env,
        ...(subscription ? { CODEX_HOME: process.env.CODEX_HOME ?? join(homedir(), ".codex") } : {}),
        HOME: root,
        USERPROFILE: root,
        ALONGRA_RUNTIME_FIXTURE: root,
      },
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
  const fixtureRoot = process.env.ALONGRA_RUNTIME_FIXTURE;
  assert.ok(
    fixtureRoot?.startsWith(join(tmpdir(), "alongra-runtime-")) && home === join(fixtureRoot, ".alongra"),
    "Disposable runtime profile required",
  );
  const r = new FocusRecord(join(home, "test.sqlite"));
  let status = "";
  const b = new Board(r, (m) => {
    if ("workStatus" in m) status = String(m.workStatus);
  });
  try {
    await b.start();
    const request =
      "No shipping integration is available. Prepare an offline manifest in cargo.csv with header item,count then a row for pear with quantity 17. No external actions.";
    await b.handle({ op: "plan", request });
    const [manifest] = r.corpus().jobs();
    assert.ok(manifest, status);
    assert.deepEqual(manifest.grants, ["workspace"]);
    assert.equal(manifest.steps.length, 1);
    assert.equal(manifest.steps[0].target, "cargo.csv");
    await b.handle({ op: "approve", id: manifest.id, version: manifest.version, due: 0 });
    const [result] = r.corpus().jobs();
    assert.equal(result.state, "done");
    assert.equal(
      readFileSync(result.receipts[0].ref, "utf8").trim().replaceAll("\r", ""),
      "item,count\npear,17",
    );
    console.log("Verified an unfamiliar offline job without its preferred integration");
    await b.handle({
      op: "plan",
      request: "Calculate 137 times 23 using PowerShell in your isolated session and check the number.",
    });
    const [calc] = r.corpus().jobs();
    assert.deepEqual(calc.grants, ["terminal"]);
    assert.equal(calc.steps.length, 1);
    assert.match(calc.steps[0].value, /^137\s*\*\s*23$/);
    assert.equal(calc.steps[0].check, String(137 * 23));
    await b.handle({ op: "approve", id: calc.id, version: calc.version, due: 0 });
    const [calculated] = r.corpus().jobs();
    assert.equal(calculated.state, "done");
    assert.equal(calculated.receipts[0].evidence.trim(), String(137 * 23));
    console.log("Verified isolated calculation against independent result");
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
    console.log("Verified MCP discovery, approved read, composition and saved document");
    const { Crew } = await import("./crew.js");
    const { Jobs } = await import("./jobs.js");
    const { Effects } = await import("./effects.js");
    const effects = new Effects(home, r.policy, () => {});
    const jobs = new Jobs(r, effects);
    let discovered = false;
    const c = new Crew(r, jobs, undefined, Date.now, async (_, request, context, signal, available) => {
      const conn = (context as { connected: { tools: { name: string }[] } }).connected;
      assert.deepEqual(
        conn.tools.map((t) => t.name),
        ["inspect"],
      );
      assert.ok(available.includes("mcp"));
      discovered = true;
      return {
        summary: "Inspect",
        steps: [
          {
            kind: "mcp",
            target: "observations",
            value: JSON.stringify({ tool: "inspect", args: { topic: "alpine" } }),
            check: "alpine",
          },
        ],
      };
    });
    try {
      const m = c.save({
        name: "Survey",
        instruction:
          "Use observations if available. If unavailable, create offline.txt containing only unavailable.",
        connector: "observations",
        tools: ["file", "mcp"],
      });
      const j = await c.direct(m, "Read alpine");
      assert.ok(j && discovered);
      assert.equal(j.state, "pending");
      jobs.approve(j.id, j.version);
      await jobs.tick();
      assert.equal(jobs.get(j.id).state, "done");
      writeFileSync(
        join(home, "settings.toml"),
        stringify({ models: (await import("./settings.js")).configuration().models }),
      );
      const fallback = await b.crew.engine.direct(m, m.instruction);
      assert.ok(fallback);
      assert.deepEqual(fallback.grants, ["workspace"]);
      jobs.approve(fallback.id, fallback.version);
      await jobs.tick();
      assert.equal(
        readFileSync(join(home, "work", fallback.id, "offline.txt"), "utf8").trim(),
        "unavailable",
      );
      console.log("Crew verified discovery, scoped read and replanning after connector removal");
    } finally {
      c.close();
      await jobs.close();
      await effects.close();
    }
  } finally {
    await b.close();
    r.close();
  }
}
