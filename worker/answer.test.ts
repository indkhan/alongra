import test from "node:test";
import assert from "node:assert/strict";
import { FocusRecord } from "./record.js";
import { answer } from "./answer.js";
import { save } from "./accounts.js";

const msg = { source: "Inbox", account: "test", item: "a", title: "Schedule", text: "Rehearsal at noon" };
test("unknown citation IDs cannot become visible answers", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  save(r, msg);
  const a = await answer(r, "Schedule?", {
    model: "test",
    async complete() {
      return { answer: "Invented", sources: [1, 88] };
    },
  });
  assert.doesNotMatch(a.text, /Invented/);
  assert.deepEqual(a.sources, []);
});
test("a model can follow a second clue and cite the exact supporting revision", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  save(r, msg);
  save(r, { ...msg, item: "b", title: "Theatre", text: "Staging reserved in Hall B" });
  const a = await answer(r, "Schedule?", {
    model: "test",
    async complete(input) {
      const evidence = JSON.parse(input).evidence;
      return evidence.length === 1
        ? { answer: "Need details", sources: [], search: "Staging" }
        : { answer: "Hall B", sources: [2] };
    },
  });
  assert.equal(a.sources[0]?.title, "Theatre");
});
test("forget and corrections during generation invalidate pending output", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  save(r, msg);
  for (const change of [
    () => save(r, { ...msg, text: "Rehearsal at five" }),
    () => r.forget(r.search("Schedule")[0].id),
  ]) {
    await assert.rejects(
      answer(r, "Schedule?", {
        model: "test",
        async complete() {
          change();
          return { answer: "noon", sources: [1] };
        },
      }),
      /changed/,
    );
  }
});
test("pinned selection stays attached while active focus changes", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  const e = { t: "focus", pid: 1, hwnd: "a", ts: Date.now(), app: "Notes", title: "Grove", selection: "Oak" };
  r.ingest(e);
  r.ingest({ t: "hotkey", id: "handoff", ts: Date.now() });
  r.ingest({ ...e, title: "Sea", selection: "Foam", ts: Date.now() });
  const a = await answer(r, "What is selected?", {
    model: "test",
    async complete(input) {
      assert.equal(JSON.parse(input).evidence[0].selection, "Oak");
      return { answer: "Oak", sources: [1] };
    },
  });
  assert.equal(a.sources[0]?.title, "Grove");
});
test("an uncited expiring input also limits answer display and journal eligibility", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  save(r, msg);
  const expiresAt = Date.now() + 60000;
  r.ingest({
    t: "revision",
    ts: Date.now(),
    mode: "history",
    source: "Calendar",
    account: "abc",
    item: "event",
    revision: "one",
    text: "Schedule",
    title: "Schedule",
    expiresAt,
  });
  const a = await answer(r, "Schedule", {
    model: "test",
    async complete(input) {
      const docs = JSON.parse(input).evidence;
      return { answer: "noon", sources: [docs.find((d: { source: string }) => d.source === "Inbox").number] };
    },
  });
  assert.equal(a.sources.length, 1);
  assert.equal(a.dependencies, undefined);
  assert.equal(a.expires, expiresAt);
});
