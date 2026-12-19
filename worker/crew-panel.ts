import { ModelError, remote } from "./model-routes.js";
import { z } from "zod";
import type { FocusRecord } from "./record.js";
import type { Jobs } from "./jobs.js";
import { Crew, decide } from "./crew.js";
import { definition } from "./crew-store.js";
import { learnProcedure, projectCrew } from "./procedures.js";
import { preview } from "./schedule.js";
import { configuration } from "./settings.js";
import { redact } from "./privacy.js";

export async function suggestSetup(text: string, sources: string[], signal: AbortSignal) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
  const schema = z.object({
    repeat: z.enum(["On request", "Every weekday", "Every day", ...days]),
    time: z.string(),
    quiet: z.boolean(),
    name: z.string().min(1).max(56),
    source: z.string(),
    trigger: z.string().max(600),
  });
  const draft = await decide(
    schema,
    "Extract explicit settings. Use HH:mm. Default to On request and empty fields.",
    { instruction: redact(text), sources },
    signal,
  );
  if (!sources.includes(draft.source)) draft.source = "";
  if (!draft.source) draft.trigger = "";
  const day = days.findIndex((d) => d === draft.repeat) + 1;
  const explicit =
    /^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time) &&
    text.includes(draft.time) &&
    text.toLowerCase().includes(draft.repeat.toLowerCase());
  return {
    ...draft,
    day: day || 1,
    cadence: !explicit
      ? "manual"
      : day
        ? "weekly"
        : draft.repeat === "Every weekday"
          ? "weekday"
          : draft.repeat === "Every day"
            ? "daily"
            : "manual",
  };
}
export class CrewPanel {
  readonly engine: Crew;
  private abort = new AbortController();
  private last = "";
  private next = 0;
  constructor(
    private r: FocusRecord,
    private jobs: Jobs,
    private root: string,
    private send: (m: object) => void,
  ) {
    this.engine = new Crew(r, jobs, () => this.publish());
  }
  close() {
    this.abort.abort();
    this.engine.close();
  }
  poll() {
    if (Date.now() < this.next) return;
    this.next = Date.now() + 10000;
    void this.engine
      .tick((m) => !!(m.model || configuration().models.crew))
      .then(() => this.publish())
      .catch(() => {});
  }
  publish(force = false) {
    if (this.abort.signal.aborted) return;
    const s = this.engine.store;
    const members = s.members().map((m) => ({ ...m, runs: s.recent(m.id) }));
    const procedures = s.procedures();
    const state = JSON.stringify([members, procedures, s.removed()]);
    if (!force && state === this.last) return;
    projectCrew(this.r, this.root);
    this.last = state;
    this.send({
      crew: { members, procedures, sources: s.sources(), connectors: Object.keys(configuration().servers) },
    });
  }
  async route(request: string, signal: AbortSignal) {
    const members = this.engine.store.members().filter((m) => m.state === "active");
    if (!members.length) return false;
    const active = this.jobs
      .list()
      .filter(
        (j) => j.crew && ["pending", "scheduled", "executing", "paused", "unconfirmed"].includes(j.state),
      );
    const exact = active.find((j) => j.request === request);
    if (exact) {
      this.send({ showCrew: exact.crew!.id });
      return true;
    }
    const direct = members
      .sort((a, b) => b.name.length - a.name.length)
      .find((m) => request.toLowerCase().startsWith("@" + m.name.toLowerCase() + " "));
    let owner = direct;
    if (!owner) {
      const model = configuration().models.orchestrator;
      const candidates = active.filter((j) => !remote(model) || !j.crew?.refs.length);
      const choice = await decide(
        z.object({ member: z.number().int(), existing: z.number().int() }),
        "Choose a Crew member only for a clear match. Reuse an existing job only for the same outcome. Use 1-based indices, zero for none.",
        {
          request,
          people: members.map((m) => [m.name, m.instruction]),
          existing: candidates.map((j) => j.request),
        },
        signal,
        model,
      );
      signal.throwIfAborted();
      const found = candidates[choice.existing - 1];
      if (found) {
        const current = this.jobs.get(found.id);
        if (current.version !== found.version) throw Error("Active job changed");
        this.send({
          showCrew: found.crew!.id,
          followUp: request,
          prior: found.state === "pending" ? found.id : undefined,
          crewStatus:
            found.state === "pending"
              ? "Review this update to the pending plan."
              : "This job is already underway. Review it before starting another plan.",
        });
        return true;
      }
      owner = members[choice.member - 1];
    }
    if (!owner) return false;
    const job = await this.engine.direct(
      owner,
      direct ? request.slice(owner.name.length + 2) : request,
      undefined,
      signal,
    );
    signal.throwIfAborted();
    if (!job) throw Error("Owner changed");
    this.send({ showCrew: owner.id });
    return true;
  }
  async handle(q: Record<string, unknown>) {
    const c = this.engine;
    try {
      const op = q.op;
      if (op === "list") {
        this.publish(true);
        return;
      }
      if (op === "suggest") {
        const draft = await suggestSetup(
          z.string().trim().min(1).max(3000).parse(q.text),
          c.store.sources(),
          this.abort.signal,
        );
        this.send({ suggestion: draft, revision: q.revision });
        return;
      }
      if (op === "preview") {
        const d = definition.parse(q.definition);
        this.send({
          crewPreview: {
            revision: q.revision,
            next: d.schedule ? preview(d.schedule, Date.now()) : undefined,
            definition: d,
          },
        });
        return;
      }
      if (op === "save") {
        const m = c.save(q.definition, q.id ? String(q.id) : undefined, Number(q.version));
        this.send({ showCrew: m.id });
        return;
      }
      if (op === "forgetSkill") {
        c.store.removeProcedure(String(q.id));
        this.publish(true);
        return;
      }
      if (op === "example") {
        const p = await learnProcedure(this.r, this.abort.signal, String(q.id));
        if (!p) throw Error();
        this.publish(true);
        this.send({ draftCrew: p.id });
        return;
      }
      const m = c.member(String(q.id), z.number().int().parse(q.version));
      if (op === "rehearse") {
        const trial = await c.rehearse(m);
        this.send({ trial: { ...trial, id: m.id, version: m.version } });
        return;
      }
      if (op === "rewrite") {
        const correction = redact(z.string().trim().min(1).max(1000).parse(q.text));
        const result = await decide(
          z.object({ trigger: z.string().min(1).max(600) }),
          "Rewrite this trigger with the owner's correction. Preserve exclusions.",
          { trigger: m.trigger, correction },
          this.abort.signal,
          m.model ?? configuration().models.crew,
        );
        this.send({ rewrite: { id: m.id, version: m.version, trigger: redact(result.trigger) } });
        return;
      }
      if (op === "arm") c.save(m, m.id, m.version, "active", true);
      else if (op === "state")
        c.save(m, m.id, m.version, z.enum(["active", "paused", "retired"]).parse(q.state));
      else if (op === "wake") c.wake(m, Number(q.at), String(q.reason ?? ""));
      else if (op === "direct") {
        const j = await c.direct(
          m,
          z.string().parse(q.text),
          q.prior ? this.jobs.get(String(q.prior)) : undefined,
        );
        if (!j) throw Error();
        this.send({ showCrew: m.id, crewStatus: "Plan ready in Tasks." });
      }
      this.publish(true);
    } catch (error) {
      if (!this.abort.signal.aborted)
        this.send({
          crewStatus:
            error instanceof ModelError
              ? error.message
              : "Could not finish. Check the current instructions, source, model and tools.",
        });
    }
  }
}
