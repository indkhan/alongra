import { sensorEvent, type Event, type Focus, type Revision } from "./events.js";
import { blocked, localOnly, redact, settings, type Policy } from "./privacy.js";
import { hash, History, lifetime } from "./store.js";
export { sensorEvent };

type Snapshot = {
  id: string;
  ts: number;
  item: string;
  focus: { hwnd: string; app: string; title: string; url?: string; monitor: number };
  localOnly: boolean;
  untrusted: true;
  via: string;
  ref?: string;
  text?: string;
  selection?: string;
  focusedText?: string;
};
const origin = (url?: string) => {
  const parsed = url && URL.parse(url);
  return parsed && ["https:", "http:"].includes(parsed.protocol) ? parsed.origin : undefined;
};
function pageKey(url?: string) {
  if (!url || !origin(url)) return;
  const parsed = new URL(url);
  parsed.username = parsed.password = "";
  // A shared homepage alone cannot establish item identity.
  if (parsed.pathname === "/" && !parsed.hash && !parsed.search) return;
  return hash(parsed.href);
}

export class FocusRecord {
  private history: History;
  readonly policy: Policy;
  private active?: Snapshot;
  private lastFocus = -1;
  private start = 0;
  private breakpoint = 0;
  private idle: "active" | "idle" | "away" = "active";
  private activity?: Extract<Event, { t: "activity" }>;
  private surface?: Focus;

  constructor(
    path: string,
    exclusions: string[] | Policy = [],
    private clock = Date.now,
  ) {
    this.policy = settings.parse(Array.isArray(exclusions) ? { never: { all: exclusions } } : exclusions);
    this.history = new History(path);
    this.expire();
    this.history.applyPolicy(this.policy);
  }

  private expire() {
    const now = this.clock();
    this.history.expire(now);
    if (this.active && this.active.ts <= now - lifetime) this.clear();
    return now;
  }

  get idleForReview() {
    return this.idle !== "active";
  }

  clear() {
    this.active = undefined;
    this.surface = undefined;
    this.activity = undefined;
    this.idle = "active";
  }

  private revision(e: Revision, now: number) {
    const surface = { ...e, app: e.app ?? e.source };
    if (
      ["screen", "owner", "learned"].includes(e.source) ||
      blocked(surface, this.policy) ||
      blocked({ ...surface, app: e.source }, this.policy) ||
      (e.expiresAt !== undefined && e.expiresAt <= now)
    )
      return;
    const item = hash(e.source, e.account, e.item);
    const id = hash(item, e.revision);
    this.history.put(
      id,
      item,
      e.ts,
      now,
      {
        source: redact(e.source),
        account: redact(e.account),
        nativeItem: redact(e.item),
        revision: redact(e.revision),
        thread: e.thread && redact(e.thread),
        mode: e.mode,
        range: e.range,
        when: e.when && { ...e.when, where: e.when.where && redact(e.when.where) },
        app: redact(surface.app),
        title: redact(e.title),
        url: origin(e.url),
        page: pageKey(e.url),
        localOnly:
          e.localOnly ||
          localOnly(surface, this.policy) ||
          localOnly({ ...surface, app: e.source }, this.policy),
      },
      { text: redact(e.text) },
      e.expiresAt,
    );
  }

  ingest(input: unknown): Snapshot | undefined {
    const e = sensorEvent.parse(input);
    const now = this.expire();
    if (e.ts > now) return;
    if (e.t === "revision") {
      this.revision(e, now);
      return;
    }
    if (e.ts <= now - lifetime) return;
    if (e.t === "hotkey") {
      if (e.ts < this.lastFocus) return;
      this.history.pin(this.active?.id);
      return this.current();
    }
    if (e.t === "activity") {
      this.activity = e;
      return;
    }
    if (e.t === "idle") {
      if (e.ts < this.lastFocus) return;
      this.idle = e.state;
      if (e.state !== "active") {
        this.lastFocus = e.ts;
        this.surface = undefined;
        this.active = undefined;
      }
      return;
    }
    if (e.t === "clear") {
      if (e.ts >= this.lastFocus) {
        this.clear();
        this.lastFocus = e.ts;
      }
      return;
    }
    if (e.t === "uia" && (e.ts < this.lastFocus || this.surface?.hwnd !== e.hwnd)) return;
    const event: Focus = e.t === "uia" ? { ...this.surface!, ...e, t: "focus" } : e;
    const latest = event.ts >= this.lastFocus;
    const url = origin(event.url);
    if (latest) this.lastFocus = event.ts;
    if (blocked(event, this.policy) || (event.url && !url)) {
      if (latest) this.clear();
      return;
    }

    const { app, title, hwnd, pid, ts, monitor = 0 } = event;
    const focus = { app: redact(app), title: redact(title), hwnd, monitor, url };
    // Keep an opaque page identity even when two redacted URLs share an origin.
    const item = event.url ? hash("screen", event.url) : hash("screen", app, pid, hwnd, focus.title);
    const page = pageKey(event.url);
    const match = page && this.history.resolve(page);
    const ref = match ? match.ref : undefined;
    const restricted = localOnly(event, this.policy) || !!(match && match.restricted);
    const fields: string[] = [];
    for (const raw of [event.text, event.focusedText, event.selection]) {
      if (!raw) continue;
      const field = redact(raw);
      if (!fields.some((s) => s.includes(field))) fields.push(field);
    }
    const body = fields.length
      ? {
          text: fields.join("\n"),
          focusedText: event.focusedText && redact(event.focusedText),
          selection: event.selection && redact(event.selection),
        }
      : undefined;
    const via = event.via ?? (body ? "uia" : "metadata");
    const segment =
      this.active &&
      this.active.item === item &&
      this.active.focus.hwnd === hwnd &&
      ts - this.start < 300000 &&
      ts >= this.lastFocus
        ? this.start
        : ts;
    const id = hash(ts, pid, focus, item, body);
    const meta = { ...focus, source: "screen", segment, via, ref, localOnly: restricted };
    if (!this.history.put(id, item, ts, now, meta, body, body && ts + lifetime)) {
      if (latest) this.clear();
      return;
    }
    if (latest) {
      this.idle = "active";
      if (!this.active || segment !== this.start) this.breakpoint = ts;
      this.start = segment;
      this.active = { id, ts, item, focus, via, ref, localOnly: restricted, untrusted: true, ...body };
      this.surface = { t: "focus", app, title, hwnd, pid, ts, monitor, url: event.url };
    }
  }

  current() {
    this.expire();
    return structuredClone(this.active);
  }
  // Reads always cross the same retention boundary as local search.
  corpus() {
    this.expire();
    return this.history;
  }
  snapshot() {
    return this.corpus().snapshot();
  }
  restore(data: string) {
    this.corpus().restore(data, this.clock(), this.policy);
  }

  matchingSource(window: Pick<Focus, "app" | "title" | "url" | "pid" | "hwnd">) {
    const s = this.surface;
    if (
      s &&
      s.app === window.app &&
      s.pid === window.pid &&
      s.hwnd === window.hwnd &&
      s.title === window.title &&
      s.url === window.url
    )
      return this.current()?.id;
  }

  pinned(): Snapshot | undefined {
    this.expire();
    const row = this.history.pinned();
    if (!row) return;
    const { source, segment, via, ref, localOnly: restricted, ...focus } = JSON.parse(String(row.meta));
    return {
      id: String(row.id),
      ts: Number(row.ts),
      item: String(row.item),
      focus,
      via,
      ref,
      localOnly: restricted,
      untrusted: true,
      ...JSON.parse(String(row.body)),
    };
  }
  unpin() {
    this.history.pin();
  }
  forget(id: string) {
    this.history.forget(id);
    if (this.active && !this.history.has(this.active.id)) this.clear();
  }

  now() {
    const s = this.current();
    if (!s) return;
    const ts = this.clock(),
      a = this.activity;
    const state = a?.inCall
      ? "call"
      : a?.presenting
        ? "presenting"
        : a?.fullscreen
          ? "fullscreen"
          : a?.quiet
            ? "quiet"
            : "normal";
    const web = !!s.focus.url;
    return {
      ts,
      state,
      focus: s.focus,
      object: {
        kind: web ? "web" : "other",
        ref: s.ref ?? (web ? s.item : undefined),
        level: s.ref ? "sure" : web ? "likely" : "unsure",
        how: s.ref ? "unique source URL" : web ? "page fingerprint" : "window title",
        title: s.focus.title,
      },
      alsoVisible: [],
      dwellS: Math.floor((ts - this.start) / 1000),
      input: this.idle !== "active" ? "idle" : a?.typingBurst ? "typing" : "paused",
      sinceBreakpointS: Math.floor((ts - this.breakpoint) / 1000),
      links: { offers: [], loops: [], people: [], procedures: [] },
      signals: {},
      via: s.via,
      localOnly: s.localOnly,
      sourceId: s.id,
    };
  }

  search(query: string) {
    this.expire();
    return query.trim() ? this.history.search(query.trim()) : [];
  }
  close() {
    this.history.close();
  }
}
