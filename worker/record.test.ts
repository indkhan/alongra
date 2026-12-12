import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";
import { DatabaseSync } from "node:sqlite";

const focus = { t: "focus", ts: 1, hwnd: "a", pid: 1, app: "Editor", title: "First draft" };
const handoff = { t: "hotkey", id: "handoff", ts: 4 };

test("upgrade preserves legacy searchable metadata once without restoring focus", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "alongra-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "legacy.sqlite");
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE events(id TEXT PRIMARY KEY, ts INTEGER, focus TEXT)");
  db.prepare("INSERT INTO events VALUES(?,?,?)").run("legacy", 1, JSON.stringify(focus));
  db.close();
  for (let i = 0; i < 2; i++) {
    const r = new FocusRecord(path);
    try {
      assert.equal(r.search("draft").length, 1);
      assert.equal(r.search("draft")[0].id, "legacy");
      assert.equal(r.current(), undefined);
    } finally {
      r.close();
    }
  }
});

test("handoff survives a window switch and an out-of-order replay", (t) => {
  const record = new FocusRecord(":memory:", [], () => 10);
  t.after(() => record.close());
  record.ingest(focus);
  const pinned = record.ingest(handoff);
  record.ingest({ ...focus, ts: 5, hwnd: "b", title: "Second draft" });
  record.ingest(focus);
  assert.equal(pinned?.focus.title, "First draft");
  assert.equal(record.current()?.focus.title, "Second draft");
  assert.equal(record.search("draft").length, 2);
  assert.equal(record.ingest(handoff), undefined);
});

test("exclusions clear the prior target and never reach search", (t) => {
  const record = new FocusRecord(":memory:", ["private.example"], () => 10);
  t.after(() => record.close());
  const excluded = [{ app: "Bitwarden" }, { title: "Private window" }, { url: "https://private.example" }];
  for (const [i, extra] of excluded.entries()) {
    const ts = i * 3 + 1;
    record.ingest({ ...focus, ts });
    assert.ok(record.current());
    record.ingest({ ...focus, ...extra, ts: ts + 1 });
    assert.equal(record.ingest({ ...handoff, ts: ts + 2 }), undefined);
  }
  assert.equal(record.search("draft").length, 3);
  assert.equal(record.search("private").length, 0);
});

test("sensitive values stay out of the stored projection", (t) => {
  const record = new FocusRecord(":memory:", [], () => 10);
  t.after(() => record.close());
  record.ingest({ ...focus, title: "Draft token=secret OTP: 123456", url: "https://a.example/x?key=secret" });
  assert.equal(record.current()?.focus.url, "https://a.example");
  assert.equal(record.search("secret").length, 0);
  assert.equal(record.search("123456").length, 0);
  assert.equal(record.search("draft").length, 1);
});

test("restart preserves metadata and pinned identity, expires screen text and never restores live focus", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "alongra-"));
  const path = join(dir, "test.sqlite");
  let now = 5;
  const open = () => new FocusRecord(path, [], () => now);
  let record = open();
  t.after(() => {
    record.close();
    rmSync(dir, { recursive: true });
  });
  const screen = { ...focus, text: "Temporary excerpt", selection: "Cherry" };
  record.ingest(screen);
  const pin = record.ingest(handoff);
  record.close();
  record = open();
  assert.equal(record.pinned()?.id, pin?.id);
  assert.equal(record.pinned()?.selection, "Cherry");
  assert.equal(record.current(), undefined);
  assert.equal(record.search("draft").length, 1);
  record.ingest(screen);
  assert.equal(record.search("Temporary").length, 1);
  assert.equal(record.search("draft").length, 1);
  now += 14 * 86400000;
  record.ingest(screen);
  assert.equal(record.search("draft").length, 1);
  assert.equal(record.search("Temporary").length, 0);
  assert.equal(record.search("Cherry").length, 0);
  assert.equal(record.pinned()?.text, undefined);
  assert.equal(record.current(), undefined);
});
