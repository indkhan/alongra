import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";
import { learnProcedure, projectCrew } from "./procedures.js";
import { lifetime } from "./store.js";
const sig = new AbortController().signal;
test("procedures need repeated evidence or a verified owner example, never contain raw trace bodies and expire on Forget", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "skills-"));
  let now = Date.now() - 1000000;
  const r = new FocusRecord(":memory:", [], () => now);
  t.after(() => {
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  const focus = () => {
    r.ingest({
      t: "focus",
      ts: now,
      app: "work.exe",
      title: String(now),
      hwnd: "1",
      pid: 1,
      text: "unrelated private phrase",
    });
  };
  const result = {
    examples: [1, 2],
    description: "Prepare comparison",
    steps: ["Check input", "Verify"],
    pitfalls: "Check units",
  };
  focus();
  now += 5000;
  focus();
  assert.equal(await learnProcedure(r, sig, undefined, async () => result), undefined);
  now += 400000;
  focus();
  now += 5000;
  focus();
  const skill = await learnProcedure(r, sig, undefined, async () => result);
  assert.ok(skill?.workspaceOnly);
  projectCrew(r, root);
  const path = join(root, "procedures", skill.id, "SKILL.md");
  assert.doesNotMatch(readFileSync(path, "utf8"), /private phrase/);
  now += lifetime + 1;
  projectCrew(r, root);
  assert.ok(!existsSync(path));
  const db = r.corpus();
  const job = {
    id: "one",
    version: 1,
    state: "done",
    request: "Prepare",
    receipts: [{ verified: true }],
    steps: [{ kind: "file" }],
  };
  db.saveJob(job);
  const p = await learnProcedure(r, sig, job.id, async () => ({ ...result, examples: [1] }));
  assert.ok(p);
  assert.equal(p.workspaceOnly, false);
  projectCrew(r, root);
  db.saveJob({ ...job, version: 2, state: "undone" } as typeof job);
  assert.equal(db.crew.procedures().length, 0);
});
