import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, unlinkSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import type { FocusRecord } from "./record.js";
import { hash } from "./store.js";
import { listen } from "./listening.js";
import { blocked } from "./privacy.js";

export function notetaker(file = join(process.env.APPDATA!, "Wispr Flow", "flow.sqlite")) {
  if (!existsSync(file)) return false;
  try {
    const db = new DatabaseSync(file, { readOnly: true, timeout: 100 });
    try {
      return !!db
        .prepare(
          "SELECT 1 FROM Meetings WHERE isDeleted=0 AND (serverRecordingLive=1 OR (endedAt IS NULL AND finalized=0)) LIMIT 1",
        )
        .get();
    } finally {
      db.close();
    }
  } catch {
    return true;
  }
}
export type Signal = {
  app: string;
  pid: number;
  hwnd: string;
  title: string;
  duplex: boolean;
  controls: boolean;
  url?: string;
};
export class CallGate {
  private key = "";
  private since = 0;
  private last = 0;
  check(s: Signal | undefined, now: number, busy: boolean) {
    const key =
      s &&
      s.duplex &&
      s.controls &&
      s.pid > 0 &&
      !busy &&
      /^(?:ms-teams|teams|zoom|webex|discord|whatsapp|whatsapp.root)\.exe$/i.test(s.app)
        ? hash(s.app, s.pid, s.hwnd)
        : "";
    if (key !== this.key || now - this.last > 6000 || now < this.last) this.since = now;
    this.last = now;
    this.key = key;
    return key && now - this.since >= 60000 ? key : undefined;
  }
}
export function capture(pid: number, file: string) {
  const child = spawn(resolve("dist/call-audio.exe"), [String(pid), "record"], {
    windowsHide: true,
    stdio: ["pipe", "pipe", "ignore"],
  });
  const encoder = spawn(
    "ffmpeg",
    [
      "-nostdin",
      "-v",
      "error",
      "-n",
      "-f",
      "s16le",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-i",
      "pipe:0",
      "-ar",
      "16000",
      file,
    ],
    { windowsHide: true, stdio: ["pipe", "ignore", "ignore"] },
  );
  const stop = () => {
    if (child.exitCode === null && !child.stdin.destroyed) child.stdin.end("stop");
  };
  child.stdin.on("error", () => {
    child.kill();
  });
  encoder.stdin.on("error", stop);
  encoder.once("close", stop);
  child.stdout.pipe(encoder.stdin);
  const done = Promise.all([once(child, "close"), once(encoder, "close")]).then(
    (results) => results.every((a) => a[0] === 0),
    () => {
      child.kill();
      encoder.kill();
      return false;
    },
  );
  return { stop, done };
}
export class Calls {
  enabled = false;
  private gate = new CallGate();
  private active?: ReturnType<typeof capture>;
  private timeout?: NodeJS.Timeout;
  private abort = new AbortController();
  private lastCheck = 0;
  private busy = true;
  private pending = new Set<Promise<void>>();
  private folder: string;
  constructor(
    private r: FocusRecord,
    root: string,
    private update: () => void,
    private notice: (text: string) => void,
    private start = capture,
    private occupied = notetaker,
    private transcribe = listen,
  ) {
    this.folder = join(root, "calls");
    this.clean();
  }
  clean() {
    if (!existsSync(this.folder)) return;
    for (const f of readdirSync(this.folder)) {
      if (!/^[a-f0-9-]{36}\.flac$/.test(f)) continue;
      if (this.r.corpus().suppressed(hash("Call", "local", f.slice(0, -5)))) unlinkSync(join(this.folder, f));
    }
  }
  private async recover() {
    if (!existsSync(this.folder)) return;
    const db = this.r.corpus();
    for (const f of readdirSync(this.folder)) {
      if (!this.enabled || this.abort.signal.aborted) return;
      if (!/^[a-f0-9-]{36}\.flac$/.test(f)) continue;
      const item = f.slice(0, -5),
        key = hash("Call", "local", item),
        id = hash(key, "audio"),
        d = db.evidence(id);
      if (!d || !db.attention.current(id)) continue;
      try {
        const text = await this.transcribe(join(this.folder, f), this.abort.signal, true);
        this.abort.signal.throwIfAborted();
        if (!db.attention.current(id)) continue;
        this.r.ingest({
          t: "revision",
          ts: d.ts,
          source: "Call",
          account: "local",
          item,
          app: d.app,
          title: d.title,
          localOnly: true,
          revision: "transcript",
          mode: "reconnect",
          text: text.slice(0, 131072),
        });
      } catch {
        if (!this.abort.signal.aborted) this.notice("Could not resume a saved call. Check local Whisper.");
        return;
      }
    }
  }
  get recording() {
    return !!this.active;
  }
  arm(enable: boolean) {
    this.enabled = enable;
    if (!enable) this.observe();
    else if (!this.pending.size) {
      const recovery = this.recover()
        .catch(() => this.notice("Call storage unavailable."))
        .finally(() => this.pending.delete(recovery));
      this.pending.add(recovery);
    }
    this.update();
  }
  observe(s?: Signal, now = Date.now()) {
    clearTimeout(this.timeout);
    if (
      !this.enabled ||
      !s ||
      blocked(s, this.r.policy) ||
      blocked({ app: "Call", title: s.title }, this.r.policy)
    )
      s = undefined;
    if (s?.duplex && s.controls && (now - this.lastCheck >= 2000 || !this.lastCheck)) {
      this.lastCheck = now;
      this.busy = this.occupied();
    }
    const eligible = this.gate.check(s, now, this.busy);
    if (!eligible || !s) {
      this.active?.stop();
      return;
    }
    this.timeout = setTimeout(() => this.observe(), 5000);
    if (this.active) return;
    mkdirSync(this.folder, { recursive: true });
    const item = randomUUID(),
      file = join(this.folder, item + ".flac"),
      title = s.title || s.app;
    const current = (this.active = this.start(s.pid, file));
    this.update();
    const job = current.done
      .then(async (ok) => {
        this.active = undefined;
        this.update();
        if (!ok) {
          this.arm(false);
          if (existsSync(file)) unlinkSync(file);
          this.notice("Call audio unavailable. Capture stopped.");
          return;
        }
        const store = (text: string, revision: string) =>
          this.r.ingest({
            t: "revision",
            ts: now,
            source: "Call",
            account: "local",
            item,
            app: s.app,
            title: title.slice(0, 4000),
            localOnly: true,
            revision,
            mode: "live",
            text: text.slice(0, 131072),
          });
        store("", "audio");
        const key = hash("Call", "local", item);
        if (!this.r.corpus().has(hash(key, "audio"))) {
          unlinkSync(file);
          return;
        }
        if (this.abort.signal.aborted) return;
        const text = await this.transcribe(file, this.abort.signal, true);
        this.abort.signal.throwIfAborted();
        store(text, "transcript");
        this.notice(text.trim() ? "Local call notes ready." : "No speech found.");
      })
      .catch(() => {
        if (!this.abort.signal.aborted) this.notice("Audio saved locally. Transcription unavailable.");
      })
      .finally(() => this.pending.delete(job));
    this.pending.add(job);
  }
  async close() {
    this.abort.abort();
    this.arm(false);
    await Promise.allSettled(this.pending);
  }
}
