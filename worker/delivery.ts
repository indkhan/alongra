import type { FocusRecord } from "./record.js";
import type { Card } from "./attention-store.js";
import { hash } from "./store.js";
import { webURL } from "./browser.js";
import { redact, blocked } from "./privacy.js";
import { randomUUID } from "node:crypto";
import type { Job } from "./jobs.js";

function resultId(job: Job) {
  const last = job.receipts.at(-1);
  if (last?.pending) return last.needsInput ? hash("input", job.id, last.key) : undefined;
  return hash("result", job.id, job.state);
}

export class Delivery {
  constructor(
    private r: FocusRecord,
    private clock = Date.now,
  ) {}
  get s() {
    return this.r.corpus().attention;
  }
  watch(title: string, due: number, url?: string, expected?: string) {
    if (!title.trim() || !Number.isSafeInteger(due) || due < 0) throw Error("Invalid reminder");
    if (
      url &&
      (!expected?.trim() ||
        webURL(url).protocol !== "https:" ||
        blocked({ app: "Chrome", url, title }, this.r.policy))
    )
      throw Error("Invalid site");
    const now = this.clock(),
      id = randomUUID();
    this.s.save({
      id,
      type: "watch",
      state: "open",
      title: redact(title),
      scope: id,
      kind: "watch",
      model: "Owner",
      source: "",
      refs: [],
      created: now,
      updated: now,
      due,
      history: false,
      sure: true,
      shadow: false,
      url,
      expected: expected && redact(expected),
    });
    return id;
  }
  async checkSites(
    check: (url: string, text: string, signal: AbortSignal) => Promise<boolean>,
    signal: AbortSignal,
  ) {
    for (const c of this.s.cards()) {
      if (
        c.type !== "watch" ||
        !c.url ||
        !c.expected ||
        !this.valid(c) ||
        c.due === undefined ||
        c.due > this.clock()
      )
        continue;
      const now = this.clock();
      c.due = now + 1800000;
      this.s.save(c);
      let matched = false;
      try {
        if (blocked({ app: "Chrome", url: c.url, title: c.title }, this.r.policy)) throw Error();
        matched = await check(c.url, c.expected, signal);
        c.problem = undefined;
      } catch {
        c.problem = "Could not verify the page. I’ll try again.";
      }
      if (signal.aborted) return;
      const fresh = this.s.get(c.id);
      if (!fresh || fresh.state !== "open" || fresh.due !== c.due) continue;
      c.checked = this.clock();
      if (matched) {
        c.due = undefined;
        this.s.save({
          ...c,
          id: hash("match", c.id),
          parent: c.id,
          type: "result",
          title: "Found · " + c.title,
          quote: c.expected,
          created: c.checked,
        });
      }
      this.s.save(c);
    }
  }
  private reports(id: string) {
    const db = this.r.corpus(),
      job = db.job(id);
    if (!job?.crew) return !!job;
    const m = db.crew.get(job.crew.id);
    if (!m || m.version !== job.crew.version || m.state !== "active" || m.trust === "silent") return false;
    return (
      m.reports === "bring" ||
      (!!m.condition &&
        job.receipts.some((p: { evidence: string }) =>
          p.evidence.toLowerCase().includes(m.condition.toLowerCase()),
        ))
    );
  }
  valid(c: Card) {
    const db = this.r.corpus();
    return (
      c.state === "open" &&
      (!c.job || (this.reports(c.job) && c.id === resultId(db.job(c.job)))) &&
      !c.shadow &&
      (!c.source || db.attention.current(c.source)) &&
      c.refs.every((id) => !!db.evidence(id)) &&
      (c.type !== "offer" || (!c.history && this.s.policy(c.kind, this.clock()).mode !== "off"))
    );
  }
  viewed(id: string, version: number) {
    const j = this.r.corpus().job(id);
    if (!j || j.version !== version || !["done", "failed", "unconfirmed", "pending"].includes(j.state))
      return;
    this.s.setting("viewed:" + id, String(version));
    const result = resultId(j);
    if (result && this.s.get(result)) this.close(result);
  }
  heartbeat() {
    const now = this.clock(),
      s = this.s;
    for (const c of s.cards()) {
      if (!this.valid(c) || c.type === "result" || c.type === "offer" || c.url || !c.due || c.due > now)
        continue;
      const id = hash("due", c.id, c.due);
      if (!s.get(id))
        s.save({
          id,
          type: "result",
          scope: c.scope,
          title: "Due · " + c.title,
          source: c.source,
          refs: c.refs,
          kind: "due",
          model: c.model,
          created: now,
          updated: now,
          state: "open",
          shadow: false,
          sure: true,
          history: false,
          parent: c.id,
        });
    }
    for (const j of this.r.corpus().jobs()) {
      const review = j.state === "pending" && j.crew?.automatic;
      if (
        (!review && (!["done", "unconfirmed", "failed"].includes(j.state) || !j.approval)) ||
        !this.reports(j.id)
      )
        continue;
      const id = resultId(j);
      if (
        !id ||
        s.get(id) ||
        s.setting("viewed:" + j.id) === String(j.version) ||
        j.created < Number(s.setting("since") || now)
      )
        continue;
      s.save({
        id,
        type: "result",
        scope: j.id,
        title:
          (review
            ? "Ready for approval · "
            : j.state === "done"
              ? "Verified · "
              : j.receipts.at(-1)?.needsInput
                ? "T3 needs your input · "
                : "Needs review · ") + j.summary,
        source: j.source || "",
        refs: j.source ? [j.source] : [],
        kind: "completion",
        job: j.id,
        quote: j.receipts.at(-1)?.evidence.slice(0, 600) || j.note,
        model: j.model,
        created: now,
        updated: now,
        state: "open",
        shadow: false,
        sure: true,
        history: false,
      });
    }
  }
  pick(offers = true) {
    const now = this.clock(),
      current = this.r.current(),
      state = this.r.now(),
      s = this.s;
    if (!current || state?.state !== "normal" || state.input !== "paused") return;
    for (const c of s.cards()) {
      if (!this.valid(c)) continue;
      if (c.type === "result") {
        if (c.shown !== undefined && now - c.shown >= 15000) {
          s.save({ ...c, seen: now });
          continue;
        }
        if (!c.seen && (!c.parent || s.get(c.parent)?.state === "open"))
          return { ...c, placement: "tap" as const };
        continue;
      }
      if (!offers || c.type !== "offer") continue;
      const source = this.r.corpus().evidence(c.source)!;
      const p = s.policy(c.kind, now, source.source === "screen");
      if (p.shadow || p.mode === "silent" || p.mode === "off") continue;
      const at =
        current.item === source.item ||
        current.ref === source.item ||
        current.ref === c.scope ||
        current.item === c.scope;
      if (c.reminded !== undefined && !at && !c.left) {
        c.left = true;
        s.save(c);
      }
      if (c.shown !== undefined && now - c.shown >= 15000 && c.placement === "source" && !at) {
        delete c.shown;
        s.save(c);
      }
      if (c.shown !== undefined && now - c.shown >= 15000) {
        s.respond(c, "ignored", now);
        continue;
      }
      if (c.reminded !== undefined && (!at || !c.left)) continue;
      if (at && p.value >= 0.2) return { ...c, placement: "source" as const };
      if (
        !at &&
        p.mode === "tap_ok" &&
        p.count >= 4 &&
        p.value >= 0.75 &&
        c.sure &&
        state.object.level === "sure"
      )
        return { ...c, placement: "tap" as const };
    }
  }
  visible(id: string) {
    const c = this.pick();
    if (!c || id !== c.id || c.shown !== undefined) return;
    c.shown = this.clock();
    this.s.save(c);
  }
  hidden(id: string) {
    const c = this.s.get(id);
    if (c?.state === "open" && c.shown !== undefined) {
      delete c.shown;
      this.s.save(c);
    }
  }
  close(id: string) {
    const c = this.s.get(id);
    if (!c) return;
    c.state = "closed";
    this.s.save(c);
    for (const dep of this.s.cards().filter((x) => x.parent === id)) this.s.save({ ...dep, state: "closed" });
  }
}
