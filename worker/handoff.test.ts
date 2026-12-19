import test from "node:test";
import assert from "node:assert/strict";
import { Handoff, projectAt, threadLink } from "./handoff.js";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("T3 outcome checks require a known finished run and matching repository evidence", async () => {
  let status = "running";
  const adapter = new Handoff(async ([op]) =>
    op === "list"
      ? [{ projectId: "abc", threadId: "xyz", latestRunId: "run", status, link: "local" }]
      : { messages: ["everything passed"] },
  );
  const inspect = (run?: string, file = "README.md", check = "# alongra") =>
    adapter.inspect(process.cwd(), "abc", "xyz", run, file, check);
  assert.equal((await inspect("run")).verified, false);
  status = "completed";
  assert.equal((await inspect()).verified, false);
  assert.equal((await inspect("run", "../")).verified, false);
  assert.equal((await inspect("run", "README.md", "missing proof 921")).verified, false);
  assert.equal((await inspect("run")).verified, true);
});
test("T3 binds exact repo, file, project, thread and run across reconnect", async () => {
  const calls: string[][] = [];
  const adapter = new Handoff(async (args) => {
    calls.push(args);
    if (args[0] === "list")
      return [{ projectId: "abc", threadId: "xyz", latestRunId: "run", status: "completed", link: "local" }];
    if (args[0] === "show")
      return {
        thread: { projectId: "abc", threadId: "xyz", status: "completed", latestRunId: "run" },
        messages: [],
      };
    return { threadId: "xyz", runId: "run" };
  });
  const send = (project: string, thread: string, file: string) =>
    adapter.dispatch(process.cwd(), project, thread, "task", "attempt", [file], new AbortController().signal);
  await assert.rejects(send("other", "xyz", "README.md"));
  await assert.rejects(send("abc", "foreign", "README.md"));
  await assert.rejects(send("abc", "xyz", "../"));
  await send("abc", "xyz", "README.md");
  assert.equal(calls.filter((c) => c[0] === "send").length, 1);
  await assert.rejects(adapter.inspect(process.cwd(), "abc", "xyz", "other"));
  assert.equal((await adapter.inspect(process.cwd(), "abc", "xyz", "run")).verified, false);
});
test("resolve a threadless T3 project by exact active root, including namespaced IDs", (t) => {
  const home = mkdtempSync(join(tmpdir(), "alongra-index-"));
  const folder = join(home, "userdata");
  mkdirSync(folder);
  const db = new DatabaseSync(join(folder, "statev2.sqlite"));
  t.after(() => {
    db.close();
    rmSync(home, { recursive: true, force: true });
  });
  db.exec("CREATE TABLE projection_projects(project_id,workspace_root,deleted_at,archived_at)");
  const add = db.prepare("INSERT INTO projection_projects VALUES (?,?,NULL,?)");
  add.run("mcp:example", home, null);
  add.run("old", home, 1);
  assert.equal(projectAt(home, home), "mcp:example");
  assert.throws(() => projectAt(folder, home));
  add.run("other", home, null);
  assert.throws(() => projectAt(home, home));
});
test("T3 queued runs, questions and background work keep the original and cannot receive another brief", async () => {
  const link = "https://app.t3.codes/threads/environment/mcp%3Athread";
  assert.equal(threadLink(link, "mcp:thread"), link);
  assert.equal(threadLink(link, "different"), undefined);
  assert.equal(threadLink(link + "?redirect=other", "mcp:thread"), undefined);
  assert.equal(threadLink(link.replace("app.t3.codes", "other.invalid"), "mcp:thread"), undefined);
  for (const state of [
    { status: "preparing" },
    { status: "queued" },
    { status: "starting" },
    { status: "running" },
    { status: "waiting", waitingForInput: true },
    { status: "completed", pendingBackgroundTasks: [{}] },
  ]) {
    const adapter = new Handoff(async ([op]) => {
      assert.equal(op, "list");
      return [{ projectId: "mcp:example", threadId: "mcp:thread", latestRunId: "run", link, ...state }];
    });
    const proof = await adapter.inspect(process.cwd(), "mcp:example", "mcp:thread", "run");
    assert.equal(proof.pending, true);
    assert.equal(proof.t3Link, link);
    assert.equal(proof.needsInput, state.status === "waiting");
    await assert.rejects(
      adapter.dispatch(
        process.cwd(),
        "mcp:example",
        "mcp:thread",
        "task",
        "attempt",
        [],
        new AbortController().signal,
      ),
      /unavailable/,
    );
  }
});
test("reject a thread in another checkout before staging the original", async () => {
  const row = { projectId: "abc", threadId: "xyz", latestRunId: "run", status: "completed" };
  const adapter = new Handoff(async ([op]) =>
    op === "list" ? [row] : { thread: { ...row, worktreePath: "another" } },
  );
  let staged = false;
  await assert.rejects(
    adapter.dispatch(
      process.cwd(),
      "abc",
      "xyz",
      "task",
      "attempt",
      [],
      new AbortController().signal,
      undefined,
      undefined,
      () => {
        staged = true;
        return "original.wav";
      },
    ),
    /worktree/,
  );
  assert.equal(staged, false);
});
