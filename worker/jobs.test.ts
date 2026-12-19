import test from "node:test";
import assert from "node:assert/strict";
import { Jobs, delegate, type Executor, type Job } from "./jobs.js";
import { FocusRecord } from "./record.js";
import { save } from "./accounts.js";
import { mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Notebook } from "./notebook.js";
import { lessons, recall } from "./recall.js";
test("one-off tasks never create lessons, explicit corrections persist only in scope and invalidate old plans", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "lessons-")),
    path = join(root, "db");
  let r = new FocusRecord(path);
  t.after(() => {
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  const env = {} as Executor;
  new Jobs(r, env).propose("Use indigo once for Helix", "local", proposal);
  const n = { page: "lessons", scope: "Helix", text: "Use amber for labels" };
  const first = new Notebook(r, join(root, "book")).remember(n);
  r.close();
  r = new FocusRecord(path);
  assert.deepEqual(
    lessons(r.corpus(), "helix").map((d) => d.text),
    [n.text],
  );
  assert.deepEqual(lessons(r.corpus(), "Helix Plus"), []);
  assert.equal((await recall(r, "amber for Atlas")).hits.length, 0);
  const jobs = new Jobs(r, env);
  const j = jobs.propose("Helix", "local", proposal, undefined, undefined, [first]);
  assert.throws(() =>
    jobs.propose(
      "Helix",
      "local",
      { ...proposal, steps: [{ ...a, kind: "terminal" }] },
      undefined,
      undefined,
      [first],
    ),
  );
  const last = new Notebook(r, join(root, "book")).remember({ ...n, replaces: first, text: "Use teal" });
  assert.throws(() => jobs.approve(j.id, j.version));
  assert.deepEqual(
    lessons(r.corpus(), "Helix").map((d) => d.id),
    [last],
  );
  r.forget(last);
  assert.equal(jobs.list().length, 1);
});
const a = { kind: "file", target: "test.txt", value: "red", check: "red" };
const proposal = { summary: "Create a file", steps: [a] };
test("calendar warnings leave full plans intact and disappear on Forget", async (t) => {
  const { Board } = await import("./board.js");
  const root = mkdtempSync(join(tmpdir(), "clash-plan-")),
    record = new FocusRecord(":memory:");
  let view = "";
  const b = new Board(
    record,
    (m) => {
      if ("jobs" in m) view = JSON.stringify(m.jobs);
    },
    root,
  );
  t.after(async () => {
    await b.close();
    record.close();
    rmSync(root, { recursive: true, force: true });
  });
  const start = +new Date(2032, 3, 14, 9);
  save(record, {
    source: "Calendar",
    account: "abc",
    item: "private",
    title: "Gondola",
    text: "Reservation",
    when: { start, end: start + 3600000 },
  });
  const summary = "a".repeat(300);
  await b.handle({ op: "plan", request: "April 14 2032 at 9:15am", direct: { ...proposal, summary } });
  assert.match(view, /Gondola/);
  assert.equal(record.corpus().jobs()[0].summary, summary);
  assert.doesNotMatch(JSON.stringify(record.corpus().jobs()), /Gondola/);
  record.forget(record.corpus().latest("Calendar")[0]!);
  b.publish();
  assert.doesNotMatch(view, /Gondola/);
});
test("Forget cleans unchanged workspace copies across restarts and preserves user edits", async (t) => {
  const { Board } = await import("./board.js");
  const { Effects } = await import("./effects.js");
  const root = mkdtempSync(join(tmpdir(), "alongra-forget-"));
  const db = join(root, "tasks.sqlite");
  const record = new FocusRecord(db);
  const env = new Effects(root, record.policy, () => {});
  const jobs = new Jobs(record, env);
  save(record, { source: "Inbox", item: "a", account: "b", title: "Trip", text: "hello" });
  const source = record.corpus().latest()[0]!;
  const j = jobs.propose("two", "local", { ...proposal, steps: [a, { ...a, target: "two.txt" }] }, source);
  jobs.approve(j.id, j.version);
  await jobs.tick();
  const paths = jobs.get(j.id).receipts.map((p) => p.ref!);
  assert.equal(paths.length, 2);
  writeFileSync(paths[1]!, "edited");
  record.forget(source);
  await env.close();
  record.close();
  const reopened = new FocusRecord(db);
  const board = new Board(reopened, () => {}, root);
  t.after(async () => {
    await board.close();
    reopened.close();
    rmSync(root, { recursive: true, force: true });
  });
  board.publish();
  assert.deepEqual(
    paths.map((p) => existsSync(p)),
    [false, true],
  );
  assert.deepEqual(reopened.corpus().forgottenJobs(), []);
});
function fixture() {
  const record = new FocusRecord(":memory:");
  let calls = 0;
  const env: Executor = {
    async run() {
      calls++;
      return { verified: true, evidence: "matched", undo: "handle" };
    },
    async reconcile() {
      return undefined;
    },
    async release() {},
    async undo() {},
  };
  const jobs = new Jobs(record, env);
  return { record, jobs, env, calls: () => calls };
}
test("owner approval covers a versioned plan once, never a changed destination or inherited extra access", async (t) => {
  const { record, jobs, calls } = fixture();
  t.after(() => record.close());
  const j = jobs.propose("test", "local", proposal);
  await jobs.tick();
  assert.equal(calls(), 0);
  jobs.approve(j.id, j.version);
  assert.throws(() => jobs.approve(j.id, j.version));
  await Promise.all([jobs.tick(), jobs.tick()]);
  assert.equal(calls(), 1);
  assert.equal(jobs.get(j.id).state, "done");
  await jobs.undo(j.id);
  assert.equal(jobs.get(j.id).state, "undone");
  const b = jobs.propose("test", "local", proposal);
  const approved = jobs.approve(b.id, b.version);
  approved.steps[0]!.target = "other";
  approved.version++;
  record.corpus().saveJob(approved);
  await jobs.tick();
  assert.equal(calls(), 1);
  assert.equal(jobs.get(b.id).state, "failed");
  assert.throws(() => delegate(["workspace"], ["host-terminal"]));
});
test("cancel before due, pause between actions and resume without replay", async (t) => {
  const { record, jobs, env, calls } = fixture();
  t.after(() => record.close());
  const j = jobs.propose("later", "local", proposal);
  jobs.approve(j.id, j.version, Date.now() + 50000);
  await jobs.tick();
  jobs.cancel(j.id);
  assert.equal(calls(), 0);
  const b = jobs.propose("batch", "local", { ...proposal, steps: [a, { ...a, target: "two" }] });
  const run = env.run;
  env.run = async (...args) => {
    if (!calls()) jobs.pause(b.id);
    return run(...args);
  };
  jobs.approve(b.id, b.version);
  await jobs.tick();
  assert.equal(jobs.get(b.id).state, "paused");
  jobs.resume(b.id);
  await jobs.tick();
  assert.equal(calls(), 2);
  assert.equal(new Set(jobs.get(b.id).receipts.map((p) => p.key)).size, 2);
});
test("lost acknowledgement reconciles from evidence or stays unconfirmed", async (t) => {
  const { record, jobs, env } = fixture();
  t.after(() => record.close());
  let intent: Job | undefined;
  env.run = async (j) => {
    intent = jobs.get(j.id);
    throw Error();
  };
  const j = jobs.propose("finish", "local", proposal);
  jobs.approve(j.id, j.version);
  await jobs.tick();
  assert.ok(intent?.intent);
  assert.equal(jobs.get(j.id).state, "unconfirmed");
  const restarted = new Jobs(record, env);
  await restarted.reconcile(j.id);
  assert.equal(restarted.get(j.id).state, "unconfirmed");
  env.reconcile = async () => ({ verified: true, evidence: "read back" });
  await restarted.reconcile(j.id);
  assert.equal(restarted.get(j.id).state, "done");
});
test("Forget removes linked plans and prevents late approvals", async (t) => {
  const { record, jobs } = fixture();
  t.after(() => record.close());
  save(record, { source: "Inbox", item: "a", account: "b", title: "Trip", text: "hello" });
  const id = record.corpus().latest()[0]!;
  const j = jobs.propose("draft", "local", proposal, id);
  record.forget(id);
  assert.throws(() => jobs.approve(j.id, j.version));
  assert.deepEqual(jobs.list(), []);
});
test("a late success after Stop cannot resume the remaining approved steps", async (t) => {
  const { record, jobs, env } = fixture();
  t.after(() => record.close());
  const j = jobs.propose("two files", "local", { ...proposal, steps: [a, { ...a, target: "two" }] });
  let calls = 0;
  env.run = async () => {
    calls++;
    jobs.cancel(j.id);
    return { verified: true, evidence: "accepted" };
  };
  env.reconcile = async () => ({ verified: true, evidence: "saved" });
  jobs.approve(j.id, j.version);
  await jobs.tick();
  assert.equal(jobs.get(j.id).state, "unconfirmed");
  await jobs.reconcile(j.id);
  jobs.resume(j.id);
  await jobs.tick();
  assert.equal(jobs.get(j.id).state, "cancelled");
  assert.equal(calls, 1);
});
test("takeover during the last action holds the environment until handback", async (t) => {
  const { record, jobs, env } = fixture();
  t.after(() => record.close());
  const j = jobs.propose("one", "local", proposal);
  let released = false;
  env.run = async () => {
    jobs.pause(j.id);
    return { verified: true, evidence: "checked" };
  };
  env.release = async () => {
    released = true;
  };
  jobs.approve(j.id, j.version);
  await jobs.tick();
  assert.equal(jobs.get(j.id).state, "paused");
  assert.equal(released, false);
  jobs.resume(j.id);
  assert.equal(jobs.get(j.id).state, "done");
  assert.ok(released);
});
test("an isolated task cannot submit a hand-crafted host step", async (t) => {
  const { Board } = await import("./board.js");
  const record = new FocusRecord(":memory:");
  const board = new Board(record, () => {});
  t.after(async () => {
    await board.close();
    record.close();
  });
  await board.handle({
    op: "plan",
    request: "Use an isolated session",
    direct: { summary: "host", steps: [{ ...a, kind: "host-terminal" }] },
  });
  assert.deepEqual(record.corpus().jobs(), []);
});

test("a private result stops a cloud report before the executor receives the next step", async (t) => {
  const { record, jobs, env } = fixture();
  t.after(() => record.close());
  const ran: string[] = [];
  env.run = async (_job, step) => {
    ran.push(step.kind);
    return { verified: true, evidence: "local content", localOnly: true };
  };
  const j = jobs.propose("Summarize", "codex::example", {
    summary: "Read a note",
    steps: [
      { kind: "mcp", target: "notes", value: '{"tool":"read"}', check: "content" },
      { kind: "report", target: "summary.txt", value: "Summarize", check: "" },
    ],
  });
  jobs.approve(j.id, j.version);
  await jobs.tick();
  assert.deepEqual(ran, ["mcp"]);
  assert.equal(jobs.get(j.id).state, "failed");
});
