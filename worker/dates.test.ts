import test from "node:test";
import assert from "node:assert/strict";
import { FocusRecord } from "./record.js";
import { save, eventInterval } from "./accounts.js";
import { agenda, clashes } from "./dates.js";
import { answer } from "./answer.js";
test("conflicting independent dates stay cited and an obsolete meeting no longer blocks time", async () => {
  const r = new FocusRecord(":memory:"),
    db = r.corpus(),
    start = +new Date(2032, 3, 14, 9);
  const e = {
    source: "Calendar",
    account: "me",
    item: "venue",
    title: "Gondola",
    text: "Gondola booking",
    when: { start, end: start + 60000 },
  };
  save(r, e);
  const msg = {
    source: "Call",
    account: "local",
    item: "voice",
    title: "Planning",
    text: "Gondola booking is on April 15.",
  };
  save(r, msg);
  const source = db.latest("Call")[0]!;
  db.attention.save({
    id: "point",
    type: "date",
    title: "Gondola",
    kind: "booking",
    scope: "boat",
    source,
    refs: [source],
    quote: msg.text,
    created: 1,
    updated: 1,
    state: "open",
    due: start + 86400000,
    sure: true,
    shadow: false,
    history: false,
    model: "test",
  });
  assert.equal(agenda(db, start).filter((x) => x.includes("Conflicting")).length, 2);
  const a = await answer(r, "When is the Gondola booking?", {
    model: "fixture",
    async complete() {
      return { answer: "", sources: [] };
    },
  });
  assert.equal(a.sources.length, 2);
  assert.match(a.text, /Conflicting/);
  save(r, { ...msg, text: "Cancelled" });
  assert.equal(agenda(db, start).length, 1);
  r.close();
});
test("Calendar intervals respect local midnight, declines and ISO offsets", () => {
  const e = { start: { date: "2031-03-30" }, end: { date: "2031-03-31" } };
  assert.equal(eventInterval(e)?.end, +new Date(2031, 2, 31));
  assert.equal(eventInterval({ ...e, attendees: [{ self: true, response_status: "declined" }] }), undefined);
  assert.equal(
    eventInterval({ start: { dateTime: "2031-03-30T12:00:00Z" }, end: "2031-03-30T14:00:00+01:00" })?.start,
    Date.UTC(2031, 2, 30, 12),
  );
});
test("date checks include only current commitments, cite on first answer and respect adjacent meetings", async () => {
  const r = new FocusRecord(":memory:"),
    db = r.corpus();
  const start = +new Date(2031, 4, 12, 10),
    end = start + 3600000;
  const event = {
    source: "Calendar",
    account: "self",
    item: "a",
    title: "Regatta",
    text: "club",
    when: { start, end },
    revision: "1",
  };
  save(r, { ...event, when: undefined });
  save(r, event);
  assert.equal(db.latest().length, 1);
  const offline = await answer(r, "May 12 2031 at 10:30am", {
    model: "offline",
    async complete() {
      throw Error("unavailable");
    },
  });
  assert.match(offline.text, /Regatta/);
  const now = new Date(2031, 4, 11);
  assert.equal(agenda(db, +now).length, 1);
  assert.equal(clashes(db, "tomorrow at 11am", now).length, 0);
  assert.equal(clashes(db, "tomorrow at 10:30am", now).length, 1);
  const result = await answer(r, "May 12 2031 at 10:30am", {
    model: "fixture",
    async complete() {
      return { answer: "", sources: [] };
    },
  });
  assert.match(result.text, /Regatta/);
  assert.equal(result.sources.length, 1);
  save(r, { ...event, revision: "2", when: { start: end, end: end + 60000 } });
  assert.equal(clashes(db, "tomorrow at 10:30am", now).length, 0);
  save(r, { ...event, revision: "3", when: undefined });
  assert.deepEqual(agenda(db, +now), []);
  r.close();
});
