import test from "node:test";
import assert from "node:assert/strict";
import { Delivery } from "./delivery.js";
import { FocusRecord } from "./record.js";
import type { Card } from "./attention-store.js";
test("owner site watches recheck at 30 minutes, never double deliver, ignore late replies after stop", async (t) => {
  const { r, s, delivery, advance } = fixture();
  t.after(() => r.close());
  const signal = new AbortController().signal;
  assert.throws(() => delivery.watch("private", 0, "file:///C:/test", "text"));
  delivery.watch("check", 100, "https://example.org", "Ready");
  await delivery.checkSites(async () => false, signal);
  let calls = 0;
  const check = async () => {
    calls++;
    return true;
  };
  await delivery.checkSites(check, signal);
  assert.equal(calls, 0);
  advance(1800000);
  await Promise.all([delivery.checkSites(check, signal), delivery.checkSites(check, signal)]);
  assert.equal(calls, 1);
  const cancel = delivery.watch("cancel", 100, "https://example.org", "Done");
  await delivery.checkSites(async () => {
    delivery.close(cancel);
    return true;
  }, signal);
  assert.equal(s.cards().filter((c) => c.type === "result").length, 1);
});
function fixture() {
  let now = 100;
  const r = new FocusRecord(":memory:", [], () => now);
  const delivery = new Delivery(r, () => now),
    s = delivery.s;
  const arrival = (i: number) =>
    r.ingest({
      t: "revision",
      ts: now,
      title: "Example",
      source: "Mail",
      account: "abc",
      mode: "live",
      item: "item" + i,
      revision: "one",
      text: "body",
      url: "https://site.test/" + i,
    });
  arrival(1);
  const source = r.corpus().latest()[0]!;
  arrival(2);
  const focus = (i: number) =>
    r.ingest({
      t: "focus",
      pid: 1,
      hwnd: "1",
      ts: now,
      title: "source",
      app: "browser",
      url: "https://site.test/" + i,
      text: "text",
    });
  const c: Card = {
    id: "card",
    title: "Do it",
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
    created: now,
    updated: now,
  };
  s.save(c);
  return {
    r,
    s,
    delivery,
    c,
    focus,
    advance: (ms: number) => (now += ms),
    activity: (key: string) =>
      r.ingest({ t: "activity", ts: now, typingBurst: false, inCall: false, fullscreen: false, [key]: true }),
  };
}
test("hold offers in all focus modes, remind once on a distinct return, then retire", (t) => {
  const { r, s, delivery, c, focus, advance, activity } = fixture();
  t.after(() => r.close());
  focus(1);
  assert.equal(delivery.pick()?.placement, "source");
  for (const key of ["typingBurst", "quiet", "presenting", "fullscreen", "inCall"]) {
    activity(key);
    assert.equal(delivery.pick(), undefined);
  }
  activity("clear");
  advance(30000);
  assert.equal(delivery.pick()?.id, c.id);
  delivery.visible(c.id);
  advance(16000);
  assert.equal(delivery.pick(), undefined);
  assert.equal(delivery.pick(), undefined);
  focus(2);
  assert.equal(delivery.pick(), undefined);
  focus(1);
  assert.equal(delivery.pick()?.id, c.id);
  delivery.visible(c.id);
  advance(16000);
  delivery.pick();
  assert.equal(s.get(c.id)?.state, "expired");
});
test("a hidden panel or suspended suggestions cannot count as a rejection", (t) => {
  const { r, s, delivery, c, focus, advance } = fixture();
  t.after(() => r.close());
  focus(1);
  delivery.visible(c.id);
  advance(2000);
  delivery.hidden(c.id);
  advance(60000);
  assert.equal(delivery.pick(false), undefined);
  assert.equal(delivery.pick()?.id, c.id);
  assert.equal(s.policy(c.kind, 70000).count, 0);
});
test("elsewhere requires owner mode, proven kind and sure match; Never survives more evidence", (t) => {
  const { r, s, delivery, c, focus } = fixture();
  t.after(() => r.close());
  focus(2);
  assert.equal(delivery.pick(), undefined);
  s.mode(c.kind, "tap_ok");
  for (let i = 0; i < 4; i++) {
    assert.equal(delivery.pick(), undefined);
    s.respond({ ...c, id: "accept" + i }, "accepted", 100);
  }
  assert.equal(delivery.pick()?.placement, "tap");
  s.save({ ...c, sure: false });
  assert.equal(delivery.pick(), undefined);
  s.respond(c, "never", 101);
  s.save({ ...c, state: "open", id: "next" });
  focus(1);
  assert.equal(delivery.pick(), undefined);
});
test("overdue commitments survive catch-up, produce a single receipt and stop on completion", (t) => {
  const { r, s, delivery, c, focus, advance } = fixture();
  t.after(() => r.close());
  s.save({ ...c, type: "mine", due: 200, history: true });
  delivery.heartbeat();
  assert.equal(s.cards().length, 1);
  advance(5000);
  delivery.heartbeat();
  delivery.heartbeat();
  assert.equal(s.cards().length, 2);
  assert.equal(delivery.pick(), undefined);
  focus(2);
  assert.equal(delivery.pick()?.type, "result");
  delivery.close(c.id);
  assert.equal(delivery.pick(), undefined);
});
