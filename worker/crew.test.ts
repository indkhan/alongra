import test from "node:test";
import assert from "node:assert/strict";
import { definition, type Member, type Ownership } from "./crew-store.js";
import { Jobs, type Executor } from "./jobs.js";
import { FocusRecord } from "./record.js";
import { redact } from "./privacy.js";
test("authorization prose survives but header values stay private", () => {
  assert.equal(redact("Wait for authorization from the owner"), "Wait for authorization from the owner");
  for (const header of [
    "Authorization: Bearer plumtree",
    "authorization=plumtree",
    "Authorization Basic plumtree",
    "authorization plumtree",
  ])
    assert.doesNotMatch(redact(header), /plumtree/);
});
const member: Member = {
  ...definition.parse({ name: "North", instruction: "Organize notes", tools: ["file", "click"] }),
  id: "n",
  version: 1,
  state: "active",
  since: 1,
  armed: false,
};
const owner: Ownership = {
  id: "n",
  version: 1,
  refs: [],
  reason: "routine",
  key: "one",
  automatic: false,
  facts: [],
};
const step = { kind: "file", target: "note.txt", value: "draft", check: "" };
const p = { summary: "Draft", steps: [step] };
function fixture() {
  const r = new FocusRecord(":memory:"),
    db = r.corpus(),
    store = db.crew;
  store.save(member);
  let calls = 0;
  const env: Executor = {
    async run() {
      calls++;
      return { verified: true, evidence: "ok" };
    },
    async release() {},
    async reconcile() {
      return undefined;
    },
    async undo() {},
  };
  const jobs = new Jobs(r, env);
  return { r, store, jobs, count: () => calls, env };
}
test("a single owner claims each occurrence and stale approvals cannot run", async (t) => {
  const { r, store, jobs, count } = fixture();
  t.after(() => r.close());
  const j = jobs.propose("a", "local", p, undefined, undefined, [], owner);
  assert.throws(() => jobs.propose("a", "local", p, undefined, undefined, [], owner));
  jobs.approve(j.id, 1);
  store.save({ ...member, version: 2, state: "retired" });
  assert.throws(() => store.save({ ...member, version: 3 }));
  jobs.enforce();
  await jobs.tick();
  assert.equal(count(), 0);
  assert.equal(jobs.get(j.id).state, "cancelled");
});
test("verify the instruction before every effect including after an in-flight edit", async (t) => {
  const { r, store, jobs, env } = fixture();
  t.after(() => r.close());
  env.run = async () => {
    store.save({ ...member, version: 2 });
    return { verified: true, evidence: "done" };
  };
  const j = jobs.propose("a", "local", { ...p, steps: [step, step] }, undefined, undefined, [], owner);
  jobs.approve(j.id, 1);
  await jobs.tick();
  assert.equal(jobs.get(j.id).receipts.length, 1);
  assert.equal(jobs.get(j.id).state, "failed");
});
test("repeat submissions cannot bypass an existing business identity by changing the selector", async (t) => {
  const { r, jobs, count } = fixture();
  t.after(() => r.close());
  for (const key of ["one", "two"]) {
    const j = jobs.propose(
      "a",
      "local",
      { ...p, steps: [{ ...step, kind: "click", value: key }] },
      undefined,
      undefined,
      [],
      { ...owner, key },
    );
    assert.throws(() => jobs.approve(j.id, 1));
    jobs.approve(j.id, 1, 0, "venue / exhibit 17");
    await jobs.tick();
  }
  assert.equal(count(), 1);
});
