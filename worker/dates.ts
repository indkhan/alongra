import { parse, de } from "chrono-node";
import type { History, Evidence } from "./store.js";

export function describe(d: Evidence) {
  const { start, end, where } = d.when!;
  return (
    d.title +
    " · " +
    new Date(start).toLocaleString() +
    " – " +
    new Date(end).toLocaleString() +
    (where ? " · " + where : "")
  );
}
export function commitments(db: History) {
  const rows = db.scheduled();
  for (const c of db.attention.cards()) {
    if (c.type !== "date" || !c.due || c.shadow || c.state !== "open" || !db.attention.current(c.source))
      continue;
    const d = db.evidence(c.source);
    if (!d || d.when || d.expires || d.source === "screen" || !c.quote || !d.text.includes(c.quote)) continue;
    // No duration was agreed. Keep the point precise rather than inventing a meeting length.
    rows.push({ ...d, title: c.title, when: { start: c.due, end: c.due + 1 } });
  }
  return rows.sort((a, b) => a.when!.start - b.when!.start);
}
export function disputed(rows: Evidence[], d: Evidence) {
  return rows.some(
    (x) =>
      x.title.trim().toLowerCase() === d.title.trim().toLowerCase() &&
      x.item !== d.item &&
      (x.source !== d.source || x.account !== d.account) &&
      x.when!.start !== d.when!.start,
  );
}
export function agenda(db: History, now: number) {
  const until = new Date(now);
  until.setDate(until.getDate() + 60);
  const rows = commitments(db).filter(
    (d) => !d.expires && d.when!.end > now && d.when!.start < until.getTime(),
  );
  return rows.map((d) => {
    return (
      "- " +
      (disputed(rows, d) ? "Conflicting dates · " : "") +
      describe(d).replace(/[\r\n]/g, " ") +
      " [src:" +
      d.id +
      "]"
    );
  });
}
export function clashes(db: History, q: string, now = new Date()) {
  const windows = [
    ...parse(q, now, { forwardDate: true }),
    ...de.parse(q, now, { forwardDate: true }),
  ].flatMap((p) => {
    if (!p.start.isCertain("day") && !p.start.isCertain("weekday") && !p.start.isCertain("hour")) return [];
    const start = p.start.date(),
      end = p.end?.date() ?? new Date(start);
    if (!p.start.isCertain("hour")) start.setHours(0, 0, 0, 0);
    if (!(p.end ?? p.start).isCertain("hour")) end.setHours(24, 0, 0, 0);
    else if (!p.end) end.setMinutes(end.getMinutes() + 1);
    return [{ start: +start, end: +end }];
  });
  return windows.length
    ? commitments(db).filter((d) => windows.some((w) => w.start < d.when!.end && d.when!.start < w.end))
    : [];
}
