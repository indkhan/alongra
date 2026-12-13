import type { Calls } from "./calls.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { blocked } from "./privacy.js";
import { sensorEvent, type Focus } from "./events.js";
import type { FocusRecord } from "./record.js";
import { hash } from "./store.js";

const binary = fileURLToPath(new URL("../../sensor/target/debug/alongra-sensor.exe", import.meta.url));
const probe = z.object({
  window: z.object({
    app: z.string(),
    pid: z.number(),
    hwnd: z.string(),
    title: z.string(),
    monitor: z.number(),
    fullscreen: z.boolean(),
  }),
  idle: z.number(),
  quiet: z.boolean(),
  duplex: z.boolean().optional(),
  micActive: z.boolean().nullish(),
  presenting: z.boolean(),
  caret: z.boolean().optional(),
  frame: z
    .object({
      x: z.number().int(),
      y: z.number().int(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .nullish(),
});
type Probe = z.infer<typeof probe>;
export interface Reader {
  request(cmd: object): Promise<unknown>;
  close(): void;
}

// One request in flight per sensor. A stalled accessibility provider cannot stall Pause.
export class NativeReader implements Reader {
  private child;
  private pending?: (value: unknown) => void;
  private dead = false;
  constructor(fixture?: string) {
    this.child = spawn(binary, fixture ? [fixture] : [], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    this.child.once("error", () => this.close());
    this.child.once("exit", () => this.close());
    this.child.stdin.on("error", () => this.close());
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      try {
        this.pending?.(JSON.parse(line));
      } catch {
        this.close();
      }
    });
  }
  request(cmd: object) {
    return new Promise<unknown>((resolve, reject) => {
      if (this.dead || this.pending) return reject(new Error("Sensor unavailable"));
      const timer = setTimeout(() => this.close(), 6000);
      this.pending = (value) => {
        clearTimeout(timer);
        this.pending = undefined;
        if (value === undefined) reject(new Error("Sensor interrupted"));
        else resolve(value);
      };
      this.child.stdin.write(JSON.stringify(cmd) + "\n");
    });
  }
  close() {
    this.dead = true;
    this.pending?.(undefined);
    this.child.kill();
  }
}

export async function inspect(reader: Reader, record: FocusRecord, ownPid?: number, locate = false) {
  const raw = await reader.request({ op: "probe", locate });
  if (!raw) return;
  const p = probe.parse(raw);
  if (p.window.pid === ownPid || blocked(p.window, record.policy)) return;
  return p;
}

const browser = /^(?:chrome|msedge|firefox|brave|vivaldi|opera|arc|zen|chromium)\.exe$/i;
export async function readWindow(
  reader: Reader,
  record: FocusRecord,
  p: Probe,
  handoff = false,
  confirmed?: (url?: string) => void,
): Promise<Focus | undefined> {
  const window = p.window;
  if (blocked(window, record.policy)) return;
  const address = async () => {
    const raw = await reader.request({ op: "url", window });
    if (!raw) return;
    return z.object({ url: z.string().nullable() }).parse(raw);
  };
  let page = await address();
  if (handoff && page && !page.url && browser.test(window.app)) {
    await wait(350);
    page = await address();
  }
  if (!page) return;
  const url = page.url ?? undefined;
  if ((!url && browser.test(window.app)) || blocked({ ...window, url }, record.policy)) return;
  confirmed?.(url);
  const read = async (ocr: boolean) => {
    const data = await reader.request({ op: "read", window, url, ocr });
    if (!data) return;
    const event = sensorEvent.parse({ ...data, t: "focus", ts: Date.now(), ...window, url });
    if (event.t === "focus") return event;
  };
  let event = await read(false);
  if (event?.via === "metadata" && handoff) {
    await wait(1500);
    event = await read(true);
  }
  // Reject navigation in the same HWND, including changes while OCR was running.
  if (!event || (url && (await address())?.url !== url)) return;
  return event;
}

export class Watching {
  calls?: Calls;
  private controls = false;
  private reader?: Reader;
  private manual?: Reader;
  private standby?: Reader;
  private timer?: NodeJS.Timeout;
  private last = "";
  private since = 0;
  private next = 0;
  private input = 0;
  private burstUntil = 0;
  private previous = "";
  private retry = false;
  private generation = 0;
  status = "Paused";
  constructor(
    private record: FocusRecord,
    private pid: number,
    private changed: () => void,
    private create: () => Reader = () => new NativeReader(),
  ) {}

  get running() {
    return !!this.reader;
  }
  pause() {
    this.generation++;
    clearTimeout(this.timer);
    this.reader?.close();
    this.manual?.close();
    this.standby?.close();
    this.reader = this.manual = this.standby = undefined;
    this.reset();
    this.status = "Paused";
    this.changed();
  }
  private reset() {
    this.controls = false;
    this.calls?.observe();
    this.record.clear();
    this.last = this.previous = "";
    this.burstUntil = 0;
    this.next = 0;
  }
  start() {
    if (this.reader) return;
    this.status = "Watching";
    this.reader = this.create();
    this.standby = this.create();
    void this.tick(this.reader);
  }
  private async tick(reader: Reader) {
    let delay = 300;
    const generation = this.generation;
    try {
      if (!this.manual) {
        const p = await inspect(reader, this.record, this.pid);
        if (generation !== this.generation) return;
        const now = Date.now();
        this.status = "Watching";
        if (!p || (p.idle >= 60000 && !(this.calls?.enabled && p.duplex))) {
          this.reset();
          if (p) {
            this.status = p.idle >= 300000 ? "Away" : "Idle";
            this.record.ingest({ t: "idle", ts: now, state: this.status.toLowerCase(), sinceMs: p.idle });
            delay = 1000;
          }
        } else {
          const key = hash(p.window);
          const input = now - p.idle;
          if (key !== this.last) {
            this.reset();
            this.last = key;
            this.since = now;
            this.next = now + 300;
            this.retry = true;
          } else if (input > this.input + 50) {
            if (p.caret && input - this.input < 650) this.burstUntil = now + 900;
            if (!this.retry) this.next = now + 1200;
          }
          this.input = input;
          if (now >= this.next) {
            const event = await readWindow(reader, this.record, p);
            if (generation !== this.generation) return;
            this.next = now + (this.calls?.enabled && p.duplex ? 2000 : this.retry ? 1500 : 15000);
            this.controls = !!event?.callControls;
            this.retry = false;
            if (event) {
              const fingerprint = hash({ ...event, ts: 0 });
              if (fingerprint !== this.previous || now - this.since >= 300000) {
                this.record.ingest(event);
                this.previous = fingerprint;
                if (now - this.since >= 300000) this.since = now;
              }
            } else {
              this.previous = "";
              this.record.clear();
            }
          }
          this.calls?.observe({ ...p.window, duplex: !!p.duplex, controls: this.controls });
          this.record.ingest({
            t: "activity",
            ts: Date.now(),
            typingBurst: now < this.burstUntil,
            fullscreen: p.window.fullscreen,
            inCall:
              p.micActive === true &&
              /teams|zoom|webex|discord|whatsapp|meet\.google\.com/i.test(
                p.window.app + " " + p.window.title,
              ),
            presenting: p.presenting,
            quiet: p.quiet || p.micActive === true || p.micActive === null,
          });
        }
      }
    } catch {
      if (this.reader !== reader) return;
      this.reset();
      this.status = "Sensor unavailable · retrying";
      reader.close();
      this.reader = this.create();
      delay = 2500;
    } finally {
      if (this.reader && (this.reader === reader || generation === this.generation)) {
        const current = this.reader;
        this.timer = setTimeout(() => void this.tick(current), delay);
        this.changed();
      }
    }
  }

  async handoff(onFrame?: (frame: NonNullable<Probe["frame"]>) => void) {
    if (!this.reader || this.manual) return;
    // Do not queue a press behind a slow background UIA request.
    this.generation++;
    const reader = (this.manual = this.standby ?? this.create());
    this.standby = undefined;
    try {
      const p = await inspect(reader, this.record, this.pid, true);
      let original: string | undefined;
      const event =
        p &&
        (await readWindow(reader, this.record, p, true, (url) => {
          if (reader === this.manual) original = this.record.matchingSource({ ...p.window, url });
        }));
      if (reader !== this.manual) return;
      if (event && p?.frame) onFrame?.(p.frame);
      // The window can go away while UIA is reading. Only reuse a settled
      // snapshot if the press independently confirmed the exact surface.
      if (!event && original && original === this.record.current()?.id) {
        return this.record.ingest({ t: "hotkey", ts: Date.now(), id: "handoff" });
      }
      if (event && p) {
        const key = hash(p.window);
        const fingerprint = hash({ ...event, ts: 0 });
        if (key !== this.last) {
          this.reset();
          this.last = key;
          this.since = event.ts;
        }
        if (fingerprint !== this.previous || !this.record.current()) {
          this.record.ingest(event);
          this.previous = fingerprint;
        }
        this.next = event.ts + 1500;
        this.retry = false;
      } else this.reset();
      return this.record.ingest({ t: "hotkey", ts: Date.now(), id: "handoff" });
    } finally {
      reader.close();
      if (this.manual === reader) {
        this.manual = undefined;
        if (this.running) this.standby = this.create();
      }
      this.changed();
    }
  }
}
