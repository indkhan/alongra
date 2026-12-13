import test from "node:test";
import assert from "node:assert/strict";
import { Handoff } from "./handoff.js";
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
      return [{ projectId: "abc", threadId: "xyz", latestRunId: "run", status: "running", link: "local" }];
    if (args[0] === "show") return { messages: [] };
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
