import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { learnProcedure } from "./procedures.js";
import { Crew, type Planner } from "./crew.js";
import { Jobs, type Executor } from "./jobs.js";
import { FocusRecord } from "./record.js";
import { Delivery } from "./delivery.js";
test("private procedure limits survive reuse and forgetting removes all descendants", async (t) => {
  const r = new FocusRecord(":memory:"),
    jobs = new Jobs(r, env);
  t.after(() => r.close());
  const db = r.corpus();
  const id = "a".repeat(64);
  db.crew.addProcedure({
    id,
    workspaceOnly: true,
    records: [],
    jobs: [],
    when: Date.now(),
    description: "Private",
    steps: ["Prepare"],
    pitfalls: "",
  });
  const c = new Crew(r, jobs, undefined, Date.now, async (...args) => {
    assert.deepEqual(args[4], ["file"]);
    return planner(...args);
  });
  const definition = { name: "First", instruction: "Prepare", tools: ["file", "site"], procedure: id };
  const cloud = c.save({ ...definition, name: "Remote", model: "claude::sonnet" });
  await assert.rejects(c.direct(cloud, "Draft"), /local-only/);
  const first = c.save({ ...definition, model: "fixture" });
  const j = await c.direct(first, "Draft");
  assert.ok(j);
  jobs.approve(j.id, 1);
  await jobs.tick();
  const derived = await learnProcedure(r, new AbortController().signal, j.id, async () => ({
    examples: [1],
    description: "Derived",
    steps: ["Prepare again"],
    pitfalls: "",
  }));
  assert.ok(derived?.workspaceOnly);
  const next = c.save({
    name: "Second",
    model: "fixture",
    instruction: "Prepare",
    tools: ["file", "site"],
    procedure: derived.id,
  });
  assert.ok(await c.direct(next, "Draft again"));
  db.crew.removeProcedure(id);
  assert.deepEqual(db.crew.procedures(), []);
  assert.deepEqual(jobs.list(), []);
});
const day = 86400000;
const schedule = {
  zone: "UTC",
  days: [1, 2, 3, 4, 5, 6, 7],
  time: "09:00",
  missed: "latest",
  windowMinutes: 60,
};
const start = Date.parse("2030-07-01T09:00Z");
const base = {
  name: "Glacier",
  instruction: "Note changes",
  trust: "auto",
  source: "Mail",
  reports: "quiet",
  schedule,
};
const planner: Planner = async (_, request, context) => ({
  summary: request,
  steps: [{ kind: "file", target: "summary.txt", value: JSON.stringify(context), check: "" }],
});
const env: Executor = {
  async run() {
    return { verified: true, evidence: "written" };
  },
  async release() {},
  async reconcile() {
    return undefined;
  },
  async undo() {},
};
function arrival(r: FocusRecord, ts: number, text: string) {
  r.ingest({
    t: "revision",
    ts,
    source: "Mail",
    mode: "live",
    item: text,
    revision: "1",
    account: "abc",
    title: "Updates",
    text,
  });
}
test("a planner wake must be opted in and cannot recursively authorize work", async (t) => {
  let now = start;
  const clock = () => now,
    r = new FocusRecord(":memory:", [], clock),
    jobs = new Jobs(r, env, undefined, clock);
  t.after(() => r.close());
  const c = new Crew(r, jobs, undefined, clock, async (...args) => ({
    ...(await planner(...args)),
    wake: { at: new Date(now + 60000).toISOString(), reason: "Look again" },
  }));
  const m = c.save({ ...base, source: "", heartbeat: true });
  await c.tick();
  assert.equal(c.member(m.id).wake?.at, now + 60000);
  await jobs.tick();
  now += 60000;
  await c.tick();
  assert.equal(c.member(m.id).wake, undefined);
  assert.equal(jobs.list()[0]?.state, "pending");
});
test("approval notices and quiet exceptions honour receipt evidence, viewed status and changed versions", async (t) => {
  for (const [reports, trust, condition, expected] of [
    ["bring", "ask", "", 1],
    ["quiet", "auto", "written", 1],
    ["quiet", "auto", "other", 0],
    ["bring", "silent", "", 0],
  ] as const) {
    const clock = () => start,
      r = new FocusRecord(":memory:", [], clock),
      jobs = new Jobs(r, env, undefined, clock);
    t.after(() => r.close());
    const c = new Crew(r, jobs, undefined, clock, planner),
      d = new Delivery(r, clock);
    d.s.setting("since", "1");
    const m = c.save({ ...base, source: "", reports, trust, condition });
    await c.tick();
    await jobs.tick();
    d.heartbeat();
    d.heartbeat();
    assert.equal(d.s.cards().length, expected);
    const j = jobs.list()[0]!;
    if (expected) {
      if (trust === "ask") assert.match(d.s.cards()[0]!.title, /approval/);
      d.viewed(j.id, j.version);
      d.heartbeat();
      assert.equal(d.s.cards().filter((x) => d.valid(x)).length, 0);
    }
    c.save({ ...m, reports: "bring", trust: "auto" }, m.id, m.version);
    d.heartbeat();
    assert.equal(d.s.cards().filter((x) => d.valid(x)).length, 0);
  }
});
test("a failed trigger check backs off without blocking fresh work or repeating effects", async (t) => {
  let now = start,
    tries = 0;
  const clock = () => now,
    r = new FocusRecord(":memory:", [], clock),
    jobs = new Jobs(r, env, undefined, clock);
  t.after(() => r.close());
  const c = new Crew(r, jobs, undefined, clock, planner, async (_, x) => {
    if (x.text === "delayed" && !tries++) throw Error("offline");
    return { act: x.text !== "B", reason: "test" };
  });
  let m = c.save({ ...base, schedule: undefined, trigger: "Identify" });
  arrival(r, now, "A");
  arrival(r, now, "B");
  await c.rehearse(m);
  m = c.save(m, m.id, m.version, "active", true);
  arrival(r, now, "delayed");
  arrival(r, now, "fresh");
  await c.tick();
  await c.tick();
  await c.tick();
  assert.equal(tries, 1);
  assert.equal(jobs.list().length, 1);
  now += 30000;
  await c.tick();
  await c.tick();
  assert.equal(tries, 2);
  assert.equal(jobs.list().length, 2);
  assert.equal(c.store.event(m, now), undefined);
});
test("bursts survive restarts without losing the first event, replaying history or outrunning retirement", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "burst-")),
    path = join(dir, "db");
  let now = start;
  const clock = () => now;
  let r = new FocusRecord(path, [], clock);
  t.after(() => {
    r.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const d = { ...base, schedule: undefined, trigger: "Identify" };
  const engine = () =>
    new Crew(r, new Jobs(r, env, undefined, clock), undefined, clock, planner, async (_, x) => ({
      act: x.text === "A",
      reason: "test",
    }));
  let c = engine();
  let m = c.save(d);
  arrival(r, now, "A");
  arrival(r, now, "B");
  await c.rehearse(m);
  m = c.save(d, m.id, m.version, "active", true);
  r.ingest({
    t: "revision",
    ts: now,
    title: "stale",
    source: "Mail",
    mode: "history",
    item: "backlog",
    account: "abc",
    revision: "one",
    text: "A",
  });
  for (let i = 0; i < 70; i++) arrival(r, now, "item" + i);
  c.close();
  r.close();
  r = new FocusRecord(path, [], clock);
  c = engine();
  assert.equal(r.corpus().evidence(c.store.event(m)!)?.text, "item0");
  for (let i = 0; i < 69; i++) await c.tick();
  assert.equal(r.corpus().evidence(c.store.event(m)!)?.text, "item69");
  c.save(m, m.id, m.version, "retired");
  assert.equal(c.store.event(m), undefined);
});
test("late plans cannot publish after request cancellation, pause or a source revision", async (t) => {
  for (const change of ["cancel", "pause", "revision"]) {
    const clock = () => start,
      r = new FocusRecord(":memory:", [], clock),
      jobs = new Jobs(r, env, undefined, clock);
    t.after(() => r.close());
    const cancel = new AbortController();
    arrival(r, start, "A");
    const c = new Crew(r, jobs, undefined, clock, async (...args) => {
      if (change === "cancel") cancel.abort();
      if (change === "pause") c.save(m, m.id, m.version, "paused");
      if (change === "revision")
        r.ingest({
          t: "revision",
          ts: start,
          title: "New",
          text: "New",
          item: "A",
          source: "Mail",
          account: "abc",
          mode: "live",
          revision: "2",
        });
      return planner(...args);
    });
    const m = c.save(base);
    await c.direct(m, "prepare", undefined, cancel.signal).catch(() => undefined);
    assert.equal(jobs.list().length, 0);
  }
});
test("a week of changing inputs, daily restarts, jitter, duplicate wakes and quiet receipts", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "week-")),
    path = join(root, "db");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (let i = 0; i < 7; i++) {
    let now = start + i * day;
    const clock = () => now,
      r = new FocusRecord(path, [], clock),
      jobs = new Jobs(r, env, undefined, clock),
      crew = new Crew(r, jobs, undefined, clock, planner);
    try {
      if (!i) {
        crew.save(base);
        r.corpus().attention.setting("since", "1");
      }
      arrival(r, now, "revision-" + i);
      now += i * 1000;
      await Promise.all([crew.tick(), crew.tick()]);
      await jobs.tick();
      await crew.tick();
      const list = jobs.list();
      assert.equal(list.length, i + 1);
      assert.ok(list[0]!.steps[0]!.value.includes("revision-" + i));
      assert.equal(list[0]!.state, "done");
      new Delivery(r, clock).heartbeat();
      assert.equal(r.corpus().attention.cards().length, 0);
    } finally {
      crew.close();
      r.close();
    }
  }
});
test("inference requires a hit and near miss, applies only to new inputs and resets after editing", async (t) => {
  let now = start;
  const clock = () => now,
    r = new FocusRecord(":memory:", [], clock),
    jobs = new Jobs(r, env, undefined, clock);
  t.after(() => r.close());
  const c = new Crew(r, jobs, undefined, clock, planner, async (_, d) => ({
    act: d.text.startsWith("A"),
    reason: "fixture",
  }));
  let m = c.save({ ...base, schedule: undefined, trigger: "Relevant" });
  arrival(r, now, "A");
  assert.equal((await c.rehearse(m)).ready, false);
  assert.throws(() => c.save(m, m.id, m.version, "active", true));
  arrival(r, ++now, "B");
  assert.ok((await c.rehearse(m)).ready);
  assert.equal(jobs.list().length, 0);
  m = c.save(m, m.id, m.version, "active", true);
  await c.tick();
  assert.equal(jobs.list().length, 0);
  arrival(r, ++now, "Another");
  await c.tick();
  assert.equal(jobs.list().length, 1);
  m = c.save({ ...m, trigger: "Everything" }, m.id, m.version);
  assert.equal(m.armed, false);
  assert.equal(jobs.list()[0]?.state, "cancelled");
});
test("direct work shares a job, corrections stay local and heartbeat plans wait for review", async (t) => {
  let now = start;
  const clock = () => now,
    r = new FocusRecord(":memory:", [], clock),
    jobs = new Jobs(r, env, undefined, clock);
  t.after(() => r.close());
  const c = new Crew(r, jobs, undefined, clock, planner);
  const m = c.save({ ...base, source: "", schedule: undefined });
  const j = await c.direct(m, "brief");
  assert.equal((await c.direct(m, "brief"))?.id, j?.id);
  const changed = await c.direct(m, "shorter", j);
  assert.deepEqual(changed?.crew?.facts, ["brief"]);
  assert.equal(changed?.id, j!.id);
  assert.equal(jobs.get(j!.id).version, 2);
  assert.throws(() => jobs.approve(j!.id, 1));
  c.wake(m, now + 1, "check later");
  now++;
  await c.tick();
  await c.tick();
  assert.equal(jobs.list().length, 2);
  assert.equal(jobs.list()[0]?.state, "pending");
  c.save(m, m.id, m.version, "retired");
  assert.ok(jobs.list().every((j) => j.state === "cancelled"));
});
