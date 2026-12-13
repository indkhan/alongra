import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";
import { Notebook } from "./notebook.js";
import { dream } from "./dream.js";
import { save } from "./accounts.js";
const sig = new AbortController().signal;
const e = {
  item: "test",
  source: "Notion",
  title: "Inventory",
  account: "local",
  text: "Ari coordinates dry storage.",
};
const fact = { page: "people", source: 1, topic: "Ari", quote: e.text };
test("local review rejects fabrication, never learns from itself, purges stale derived files and survives restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "review-")),
    path = join(dir, "db"),
    folder = join(dir, "memory");
  let r = new FocusRecord(path);
  t.after(() => {
    r.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const b = new Notebook(r, folder);
  b.remember({ page: "rules", scope: "storage", text: "Private" });
  save(r, e);
  assert.equal(
    await dream(r, b, sig, async (input) => {
      assert.doesNotMatch(input, /Private/);
      return { notes: [fact, { ...fact, quote: "invented" }] };
    }),
    1,
  );
  assert.match(readFileSync(join(folder, "people.md"), "utf8"), /Ari/);
  r.close();
  r = new FocusRecord(path);
  assert.equal(r.corpus().dreamBatch().length, 0);
  save(r, { ...e, text: "New lead" });
  assert.equal(r.corpus().latest("learned").length, 0);
  const b2 = new Notebook(r, folder);
  assert.doesNotMatch(readFileSync(join(folder, "people.md"), "utf8"), /Ari/);
  await assert.rejects(
    dream(r, b2, sig, async () => {
      r.forget(r.corpus().latest("Notion")[0]!);
      return { notes: [fact] };
    }),
    /changed/,
  );
  assert.equal(r.corpus().latest("learned").length, 0);
});
test("a late fact in a long call survives review and an interrupted batch remains retryable", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "late-fact-")),
    r = new FocusRecord(":memory:");
  t.after(() => {
    r.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const b = new Notebook(r, dir);
  save(r, { ...e, source: "Call", text: "Discussion. ".repeat(1200) + e.text });
  const controller = new AbortController();
  await assert.rejects(
    dream(r, b, controller.signal, async () => {
      controller.abort();
      return { notes: [] };
    }),
  );
  assert.equal(r.corpus().dreamBatch().length, 1);
  let pages = 0;
  assert.equal(
    await dream(r, b, sig, async (input) => {
      pages++;
      return { notes: input.includes(e.text) ? [fact] : [] };
    }),
    1,
  );
  assert.ok(pages >= 3);
});
test("idle review stays eligible after foreground text has cleared", () => {
  const r = new FocusRecord(":memory:");
  r.ingest({ t: "idle", state: "away", ts: Date.now(), sinceMs: 300000 });
  assert.equal(r.now(), undefined);
  assert.equal(r.idleForReview, true);
  r.clear();
  assert.equal(r.idleForReview, false);
  r.close();
});
test("failed publication is atomic", () => {
  const r = new FocusRecord(":memory:");
  save(r, e);
  const db = r.corpus();
  assert.throws(() =>
    db.publishDream(db.dreamBatch(), () => {
      save(r, { ...e, item: "partial" });
      throw Error();
    }),
  );
  assert.equal(db.dreamBatch().length, 1);
  assert.equal(db.latest().length, 1);
  r.close();
});
