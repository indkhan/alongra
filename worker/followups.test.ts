import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Followups } from "./followups.js";
import { Board } from "./board.js";
import { Delivery } from "./delivery.js";
import { FocusRecord } from "./record.js";
import type { Card } from "./attention-store.js";
test("offer preview cannot race Forget, duplicate acceptance or a newer revision", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "follow-"));
  const r = new FocusRecord(":memory:"),
    board = new Board(r, () => {}, root),
    f = new Followups(r, board, () => {}, root);
  t.after(async () => {
    await f.close();
    await board.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  const e = {
    t: "revision",
    ts: 1,
    source: "Mail",
    account: "abc",
    mode: "live",
    item: "a",
    revision: "one",
    text: "body",
    title: "subject",
  };
  r.ingest(e);
  const source = r.corpus().latest()[0]!;
  const c: Card = {
    id: "card",
    title: "Draft",
    state: "open",
    type: "offer",
    source,
    scope: "scope",
    kind: "work",
    model: "m",
    refs: [source],
    sure: true,
    history: false,
    shadow: false,
    created: 1,
    updated: 1,
    draft: "This is the reviewed text",
  };
  const s = r.corpus().attention;
  s.save(c);
  const keep = { op: "keep", updated: 1, id: "card" };
  await f.handle({ ...keep, updated: 0 });
  assert.equal(r.corpus().jobs().length, 0);
  await Promise.all([f.handle(keep), f.handle(keep)]);
  const [j] = r.corpus().jobs();
  assert.equal(r.corpus().jobs().length, 1);
  assert.equal(j.state, "done");
  const path = j.receipts[0].ref;
  assert.equal(readFileSync(path, "utf8"), c.draft);
  const delivery = new Delivery(r);
  s.setting("since", "1");
  delivery.heartbeat();
  delivery.heartbeat();
  assert.equal(s.cards().filter((x) => x.type === "result").length, 1);
  await f.handle({ op: "viewed", id: j.id, version: j.version });
  delivery.heartbeat();
  assert.equal(s.cards().filter((x) => x.type === "result" && x.state === "open").length, 0);
  s.save({ ...c, id: "other" });
  r.ingest({ ...e, ts: 2, revision: "two", text: "updated" });
  await f.handle({ ...keep, id: "other" });
  assert.equal(r.corpus().jobs().length, 1);
  r.forget(source);
  board.publish();
  assert.ok(!existsSync(path));
  assert.equal(s.cards().length, 0);
});
test("no connection or sensing starts at first launch; a manual reminder works independently", async (t) => {
  const r = new FocusRecord(":memory:"),
    board = new Board(r, () => {});
  let view: any;
  const f = new Followups(r, board, (m) => {
    if ("followups" in m) view = m.followups;
  });
  t.after(async () => {
    await f.close();
    await board.close();
    r.close();
  });
  f.start();
  assert.equal(view.enabled, false);
  assert.ok(view.sources.every((x: any) => !x.on));
  await f.handle({ op: "watch", title: "verify rain gauge", due: Date.now() + 10000 });
  assert.equal(view.cards.length, 1);
  await f.handle({ op: "close", id: view.cards[0].id, updated: view.cards[0].updated });
  assert.equal(view.cards.length, 0);
});
