import { remote } from "./model-routes.js";
import type { Ownership } from "./crew-store.js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { FocusRecord } from "./record.js";
import { hash } from "./store.js";
import { blocked, localOnly, redact, type Policy } from "./privacy.js";

export const kinds = [
  "file",
  "report",
  "mcp",
  "site",
  "click",
  "fill",
  "login",
  "terminal",
  "host-terminal",
  "computer",
  "host-screen",
  "t3",
] as const;
export const step = z.strictObject({
  kind: z.enum(kinds),
  target: z.string().trim().min(1).max(2048),
  value: z.string().max(16000),
  check: z.string().max(500),
});
export const plan = z.strictObject({
  summary: z.string().trim().min(1).max(300),
  steps: z.array(step).min(1),
});
export type Step = z.infer<typeof step>;
export type Plan = z.infer<typeof plan>;
export type Grant =
  "workspace" | "browser" | "computer" | "terminal" | "host-screen" | "host-terminal" | "t3" | "mcp";
export function grant(s: Step): Grant {
  switch (s.kind) {
    case "file":
    case "report":
      return "workspace";
    case "site":
    case "click":
    case "fill":
    case "login":
      return "browser";
    default:
      return s.kind;
  }
}
export function delegate(parent: Grant[], requested: Grant[]) {
  if (requested.some((g) => !parent.includes(g))) throw Error("Grant escalation");
  return [...new Set(requested)];
}
type State =
  | "pending"
  | "scheduled"
  | "executing"
  | "paused"
  | "unconfirmed"
  | "failed"
  | "done"
  | "cancelled"
  | "undone"
  | "undoing";
export type Proof = {
  pending?: boolean;
  needsInput?: boolean;
  t3Link?: string;
  evidence: string;
  verified: boolean;
  undo?: string;
  ref?: string;
  localOnly?: boolean;
};
export type Job = Plan & {
  id: string;
  model: string;
  delegation?: { by: string; reason: string };
  request: string;
  version: number;
  state: State;
  stopped?: boolean;
  hold?: boolean;
  due: number;
  source?: string;
  offerId?: string;
  crew?: Ownership;
  business?: string;
  lessons?: string[];
  grants: Grant[];
  approval?: string;
  intent?: string;
  receipts: (Proof & { key: string; at: number })[];
  note?: string;
  created: number;
};
// Preserve the restriction at capture, then also apply today's policy to older jobs.
export function privateReceipts(j: Pick<Job, "steps" | "receipts">, policy: Policy) {
  return j.receipts.some((receipt, i) => {
    const s = j.steps[i];
    if (receipt.localOnly || !s) return true;
    if (s.kind === "mcp") {
      try {
        const title = z.string().min(1).parse(JSON.parse(s.value).tool);
        const surface = { app: "MCP/" + s.target, title };
        return blocked(surface, policy) || localOnly(surface, policy);
      } catch {
        return true;
      }
    }
    if (grant(s) === "browser") {
      const title = s.kind === "site" || s.kind === "click" ? receipt.evidence.split("\n", 1)[0]! : "";
      const surface = { app: "Chrome", title, url: s.target };
      return blocked(surface, policy) || localOnly(surface, policy);
    }
    return false;
  });
}
export interface Executor {
  run(job: Job, action: Step, signal: AbortSignal): Promise<Proof>;
  reconcile(job: Job, action: Step): Promise<Proof | undefined>;
  undo(job: Job): Promise<void>;
  release(id: string): Promise<void>;
}
export const scope = (j: Job) =>
  hash(
    j.id,
    j.request,
    j.model,
    ...(j.delegation ? [j.delegation] : []),
    j.source,
    j.summary,
    j.steps,
    j.grants,
    j.due,
    ...(j.crew ? [j.crew, j.business] : []),
    ...(j.lessons ?? []),
    ...(j.offerId ? [j.offerId] : []),
  );
export const keyFor = (j: Job) => hash(scope(j), j.receipts.length);
export class Jobs {
  private checking = new Set<string>();
  private nextCheck = 0;
  private active = new Map<string, AbortController>();
  private closed = false;
  constructor(
    private record: FocusRecord,
    private env: Executor,
    private changed: () => void = () => {},
    private clock = Date.now,
  ) {}
  list(): Job[] {
    return this.record.corpus().jobs();
  }
  get(id: string) {
    const j: Job | undefined = this.record.corpus().job(id);
    if (!j) throw Error("Unknown job");
    return j;
  }
  private update(j: Job, state: State, note?: string) {
    j.state = state;
    j.note = note;
    j.version++;
    this.record.corpus().saveJob(j);
    this.changed();
    return j;
  }
  private valid(j: Job) {
    for (const step of j.steps) {
      if (step.kind !== "t3") continue;
      const { media } = JSON.parse(step.value);
      if (!media) continue;
      const db = this.record.corpus();
      const refs = j.offerId ? db.attention.get(j.offerId)?.refs : [];
      if ((media !== j.source && !refs?.includes(media)) || !db.media(media)) return false;
    }
    if (remote(j.model) && j.steps.some((step) => step.kind === "report")) {
      if (privateReceipts(j, this.record.policy)) return false;
      const db = this.record.corpus();
      const refs = [
        ...(j.source ? [j.source] : []),
        ...(j.crew?.refs ?? []),
        ...(j.lessons ?? []),
        ...(j.offerId ? (db.attention.get(j.offerId)?.refs ?? []) : []),
      ];
      if (refs.some((id) => db.evidence(id)?.localOnly !== false)) return false;
    }
    if (j.crew) {
      const db = this.record.corpus(),
        o = j.crew,
        m = db.crew.get(o.id);
      if (
        !m ||
        !db.crew.current(o, this.clock()) ||
        j.steps.some(
          (s) =>
            s.kind === "mcp" &&
            (!m.connector || s.target !== m.connector || JSON.parse(s.value).binding !== m.binding),
        ) ||
        (o.procedure &&
          !db.crew
            .procedures()
            .some(
              (p) =>
                p.id === o.procedure &&
                (p.workspaceOnly === false || j.grants.every((g) => g === "workspace")),
            )) ||
        j.steps.some((s) => !m.tools.some((t) => t === s.kind))
      )
        return false;
      for (const id of o.refs) {
        const d = db.evidence(id);
        if (
          !d ||
          d.source !== m.source ||
          !db.attention.current(id) ||
          ((d.localOnly || d.expires || d.source === "screen") && j.grants.some((g) => g !== "workspace"))
        )
          return false;
      }
    }
    if (
      j.lessons?.length &&
      (!j.grants.every((g) => g === "workspace") ||
        !j.lessons.every((id) => this.record.corpus().attention.current(id)))
    )
      return false;
    if (!j.source) return true;
    const db = this.record.corpus(),
      d = db.evidence(j.source);
    if (j.offerId) {
      const c = db.attention.get(j.offerId);
      if (!c || c.source !== j.source || !c.refs.every((ref) => !!db.evidence(ref))) return false;
      if (
        c.refs.some((ref) => {
          const e = db.evidence(ref)!;
          return e.localOnly || e.expires || e.source === "screen";
        }) &&
        j.grants.some((g) => g !== "workspace")
      )
        return false;
    }
    return (
      !!d &&
      db.latest().includes(j.source) &&
      (!(d.localOnly || d.expires || d.source === "screen") || j.grants.every((g) => g === "workspace"))
    );
  }
  propose(
    request: string,
    model: string,
    input: unknown,
    source?: string,
    offerId?: string,
    lessons?: string[],
    crew?: Ownership,
    revision?: Job,
    delegation?: Job["delegation"],
  ) {
    if (revision) {
      const current = this.get(revision.id);
      if (
        !crew ||
        current.crew?.id !== crew.id ||
        current.crew.key !== crew.key ||
        current.version !== revision.version ||
        current.state !== "pending" ||
        current.crew.version !== crew.version ||
        current.crew.until !== crew.until ||
        crew.automatic
      )
        throw Error("Stale correction");
    }
    const p = plan.parse(input);
    for (const step of p.steps) if (step.kind === "file") step.check = "Exact contents";
    const grants = [...new Set(p.steps.map(grant))];
    const j: Job = {
      ...p,
      id: revision?.id ?? randomUUID(),
      request: redact(request),
      delegation,
      model,
      source,
      offerId,
      lessons,
      crew,
      grants,
      version: revision?.version ?? 0,
      created: revision?.created ?? this.clock(),
      due: 0,
      receipts: [],
      state: "pending",
    };
    if (!this.valid(j)) throw Error("Source restricted or changed");
    return this.update(j, "pending");
  }
  approve(id: string, version: number, due = 0, business?: string) {
    const j = this.get(id);
    if (
      j.version !== version ||
      j.state !== "pending" ||
      !this.valid(j) ||
      !Number.isSafeInteger(due) ||
      due < 0
    )
      throw Error("Review again");
    if (j.grants.includes("host-screen") && (due || j.steps.length !== 1))
      throw Error("Host screen requires live approval");
    if (j.crew && j.steps.some((s) => s.kind === "click")) {
      if (!business?.trim() || business.length > 300)
        throw Error("Destination and business identity required");
      j.business = hash(business.trim().toLowerCase().replace(/\s+/gu, " "));
    }
    j.due = due;
    j.approval = scope(j);
    return this.update(j, "scheduled");
  }
  cancel(id: string) {
    const j = this.get(id);
    if (j.state === "unconfirmed" && j.receipts.at(-1)?.pending) {
      j.stopped = true;
      j.receipts.at(-1)!.pending = false;
      this.update(j, "cancelled", "Stopped tracking. Work already sent to T3 may continue there.");
      return;
    }
    if (!["pending", "scheduled", "executing", "paused"].includes(j.state)) return;
    this.active.get(id)?.abort();
    j.stopped = true;
    this.update(
      j,
      j.intent ? "unconfirmed" : "cancelled",
      j.intent ? "Stopped during an action. Check its destination." : undefined,
    );
    void this.env.release(id);
  }
  pause(id: string) {
    const j = this.get(id);
    if (j.grants.includes("host-screen")) return this.cancel(id);
    j.hold = true;
    if (j.state === "scheduled") this.update(j, "paused");
    else if (j.state === "executing") this.update(j, "executing", "Pause after current action");
  }
  resume(id: string) {
    const j = this.get(id);
    if (j.state === "executing" && j.hold && !j.stopped) {
      j.hold = false;
      this.update(j, "executing");
      return;
    }
    if (j.state === "paused" && this.valid(j) && !j.stopped) {
      j.hold = false;
      if (j.receipts.length === j.steps.length) {
        this.update(j, "done");
        void this.env.release(id);
      } else this.update(j, "scheduled");
    }
  }
  private finish(j: Job, p: Proof) {
    if (!j.intent || j.intent !== keyFor(j)) throw Error("Intent mismatch");
    j.receipts.push({ ...p, evidence: redact(p.evidence).slice(0, 8000), key: j.intent, at: this.clock() });
    delete j.intent;
    const done = j.receipts.length === j.steps.length;
    this.update(
      j,
      !p.verified ? "unconfirmed" : j.stopped ? "cancelled" : j.hold ? "paused" : done ? "done" : "scheduled",
      j.stopped ? "Action confirmed after Stop. Remaining work cancelled." : undefined,
    );
  }
  discard(id: string) {
    this.active.get(id)?.abort();
    void this.env.release(id);
  }
  enforce() {
    for (const j of this.list())
      if (j.crew && ["pending", "scheduled", "executing", "paused"].includes(j.state) && !this.valid(j))
        this.cancel(j.id);
  }
  async tick() {
    if (this.closed) return;
    if (this.clock() >= this.nextCheck) {
      this.nextCheck = this.clock() + 15000;
      for (const id of this.record.corpus().pendingHandoffs())
        await this.reconcile(id).catch(() => undefined);
    }
    await Promise.all(
      this.record
        .corpus()
        .dueJobs(this.clock())
        .filter((id) => !this.active.has(id))
        .map((id) => this.drive(id)),
    );
  }
  private async drive(id: string) {
    const controller = new AbortController();
    this.active.set(id, controller);
    try {
      while (!this.closed && !controller.signal.aborted) {
        const j = this.get(id);
        if (j.state !== "scheduled" || j.due > this.clock()) break;
        const action = j.steps[j.receipts.length];
        if (
          j.stopped ||
          !action ||
          !this.valid(j) ||
          scope(j) !== j.approval ||
          !j.grants.includes(grant(action))
        ) {
          this.update(j, "failed", "Scope or source changed. Review a new plan.");
          break;
        }
        if (
          j.crew &&
          action.kind === "click" &&
          (!j.business || !this.record.corpus().crew.reserve(hash("business", j.business), j.id, keyFor(j)))
        ) {
          this.update(j, "failed", "This action was already claimed. Check the original receipt.");
          break;
        }
        j.intent = keyFor(j);
        this.update(j, "executing");
        try {
          const proof = await this.env.run(structuredClone(j), action, controller.signal);
          if (this.closed || controller.signal.aborted) break;
          const fresh = this.get(id);
          if (fresh.state === "executing" && fresh.intent === j.intent) this.finish(fresh, proof);
        } catch {
          if (!this.closed && !controller.signal.aborted && this.list().some((item) => item.id === id)) {
            const fresh = this.get(id);
            if (fresh.state === "executing")
              this.update(fresh, "unconfirmed", "No verified result. Check before retrying.");
          }
          break;
        }
      }
    } finally {
      this.active.delete(id);
      if (this.closed || this.list().find((j) => j.id === id)?.state !== "paused") await this.env.release(id);
    }
  }
  async reconcile(id: string) {
    if (this.checking.has(id) || this.closed) return;
    this.checking.add(id);
    try {
      await this.inspect(id);
    } finally {
      this.checking.delete(id);
    }
  }
  private async inspect(id: string) {
    const j = this.get(id),
      action = j.steps[j.receipts.length];
    const previous = j.steps[j.receipts.length - 1];
    if (j.state === "unconfirmed" && !j.intent && previous?.kind === "t3" && j.receipts.at(-1)?.ref) {
      if (!this.valid(j) || scope(j) !== j.approval) throw Error("Scope changed");
      const proof = await this.env.reconcile(j, previous);
      if (proof && !this.closed && this.get(id).version === j.version && this.valid(j)) {
        const last = j.receipts.at(-1)!;
        if (
          proof.pending &&
          last.pending &&
          last.evidence === redact(proof.evidence) &&
          last.t3Link === proof.t3Link
        )
          return;
        last.pending = proof.pending;
        last.needsInput = proof.needsInput;
        last.t3Link = proof.t3Link ?? last.t3Link;
        last.evidence = redact(proof.evidence).slice(0, 8000);
        last.ref = proof.ref;
        last.verified = proof.verified;
        this.update(
          j,
          !proof.verified
            ? "unconfirmed"
            : j.stopped
              ? "cancelled"
              : j.hold
                ? "paused"
                : action
                  ? "scheduled"
                  : "done",
          proof.verified
            ? undefined
            : proof.needsInput
              ? "T3 needs your input"
              : proof.pending
                ? "Waiting for T3"
                : "Inspect the checks before accepting the result.",
        );
      }
      return;
    }
    if (!action || !j.intent || !["executing", "unconfirmed"].includes(j.state) || this.active.has(id))
      return;
    const proof = await this.env.reconcile(j, action).catch(() => undefined);
    if (proof?.verified || proof?.ref) this.finish(j, proof);
    else this.update(j, "unconfirmed", "Interrupted. No action was repeated.");
  }
  async recover() {
    for (const j of this.list()) {
      if (j.state === "executing") await this.reconcile(j.id);
      else if (j.state === "undoing") this.update(j, "unconfirmed", "Undo interrupted. Check the file.");
      else if (["scheduled", "paused"].includes(j.state) && j.grants.includes("host-screen"))
        this.cancel(j.id);
    }
  }
  async undo(id: string) {
    const j = this.get(id);
    if (j.state !== "done" || !j.receipts.every((p) => p.undo)) throw Error("No safe undo");
    this.update(j, "undoing");
    try {
      await this.env.undo(j);
      this.update(j, "undone");
    } catch {
      this.update(j, "unconfirmed", "Could not safely undo. Inspect the files.");
    }
  }
  async close() {
    this.closed = true;
    for (const [id, c] of this.active) {
      c.abort();
      await this.env.release(id);
    }
  }
}
