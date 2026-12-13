import test from "node:test";
import assert from "node:assert/strict";
import { schedule, advance, preview } from "./schedule.js";
const s = schedule.parse({
  zone: "Europe/Berlin",
  time: "02:30",
  days: [1, 2, 3, 4, 5, 6, 7],
  missed: "latest",
  windowMinutes: 60,
});
test("local occurrences survive DST gaps, folds and repeated wakes", () => {
  const spring = preview(s, Date.parse("2026-03-29T00:00Z"));
  assert.equal(spring.at, Date.parse("2026-03-29T01:30Z"));
  const fall = preview(s, Date.parse("2026-10-25T00:00Z"));
  assert.equal(fall.at, Date.parse("2026-10-25T00:30Z"));
  const first = advance(s, fall, fall.at);
  assert.equal(advance(s, first.next, fall.at + 3600000).due, undefined);
  assert.equal(first.next.date, "2026-10-26");
});
test("catch up only the latest useful run and enumerate missed weekdays", () => {
  const weekdays = { ...s, days: [1, 2, 3, 4, 5] };
  const start = preview(weekdays, Date.parse("2026-12-04T00:00Z"));
  const wake = Date.parse("2026-12-08T02:00Z");
  const x = advance(weekdays, start, wake);
  assert.deepEqual(
    x.skipped.map((d) => d.date),
    ["2026-12-04", "2026-12-07"],
  );
  assert.equal(x.due?.date, "2026-12-08");
  assert.equal(advance({ ...weekdays, missed: "skip" }, start, wake).due, undefined);
  assert.equal(advance(weekdays, start, wake + 1800000).skipped.length, 3);
  assert.throws(() => schedule.parse({ ...s, zone: "missing" }));
});
