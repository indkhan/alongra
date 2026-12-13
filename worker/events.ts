import { z } from "zod";

const timestamp = z.number().int().nonnegative();
export const interval = z
  .object({ start: timestamp, end: timestamp, where: z.string().optional() })
  .refine((v) => v.start < v.end && v.end <= 8640000000000000);
const key = z.string().min(1).max(2048);
const body = z.string().max(131072);
const content = {
  text: body.optional(),
  focusedText: body.optional(),
  selection: body.optional(),
  via: z.enum(["uia", "ocr", "metadata"]).optional(),
};
const focus = z.object({
  t: z.literal("focus"),
  ts: timestamp,
  hwnd: key,
  pid: z.number().int().nonnegative(),
  app: key,
  title: body,
  url: body.optional(),
  monitor: z.number().int().optional(),
  ...content,
  callControls: z.boolean().optional(),
});
export const sensorEvent = z.discriminatedUnion("t", [
  focus,
  z.object({ t: z.literal("uia"), ts: timestamp, hwnd: key, ...content, text: body }),
  z.object({ t: z.literal("hotkey"), ts: timestamp, id: z.literal("handoff") }),
  z.object({ t: z.literal("clear"), ts: timestamp }),
  z.object({
    t: z.literal("idle"),
    ts: timestamp,
    state: z.enum(["active", "idle", "away"]),
    sinceMs: timestamp,
  }),
  z.object({
    t: z.literal("activity"),
    ts: timestamp,
    typingBurst: z.boolean(),
    fullscreen: z.boolean(),
    inCall: z.boolean(),
    presenting: z.boolean().default(false),
    quiet: z.boolean().default(false),
  }),
  z.object({
    t: z.literal("revision"),
    ts: timestamp,
    source: key,
    account: key,
    item: key,
    revision: key,
    thread: key.optional(),
    title: body,
    text: body,
    url: body.optional(),
    app: key.optional(),
    mode: z.enum(["live", "history", "reconnect"]),
    localOnly: z.boolean().optional(),
    expiresAt: timestamp.optional(),
    when: interval.optional(),
    range: z.tuple([timestamp, timestamp]).optional(),
  }),
]);
export type Event = z.infer<typeof sensorEvent>;
export type Focus = Extract<Event, { t: "focus" }>;
export type Revision = Extract<Event, { t: "revision" }>;
