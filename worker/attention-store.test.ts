import test from "node:test";
import assert from "node:assert/strict";
import { score, type Card } from "./attention-store.js";
import { FocusRecord } from "./record.js";
const day = 86400000;
test("triage separates reconnects, suppresses replays and purges derived state with any forgotten dependency", (t) => {
  const r = new FocusRecord(":memory:", [], () => 123);
  t.after(() => r.close());
  const s = r.corpus().attention;
  const e = {
    t: "revision",
    ts: 100,
    item: "item",
    revision: "one",
    source: "chat",
    account: "acct",
    title: "title",
    text: "body",
    mode: "history",
  };
  r.ingest(e);
  r.ingest({ ...e, mode: "live" });
  assert.equal(s.next(123), undefined);
  r.ingest({ ...e, item: "two", mode: "reconnect" });
  assert.equal(s.next(123), undefined);
  r.ingest({ ...e, item: "three", mode: "live" });
  const ref = s.next(123)!.id;
  s.finish(ref, "offer", 145);
  assert.equal(s.next(150), undefined);
  s.history(1);
  const other = s.next(150)!.id;
  const c: Card = {
    id: "id",
    type: "offer",
    source: ref,
    refs: [ref, other],
    scope: "a",
    created: 123,
    updated: 123,
    model: "test",
    kind: "novel",
    title: "new",
    shadow: false,
    sure: true,
    history: false,
    state: "open",
  };
  s.save(c);
  s.policy(c.kind, 123);
  s.mode(c.kind, "tap_ok");
  s.respond(c, "ignored", 151);
  assert.equal(c.state, "open");
  s.respond(c, "ignored", 152);
  assert.equal(s.get(c.id)?.state, "expired");
  assert.equal(s.policy(c.kind, 153).mode, "source_only");
  r.forget(other);
  assert.deepEqual(s.cards(), []);
  assert.equal(s.policy(c.kind, 154).count, 0);
});
test("feedback decays with 30-day half life, ignores have quarter weight and screen probation is per kind", (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  const s = r.corpus().attention;
  assert.equal(
    score(
      [
        { ts: 0, outcome: "accepted" },
        { ts: 30 * day, outcome: "ignored" },
      ],
      30 * day,
    ).value,
    1.5 / 2.75,
  );
  assert.ok(s.policy("alpha", 0, true).shadow);
  assert.ok(!s.policy("alpha", 7 * day, true).shadow);
  assert.ok(s.policy("beta", 7 * day, true).shadow);
});
