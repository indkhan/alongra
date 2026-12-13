import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Jobs } from "./jobs.js";
import { artifact, Effects } from "./effects.js";
import { FocusRecord } from "./record.js";
test("scheduled files survive restart, verify exact contents and undo only unchanged files", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "alongra-effect-"));
  const path = join(root, "db.sqlite");
  let r = new FocusRecord(path);
  const env = new Effects(root, r.policy);
  t.after(async () => {
    await env.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  let time = 100;
  let jobs = new Jobs(
    r,
    env,
    () => {},
    () => time,
  );
  const plan = {
    summary: "Create a checklist",
    steps: [{ kind: "file", target: "checklist.md", value: "Review\nSign", check: "Sign" }],
  };
  const j = jobs.propose("Checklist", "fixture", plan);
  jobs.approve(j.id, j.version, 200);
  await jobs.tick();
  assert.equal(jobs.get(j.id).state, "scheduled");
  r.close();
  time = 201;
  r = new FocusRecord(path);
  jobs = new Jobs(
    r,
    env,
    () => {},
    () => time,
  );
  await jobs.recover();
  await jobs.tick();
  const path1 = jobs.get(j.id).receipts[0]!.ref!;
  assert.equal(readFileSync(path1, "utf8"), "Review\nSign");
  await jobs.undo(j.id);
  assert.equal(existsSync(path1), false);
  const b = jobs.propose("Repeat", "fixture", plan);
  jobs.approve(b.id, b.version);
  await jobs.tick();
  const path2 = jobs.get(b.id).receipts[0]!.ref!;
  writeFileSync(path2, "owner edit");
  await jobs.undo(b.id);
  assert.equal(readFileSync(path2, "utf8"), "owner edit");
  for (const bad of ["../out", "D:\\out", "nul.txt", "file:stream", "..", "x."])
    assert.throws(() => artifact(root, j.id, bad));
  await assert.rejects(env.run(j, j.steps[0]!, new AbortController().signal));
});
