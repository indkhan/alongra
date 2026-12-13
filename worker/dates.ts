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
export function agenda(db: History, now: number) {
  const until = new Date(now);
  until.setDate(until.getDate() + 60);
  const rows = db
    .scheduled()
    .filter((d) => !d.expires && d.when!.end > now && d.when!.start < until.getTime());
  return rows.map((d) => {
    const disputed = rows.some(
      (x) =>
        x.title.trim().toLowerCase() === d.title.trim().toLowerCase() &&
        x.source !== d.source &&
        x.when!.start !== d.when!.start,
    );
    return (
      "- " +
      (disputed ? "Conflicting dates · " : "") +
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
    ? db.scheduled().filter((d) => windows.some((w) => w.start < d.when!.end && d.when!.start < w.end))
    : [];
}
