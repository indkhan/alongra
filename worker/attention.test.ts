import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Delivery } from "./delivery.js";
import { Attention, type Judge, type Finding } from "./attention.js";
import { FocusRecord } from "./record.js";
import { deadline } from "./attention.js";
test("resolve relative deadlines against the local source date across year and timezone boundaries", () => {
  const origin = new Date(2026, 11, 31, 23, 55).getTime();
  assert.equal(deadline("before noon tomorrow", origin, "2026-12-30"), new Date(2027, 0, 1, 12).getTime());
  assert.equal(deadline("by 2027-01-19 at 10:00 UTC", origin, ""), Date.parse("2027-01-19T10:00:00Z"));
  assert.equal(deadline("send it when possible", origin, "2028-03-04"), undefined);
  assert.equal(deadline("Monday or Tuesday", origin, "2028-03-04"), undefined);
});
const sig = new AbortController().signal;
test("fresh screen offers graduate after a week, independently for each kind", async (t) => {
  let now = 100;
  const judge: Judge = {
    model: "mock",
    quick: async () => ({ reason: "", consider: true, sure: true }),
    deep: async () => ({ findings: [f] }),
  };
  const dir = mkdtempSync(join(tmpdir(), "screen-week-"));
  const path = join(dir, "db");
  let r = new FocusRecord(path, [], () => now);
  t.after(() => {
    r.close();
    rmSync(dir, { recursive: true, force: true });
  });
  let a = new Attention(r, judge, () => now);
  for (const time of [100, 7 * 86400000 + 100, 8 * 86400000]) {
    r.close();
    r = new FocusRecord(path, [], () => now);
    a = new Attention(r, judge, () => now);
    now = time;
    r.ingest({ t: "focus", ts: now, app: "editor.exe", hwnd: "1", pid: 1, title: "notes", text: "leaflet" });
    assert.equal(await a.process(sig), time === 100 ? "shadow" : "offer");
    const delivery = new Delivery(r, () => now);
    assert.equal(delivery.pick()?.placement, time === 100 ? undefined : "source");
    if (time > 100) {
      r.ingest({ t: "activity", ts: now, typingBurst: true, fullscreen: false, inCall: false });
      assert.equal(delivery.pick(), undefined);
    }
  }
  assert.ok(a.store.cards().some((c) => !c.shadow));
  assert.equal(a.store.policy("different", now, true).shadow, true);
});
test("a promise in the last minute of a long meeting is still considered", async (t) => {
  const { r, a, s, judge } = fixture();
  t.after(() => r.close());
  r.ingest({
    ...revision,
    source: "Wispr",
    text: "We discussed materials.\n".repeat(1500) + "Owner: I will prepare the leaflet",
  });
  let pages = 0;
  judge.deep = async (input) => {
    pages++;
    return {
      findings: input.incoming.lines.some((l) => l.includes("leaflet")) ? [{ ...f, type: "mine" }] : [],
    };
  };
  await a.process(sig);
  assert.ok(pages >= 3);
  assert.equal(s.cards()[0]?.type, "mine");
});
const f: Finding = {
  type: "offer",
  kind: "translation",
  title: "Translate leaflet",
  quote: "leaflet",
  previous: 0,
  due: "",
  draft: "",
};
const revision = {
  t: "revision",
  ts: 10,
  source: "Mail",
  account: "inbox",
  item: "letter",
  revision: "one",
  thread: "abc",
  mode: "live",
  title: "From Robin",
  text: "A leaflet",
};
function fixture() {
  const r = new FocusRecord(":memory:", [], () => 100);
  const judge: Judge = {
    model: "fixture",
    quick: async () => ({ consider: true, sure: true, reason: "new" }),
    deep: async () => ({ findings: [f] }),
  };
  const a = new Attention(r, judge, () => 100);
  return { r, judge, a, s: a.store };
}
test("history reconstructs obligations without new offers, unsourced changes and repeated connections fail closed", async (t) => {
  const { r, a, s, judge } = fixture();
  t.after(() => r.close());
  r.ingest({ ...revision, mode: "history" });
  s.history(1);
  judge.deep = async () => ({
    findings: [f, { ...f, type: "mine" }, { ...f, type: "theirs", quote: "imaginary" }],
  });
  await a.process(sig);
  assert.deepEqual(
    s.cards().map((c) => c.type),
    ["mine"],
  );
  r.ingest({ ...revision, item: "reply", ts: 20, text: "Owner: thanks for the leaflet" });
  judge.deep = async () => ({ findings: [{ ...f, type: "close", previous: 1 }, f, { ...f, kind: "extra" }] });
  await a.process(sig);
  assert.equal(s.cards().length, 2);
  assert.equal(s.cards()[1]!.state, "closed");
  s.respond(s.cards()[0]!, "dismissed", 100);
  r.ingest({ ...revision, item: "again", ts: 30 });
  judge.deep = async () => ({ findings: [f] });
  await a.process(sig);
  assert.equal(s.cards().length, 2);
  assert.equal(s.cards()[0]!.state, "dismissed");
});
test("meeting skips Quick, screen stays in shadow and a related sure source does not double offer", async (t) => {
  const { r, a, s, judge } = fixture();
  t.after(() => r.close());
  const url = "https://example.org/items/9";
  r.ingest({ ...revision, source: "Wispr", url });
  let quick = 0;
  judge.quick = async () => {
    quick++;
    return { consider: true, sure: true, reason: "" };
  };
  await a.process(sig);
  assert.equal(quick, 0);
  r.ingest({ t: "focus", ts: 20, hwnd: "1", pid: 1, title: "page", app: "chrome.exe", text: "leaflet", url });
  judge.deep = async () => ({ findings: [{ ...f, previous: 1 }] });
  await a.process(sig);
  assert.equal(quick, 1);
  assert.equal(s.cards().length, 1);
  r.ingest({ t: "focus", ts: 30, hwnd: "1", pid: 1, title: "other", app: "editor.exe", text: "leaflet" });
  judge.deep = async () => ({ findings: [f] });
  await a.process(sig);
  assert.ok(s.cards()[0]?.shadow);
});
test("late result after Forget, revision or abort cannot recreate an offer", async (t) => {
  for (const change of ["forget", "revise", "abort"]) {
    const { r, a, s, judge } = fixture();
    t.after(() => r.close());
    r.ingest(revision);
    const ctrl = new AbortController();
    judge.deep = async () => {
      if (change === "forget") r.forget(r.corpus().latest()[0]!);
      else if (change === "revise") r.ingest({ ...revision, revision: "two", ts: 30 });
      else ctrl.abort();
      return { findings: [f] };
    };
    await Promise.all([a.process(ctrl.signal), a.process(ctrl.signal)]);
    assert.equal(s.cards().length, 0);
  }
});
