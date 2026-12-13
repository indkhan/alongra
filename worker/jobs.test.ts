import test from "node:test";
import assert from "node:assert/strict";
import { Jobs, delegate, type Executor, type Job } from "./jobs.js";
import { FocusRecord } from "./record.js";
import { save } from "./accounts.js";
const a = { kind: "file", target: "test.txt", value: "red", check: "red" };
const proposal = { summary: "Create a file", steps: [a] };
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
