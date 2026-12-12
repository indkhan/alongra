import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";

const focus = {t:"focus", ts:1, hwnd:"a", pid:1, app:"Editor", title:"First draft"};
const handoff = {t:"hotkey", id:"handoff", ts:4};

test("handoff survives a window switch and an out-of-order replay", t => {
  const record = new FocusRecord(":memory:", [], () => 10);
  t.after(() => record.close());
  record.ingest(focus);
  const pinned = record.ingest(handoff);
  record.ingest({...focus, ts:5, hwnd:"b", title:"Second draft"});
  record.ingest(focus);
  assert.equal(pinned?.focus.title, "First draft");
  assert.equal(record.current()?.focus.title, "Second draft");
  assert.equal(record.search("draft").length, 2);
  assert.equal(record.ingest(handoff), undefined);
});

test("exclusions clear the prior target and never reach search", t => {
  const record = new FocusRecord(":memory:", ["private.example"], () => 10);
  t.after(() => record.close());
  const excluded = [{app:"Bitwarden"}, {title:"Private window"}, {url:"https://private.example"}];
  for (const [i, extra] of excluded.entries()) {
    const ts = i * 3 + 1;
    record.ingest({...focus, ts});
    assert.ok(record.current());
    record.ingest({...focus, ...extra, ts:ts + 1});
    assert.equal(record.ingest({...handoff, ts:ts + 2}), undefined);
  }
  assert.equal(record.search("draft").length, 3);
  assert.equal(record.search("private").length, 0);
});

test("sensitive values stay out of the stored projection", t => {
  const record = new FocusRecord(":memory:", [], () => 10);
  t.after(() => record.close());
  record.ingest({...focus, title:"Draft token=secret OTP: 123456", url:"https://a.example/x?key=secret"});
  assert.equal(record.current()?.focus.url, "https://a.example");
  assert.equal(record.search("secret").length, 0);
  assert.equal(record.search("123456").length, 0);
  assert.equal(record.search("draft").length, 1);
});

test("restart preserves searchable history, never restores stale focus, and prunes expired data", t => {
  const dir = mkdtempSync(join(tmpdir(), "alongra-"));
  const path = join(dir, "test.sqlite");
  let now = 5;
  const open = () => new FocusRecord(path, [], () => now);
  let record = open();
  t.after(() => { record.close(); rmSync(dir, {recursive:true}); });
  record.ingest(focus);
  record.close();
  record = open();
  assert.equal(record.current(), undefined);
  assert.equal(record.search("draft").length, 1);
  record.ingest(focus);
  assert.equal(record.search("draft").length, 1);
  now += 14 * 86400000;
  record.ingest(focus);
  assert.equal(record.search("draft").length, 0);
  assert.equal(record.current(), undefined);
});
