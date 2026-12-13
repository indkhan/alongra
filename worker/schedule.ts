import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";

export const schedule = z.object({
  zone: z
    .string()
    .min(1)
    .max(100)
    .refine((zone) => {
      try {
        Temporal.Now.zonedDateTimeISO(zone);
        return true;
      } catch {
        return false;
      }
    }),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  missed: z.enum(["latest", "skip"]),
  windowMinutes: z.number().int().min(1).max(1440),
});
type Schedule = z.infer<typeof schedule>;
export type Slot = { date: string; at: number; until: number };
function next(s: Schedule, d: Temporal.PlainDate): Slot {
  while (!s.days.includes(d.dayOfWeek)) d = d.add({ days: 1 });
  // Compatible disambiguation shifts gaps forward and takes the first occurrence in a fold.
  const at = d.toPlainDateTime(s.time).toZonedDateTime(s.zone).epochMilliseconds;
  return { date: d.toString(), at, until: at + s.windowMinutes * 60000 };
}
export function preview(s: Schedule, now: number) {
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(s.zone).toPlainDate();
  const slot = next(s, today);
  return slot.at >= now ? slot : next(s, today.add({ days: 1 }));
}
export function advance(s: Schedule, slot: Slot, now: number) {
  const skipped: Slot[] = [];
  let due: Slot | undefined;
  while (slot.at <= now) {
    if (due) skipped.push(due);
    due = slot;
    slot = next(s, Temporal.PlainDate.from(slot.date).add({ days: 1 }));
  }
  if (due && (now >= due.until || (s.missed === "skip" && now - due.at >= 60000))) {
    skipped.push(due);
    due = undefined;
  }
  return { due, skipped, next: slot };
}
