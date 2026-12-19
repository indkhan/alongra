import { join } from "node:path";
import { z } from "zod";
import { Attention, configuredJudge } from "./attention.js";
import { Delivery } from "./delivery.js";
import { WhatsApp, follow, wispr } from "./incoming.js";
import { Browser } from "./browser.js";
import { configuration, home } from "./settings.js";
import { apps, connect } from "./mcp.js";
import { syncRecent, type PollState } from "./accounts.js";
import { Notebook } from "./notebook.js";
import type { FocusRecord } from "./record.js";
import type { Board } from "./board.js";
import { hash } from "./store.js";

const sources = z.enum(["WhatsApp", "Wispr", "Gmail", "Sent", "Calendar", "Notion", "GitHub"]);
type Source = z.infer<typeof sources>;
export class Followups {
  private delivery: Delivery;
  private engine: Attention;
  private browser: Browser;
  private timer?: NodeJS.Timeout;
  private abort = new AbortController();
  private polls = new Map<Source, PollState>();
  private readers = new Map<Source, AbortController>();
  private running = new Set<string>();
  private next = new Map<string, number>();
  private status = new Map<string, string>();
  private last = "";
  private lastCue?: string;
  private lastVisible = 0;
  private lastBeat = 0;
  private whatsapp?: WhatsApp;
  private startTime = Date.now();
  private enabled = false;
  private paused = false;
  private needsModels = false;
  constructor(
    private r: FocusRecord,
    private board: Board,
    private send: (m: object) => void,
    private root = home,
  ) {
    this.delivery = new Delivery(r);
    this.engine = new Attention(r, configuredJudge);
    this.browser = new Browser(join(root, "watches"), r.policy);
  }
  private get s() {
    return this.delivery.s;
  }
  start() {
    if (this.timer) return;
    if (!this.s.setting("since")) this.s.setting("since", String(this.startTime));
    for (const c of this.s.cards()) if (c.shown !== undefined) this.delivery.hidden(c.id);
    this.enabled = this.s.setting("on") === "1";
    this.paused = this.s.setting("paused") === "1";
    if (this.enabled && !this.paused)
      for (const source of sources.options) if (this.s.setting(source) === "1") this.startReader(source);
    this.timer = setInterval(() => this.tick(), 1000);
    this.tick();
  }
  pause(paused: boolean) {
    this.s.setting("paused", paused ? "1" : "0");
    this.paused = paused;
    if (paused) {
      this.stopSuggestions();
    } else if (this.enabled) {
      this.startTime = Date.now();
      for (const name of sources.options)
        if (!this.readers.has(name) && this.s.setting(name) === "1") this.startReader(name);
    }
    this.publish();
  }
  private stopSuggestions() {
    for (const name of sources.options) this.stopReader(name);
    this.abort.abort();
    this.abort = new AbortController();
  }
  private startReader(source: Source) {
    const c = new AbortController();
    this.readers.set(source, c);
    this.next.delete(source);
    this.status.set(source, "Starting");
    if (source === "WhatsApp") {
      const path = join(this.root, "whatsapp");
      this.whatsapp = new WhatsApp(this.r, path, "linked");
      let delay = 10000;
      const launch = () => {
        if (c.signal.aborted) return;
        try {
          follow(path, c.signal, () => {
            this.status.set(source, "Local cache · reconnecting");
            setTimeout(launch, delay).unref();
            delay = Math.min(delay * 2, 300000);
          });
        } catch {
          this.status.set(source, "Local cache · check wacli");
        }
      };
      launch();
    }
  }
  private stopReader(source: Source) {
    this.readers.get(source)?.abort();
    this.readers.delete(source);
    this.polls.delete(source);
    this.status.delete(source);
  }
  private async poll(source: Source, signal: AbortSignal) {
    if (source === "WhatsApp") {
      const result = await this.whatsapp!.scan(signal);
      if (result.unavailable) return "Media unavailable · " + result.unavailable;
      if (this.status.get(source)?.includes("cache")) return this.status.get(source)!;
    } else if (source === "Wispr") {
      const root = join(process.env.APPDATA!, "Wispr Flow");
      const cfg = configuration().servers.Wispr;
      const result = await wispr(
        this.r,
        root,
        this.startTime,
        cfg
          ? async (id) => {
              const reader = await connect(cfg, signal);
              try {
                const tool = reader.tools.find((t) => t.name === process.env.ALONGRA_WISPR_TOOL);
                if (!tool) return "";
                const data = await reader.read(tool.name, {
                  [process.env.ALONGRA_WISPR_ID || "meetingId"]: id,
                });
                return typeof data === "string" ? data : JSON.stringify(data);
              } finally {
                reader.close();
              }
            }
          : undefined,
        signal,
      );
      if (result.missing) return "Missing transcript · " + result.missing;
    } else {
      const reader = await apps(signal);
      try {
        const state = this.polls.get(source) ?? {};
        this.polls.set(source, state);
        return await syncRecent(
          this.r,
          reader,
          source === "Sent" ? "Gmail" : source,
          signal,
          this.startTime,
          state,
          source === "Sent",
        );
      } finally {
        reader.close();
      }
    }
    return "Connected";
  }
  private run(name: string, interval: number, task: () => Promise<unknown>) {
    if (this.running.has(name) || (this.next.get(name) || 0) > Date.now()) return;
    this.running.add(name);
    this.next.set(name, Date.now() + interval);
    void task()
      .catch(() => {
        if (!this.abort.signal.aborted) this.status.set(name, "Unavailable · retrying");
      })
      .finally(() => this.running.delete(name));
  }
  private tick() {
    if (this.abort.signal.aborted) return;
    try {
      if (this.enabled && !this.paused) {
        for (const [name, c] of this.readers)
          this.run(name, name === "WhatsApp" ? 4000 : name === "Wispr" ? 15000 : 300000, async () => {
            const status = await this.poll(name, c.signal);
            if (!c.signal.aborted) this.status.set(name, status);
          });
        const { quick, deep } = configuration().models;
        this.needsModels = !quick || !deep;
        if (!this.needsModels) this.run("triage", 1000, () => this.engine.process(this.abort.signal));
      }
      if (Date.now() - this.lastBeat >= 15000) {
        this.lastBeat = Date.now();
        this.delivery.heartbeat();
        this.run("sites", 10000, () =>
          this.delivery.checkSites(async (url, text, signal) => {
            const id = hash(url);
            try {
              const page = await this.browser.page(id);
              signal.throwIfAborted();
              const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
              if (!response?.ok() || new URL(page.url()).origin !== new URL(url).origin) throw Error();
              const found = await page
                .getByText(text)
                .first()
                .waitFor({ state: "visible", timeout: 3000 })
                .then(
                  () => true,
                  () => false,
                );
              if (new URL(page.url()).origin !== new URL(url).origin) throw Error();
              return found;
            } finally {
              await this.browser.release(id);
            }
          }, this.abort.signal),
        );
      }
      this.publish();
    } catch {
      this.send({ notice: "Follow-ups paused this check. Retrying shortly." });
    }
  }
  private publish() {
    if (this.abort.signal.aborted) return;
    if (this.lastCue && Date.now() - this.lastVisible > 2500) this.delivery.hidden(this.lastCue);
    const cue = this.delivery.pick(this.enabled && !this.paused);
    if (this.lastCue && cue?.id !== this.lastCue) this.delivery.hidden(this.lastCue);
    this.lastCue = cue?.id;
    const cards = this.s
      .cards()
      .filter((c) => this.delivery.valid(c) && (!c.parent || this.s.get(c.parent)?.state === "open"))
      .map((c) => ({
        ...c,
        refs: undefined,
        scope: undefined,
        sourceName: this.r.corpus().evidence(c.source)?.title,
        mode: c.type === "offer" ? this.s.policy(c.kind, Date.now()).mode : undefined,
      }));
    const view = {
      enabled: this.enabled,
      paused: this.paused,
      needsModels: this.enabled && this.needsModels,
      cue: cue?.id,
      cards,
      stats: this.s.stats(),
      sources: sources.options.map((name) => ({
        name,
        on: this.readers.has(name),
        status: this.status.get(name),
      })),
    };
    const code = hash(view);
    if (code === this.last) return;
    this.last = code;
    this.send({ followups: view });
  }
  async handle(m: Record<string, unknown>) {
    try {
      const id = String(m.id);
      if (m.op === "viewed") {
        this.delivery.viewed(id, z.number().int().parse(m.version));
      } else if (m.op === "toggle") {
        const on = m.on === true;
        if (on === this.enabled) return;
        this.enabled = on;
        this.s.setting("on", on ? "1" : "0");
        if (on && !this.paused) {
          this.startTime = Date.now();
          for (const name of sources.options) if (this.s.setting(name) === "1") this.startReader(name);
        } else this.stopSuggestions();
      } else if (m.op === "connect") {
        const name = sources.parse(m.name);
        if (!this.enabled || this.paused) throw Error();
        this.stopReader(name);
        this.s.setting(name, m.on === true ? "1" : "0");
        if (m.on === true) this.startReader(name);
      } else if (m.op === "watch") {
        this.delivery.watch(
          z.string().trim().min(1).max(240).parse(m.title),
          z.number().int().parse(m.due),
          m.url ? z.string().max(2048).parse(m.url) : undefined,
          m.expected ? z.string().max(200).parse(m.expected) : undefined,
        );
        this.lastBeat = 0;
      } else if (m.op === "history" && this.enabled && !this.paused) this.s.history(20);
      else if (m.op === "older" && this.readers.has("WhatsApp"))
        await this.whatsapp!.scan(this.readers.get("WhatsApp")!.signal, 250, true);
      else if (m.op === "visible") {
        if (this.lastCue === id) {
          this.lastVisible = Date.now();
          this.delivery.visible(id);
        }
      } else {
        const c = this.s.get(id);
        if (!c || !this.delivery.valid(c) || c.updated !== m.updated) throw Error();
        if (m.op === "close") this.delivery.close(id);
        else if (c.type === "offer") {
          if (m.op === "mode") this.s.mode(c.kind, z.enum(["tap_ok", "silent", "source_only"]).parse(m.mode));
          else if (m.op === "prepare" || m.op === "keep") {
            await this.board.handle({
              op: "plan",
              offer: id,
              updated: c.updated,
              request: m.request || c.title,
              keep: m.op === "keep",
            });
          } else {
            const action = z.enum(["dismissed", "never", "did_it_myself", "missed"]).parse(m.op);
            this.s.respond(c, action, Date.now());
            if (action === "never")
              new Notebook(this.r, join(this.root, "memory")).remember({
                page: "rules",
                scope: "Follow-ups",
                text: "Never offer this kind of work · " + c.kind,
              });
          }
        }
      }
    } catch {
      this.send({ notice: "Check the source, reminder or access and try again." });
    }
    if (!this.abort.signal.aborted) this.publish();
  }
  async close() {
    clearInterval(this.timer);
    this.abort.abort();
    for (const name of this.readers.keys()) this.stopReader(name);
    await this.browser.close();
  }
}
