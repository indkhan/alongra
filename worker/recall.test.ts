import test from "node:test";
import assert from "node:assert/strict";
import { FocusRecord } from "./record.js";
import { recall, type Embedder } from "./recall.js";
export const rev = {
  t: "revision",
  ts: 1,
  source: "mail",
  account: "abc",
  item: "a",
  revision: "1",
  title: "Reise",
  text: "Die Fähre fährt um fünf.",
  mode: "history",
};
test("hybrid ranking finds a cross-language match and never embeds restricted items", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  r.ingest(rev);
  r.ingest({ ...rev, item: "b", title: "Other", text: "Notes" });
  r.ingest({ ...rev, item: "c", title: "Restricted", text: "SecretCanary", localOnly: true });
  const embedder: Embedder = {
    model: "test",
    async embed(input) {
      assert.ok(input.every((x) => !x.includes("Restricted")));
      return input.map((x) => (/ferry|Fähre/.test(x) ? [0, 1] : [1, 0]));
    },
  };
  const result = await recall(r, "ferry", embedder);
  assert.equal(result.semantic, true);
  assert.equal(result.hits[0]?.title, "Reise");
  assert.equal((await recall(r, "Restricted", embedder)).hits[0]?.title, "Restricted");
  assert.equal(r.corpus().vectors("test").size, 2);
  r.forget(result.hits[0]!.id);
  assert.equal(r.corpus().vectors("test").size, 1);
});
test("expiry evicts embeddings and late writes cannot repopulate the index", async (t) => {
  let now = 2;
  const r = new FocusRecord(":memory:", [], () => now);
  t.after(() => r.close());
  r.ingest({ ...rev, expiresAt: 3 });
  const out = await recall(r, "Reise", {
    model: "test",
    async embed(inputs) {
      now = 3;
      return inputs.map(() => [1, 0]);
    },
  });
  assert.equal(out.hits.length, 0);
  assert.equal(r.corpus().vectors("test").size, 0);
});
test("a stale matching revision cannot overrule the latest correction", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  r.ingest(rev);
  r.ingest({ ...rev, revision: "2", ts: 2, text: "Die Fähre fährt um sechs." });
  const out = await recall(r, "Reise fünf", {
    model: "offline",
    async embed() {
      throw Error();
    },
  });
  assert.equal(out.semantic, false);
  assert.deepEqual(
    out.hits.map((d) => d.revision),
    ["2"],
  );
});
test("tighter settings invalidate stored vectors and hide old sources on reopen and restore", async (t) => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { settings } = await import("./privacy.js");
  const root = mkdtempSync(join(tmpdir(), "alongra-policy-")),
    path = join(root, "test.db");
  let r = new FocusRecord(path);
  t.after(() => {
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  r.ingest(rev);
  const id = r.corpus().latest()[0]!;
  r.corpus().index(id, "test", Float32Array.of(1));
  const snapshot = r.snapshot();
  r.close();
  r = new FocusRecord(path, settings.parse({ local: { apps: ["mail"] } }));
  assert.equal(r.corpus().vectors("test").size, 0);
  assert.equal(r.corpus().evidence(id)?.localOnly, true);
  r.close();
  r = new FocusRecord(path, ["mail"]);
  r.restore(snapshot);
  assert.deepEqual(r.search("Reise"), []);
  assert.deepEqual(r.corpus().latest(), []);
  assert.equal(r.corpus().evidence(id), undefined);
  assert.ok(!r.snapshot().includes("Reise"));
});
