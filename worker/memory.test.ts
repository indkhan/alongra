import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { FocusRecord } from "./record.js";
import { Notebook } from "./notebook.js";
import { lifetime } from "./store.js";

test("owner corrections, stale writers, Forget, restart, Git and restore", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "alongra-notes-"));
  const path = join(dir, "trial.sqlite"),
    memory = join(dir, "memory");
  let record = new FocusRecord(path);
  t.after(() => {
    record.close();
    rmSync(dir, { recursive: true });
  });
  let notebook = new Notebook(record, memory);
  const note = { page: "rules", scope: "Tuesday travel", text: "Prefer railway" };
  const first = notebook.remember(note);
  const second = notebook.remember({ ...note, text: "Prefer cycling", replaces: first });
  assert.deepEqual(record.corpus().latest("owner"), [second]);
  assert.throws(() => notebook.remember({ ...note, replaces: first }));
  const backup = record.snapshot();
  record.forget(second);
  record.close();
  record = new FocusRecord(path);
  notebook = new Notebook(record, memory);
  record.restore(backup);
  assert.throws(() => record.restore(backup + " "));
  assert.throws(() => notebook.remember({ ...note, replaces: second }));
  assert.equal(record.search("cycling").length, 0);
  assert.equal(record.search("railway").length, 0);
  assert.doesNotMatch(readFileSync(join(memory, "rules.md"), "utf8"), /railway|cycling/);
  const history = execFileSync("git", ["log", "-p", "--all"], { cwd: memory, encoding: "utf8" });
  assert.doesNotMatch(history, /railway|cycling/);
});
test("restore rejects foreign archives and never restores expired text", (t) => {
  let now = 42;
  const r = new FocusRecord(":memory:", [], () => now);
  const other = new FocusRecord(":memory:");
  t.after(() => {
    r.close();
    other.close();
  });
  r.ingest({
    t: "focus",
    hwnd: "a",
    pid: 1,
    ts: now,
    title: "Manuscript",
    app: "Editor",
    text: "Perishable",
  });
  const snapshot = r.snapshot();
  assert.throws(() => other.restore(snapshot));
  now += lifetime;
  r.restore(snapshot);
  assert.equal(r.search("Perishable").length, 0);
  assert.equal(r.search("Manuscript").length, 1);
});
