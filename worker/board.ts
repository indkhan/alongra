import { checkScope, model as modelChoice, resolveModel, ModelError } from "./model-routes.js";
import { selectPlanner } from "./delegation.js";
import { CrewPanel } from "./crew-panel.js";
import { join } from "node:path";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { z } from "zod";
import { configuration, home } from "./settings.js";
import { lessons } from "./recall.js";
import { clashes } from "./dates.js";
import { Jobs, kinds, plan, privateReceipts } from "./jobs.js";
import { projectChecks, releaseInput } from "./project-checks.js";
import { WhatsApp } from "./incoming.js";
import { availableThread, threadLink } from "./handoff.js";
import { Effects, artifact, handoff } from "./effects.js";
import { reap } from "./windows.js";
import { makePlan } from "./brain.js";
import type { FocusRecord } from "./record.js";
import { blocked, localOnly, redact } from "./privacy.js";
import { put, remove } from "./vault.js";
import { webURL } from "./browser.js";
import { base32Decode } from "./totp.js";
import { hash } from "./store.js";
import { connect } from "./mcp.js";
import { Delivery } from "./delivery.js";
const input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  z.object({ type: z.literal("wheel"), delta: z.number() }),
  z.object({ type: z.enum(["key", "text"]), value: z.string().max(2048) }),
]);
export class Board {
  readonly crew: CrewPanel;
  private effects: Effects;
  private jobs: Jobs;
  private timer?: NodeJS.Timeout;
  private planning?: AbortController;
  private viewing?: string;
  private takeover?: string;
  private rendering = false;
  private closed = false;
  private started = false;
  private projects = new Map<string, string>();
  private async discover(path: string) {
    const t = await this.effects.t3.find(path);
    const allowed = (title: string) => {
      const surface = { app: "T3 Code", title, url: t.cwd };
      return !blocked(surface, this.r.policy) && !localOnly(surface, this.r.policy);
    };
    if (!allowed(t.cwd)) throw Error("Private project");
    return {
      path: t.cwd,
      project: t.project,
      tests: projectChecks(t.cwd),
      threads: t.threads
        .filter((d) => allowed(d.title) && availableThread(d))
        .slice(0, 30)
        .map((d) => ({ id: d.threadId, title: redact(d.title) })),
    };
  }
  private saveProjects() {
    this.r.corpus().attention.setting("t3-projects", JSON.stringify([...this.projects]));
    this.send({ projectRoots: [...this.projects.keys()] });
  }
  private available = new Map<string, { binding: string; tools: unknown[] }>();
  constructor(
    private r: FocusRecord,
    private send: (m: object) => void,
    private root = home,
  ) {
    this.effects = new Effects(
      root,
      r.policy,
      (m) => {
        if ("takeover" in m) {
          this.takeover = String(m.takeover);
          this.viewing = this.takeover;
        }
        this.send(m);
      },
      r,
      (path, project) => this.projects.get(path) === project,
    );
    this.projects = new Map(JSON.parse(r.corpus().attention.setting("t3-projects") || "[]"));
    this.jobs = new Jobs(r, this.effects, () => this.publish());
    this.crew = new CrewPanel(r, this.jobs, root, send);
  }
  publish(maintenance = false) {
    if (this.closed) return;
    const db = this.r.corpus();
    for (const { job, source, input } of db.stagedInputs()) {
      const j = db.job(job);
      if (
        j &&
        !j.stopped &&
        db.media(source) &&
        ((j.state === "executing" && j.intent === input.attempt) ||
          j.receipts.some((p: { key: string; pending?: boolean }) => p.key === input.attempt && p.pending))
      )
        continue;
      try {
        releaseInput(input);
        db.releasedInput(input.attempt);
      } catch {
        if (!maintenance) this.send({ notice: "Check the modified T3 input folder before removing it." });
      }
    }
    const forgotten = db.forgottenJobs();
    if (maintenance && !forgotten.length) return;
    for (const { id, files } of forgotten) {
      this.jobs.discard(id);
      try {
        for (const file of files) {
          const path = artifact(this.root, id, file.name);
          if (!existsSync(path)) continue;
          if (hash(readFileSync(path, "utf8")) === file.digest) unlinkSync(path);
          else this.send({ notice: "Kept a file you edited after Alongra created it." });
        }
        db.cleaned(id);
      } catch {
        this.send({ notice: "Cleanup of a forgotten task is still pending." });
      }
    }
    const scopes = [
      ...new Set(
        db
          .latest("owner")
          .map((id) => db.evidence(id)!)
          .filter((d) => d.pageName === "lessons")
          .map((d) => d.scope),
      ),
    ];
    const jobs = this.jobs.list().map((j) => {
      if (j.state !== "pending") return j;
      const overlaps = clashes(db, j.request, new Date(j.created));
      return overlaps.length
        ? { ...j, overlaps: overlaps.slice(0, 3).map((d) => ({ title: d.title, start: d.when!.start })) }
        : j;
    });
    this.send({
      jobs,
      lessonScopes: scopes,
      projectRoots: [...this.projects.keys()],
      media: db.recentMedia().map(({ id, title, ts, extension }) => ({ id, title, ts, extension })),
    });
  }
  async start() {
    if (this.closed || this.started) return;
    this.started = true;
    this.send({ workServers: Object.keys(configuration().servers) });
    await reap(join(this.root, "leases")).catch(() =>
      this.send({ notice: "An old agent session still needs cleanup." }),
    );
    if (this.closed) return;
    await this.jobs.recover();
    this.crew.publish(true);
    this.crew.poll();
    this.publish();
    if (!this.closed)
      this.timer = setInterval(() => {
        this.publish(true);
        this.crew.poll();
        void this.jobs.tick().catch(() => this.send({ notice: "Check the task board." }));
      }, 1000);
  }
  async close() {
    this.closed = true;
    this.crew.close();
    clearInterval(this.timer);
    this.planning?.abort();
    await this.jobs.close();
    await this.effects.close();
  }
  async handle(m: Record<string, unknown>) {
    try {
      const id = String(m.id);
      switch (m.op) {
        case "openT3": {
          const j = this.jobs.get(id),
            index = z.number().int().nonnegative().parse(m.index);
          const receipt = j.receipts[index];
          if (j.steps[index]?.kind !== "t3" || !receipt?.ref) throw Error();
          const link = threadLink(receipt.t3Link, JSON.parse(receipt.ref).thread);
          if (!link) throw Error();
          this.send({ openT3: link });
          break;
        }
        case "reveal": {
          const j = this.jobs.get(id),
            i = z.number().int().nonnegative().parse(m.index);
          const s = j.steps[i],
            proof = j.receipts[i];
          if (
            j.state !== "done" ||
            !s ||
            !proof?.undo ||
            !proof.ref ||
            artifact(this.root, id, s.target) !== proof.ref
          )
            throw Error();
          this.send({ reveal: proof.ref });
          break;
        }
        case "discover": {
          const server = z.string().parse(m.server);
          const config = configuration().servers[server];
          if (!config) throw Error();
          const reader = await connect(config, AbortSignal.timeout(30000));
          try {
            this.available.set(server, { binding: hash(config), tools: reader.tools });
            this.send({ workStatus: reader.tools.length + " read tools available from " + server });
          } finally {
            reader.close();
          }
          break;
        }
        case "plan": {
          this.planning?.abort();
          const request = z.string().trim().min(1).max(4096).parse(m.request);
          const controller = (this.planning = new AbortController());
          const models = configuration().models;
          let model = m.model === undefined ? resolveModel(models, "planning") : modelChoice.parse(m.model);
          if (
            m.model === undefined &&
            !m.direct &&
            !m.host &&
            !m.offer &&
            !m.prior &&
            !m.lessonScope &&
            !m.pin &&
            !m.attachment &&
            this.r.corpus().crew.members().length
          ) {
            this.send({ planning: true, workStatus: "Checking active work…" });
            if (await this.crew.route(redact(request), controller.signal)) {
              this.send({ planning: false, workStatus: "" });
              return;
            }
          }
          const pin = m.pin ? this.r.pinned() : undefined;
          if (m.pin && !pin) throw Error();
          const prior = m.prior ? this.jobs.get(String(m.prior)) : undefined;
          if (prior?.crew) throw Error("Continue through the owner");
          if (prior?.intent) throw Error("Verify outstanding action first");
          const offer = m.offer ? this.r.corpus().attention.get(String(m.offer)) : undefined;
          if (
            m.offer &&
            (!offer ||
              offer.updated !== m.updated ||
              offer.type !== "offer" ||
              !new Delivery(this.r).valid(offer))
          )
            throw Error();
          const selected = z.string().optional().parse(m.attachment);
          if (selected && (pin || offer || prior || !this.r.corpus().media(selected)))
            throw new ModelError("Choose one current attachment without another source.");
          const source = selected ?? offer?.source ?? prior?.source ?? pin?.id;
          if (m.keep) {
            if (!offer?.draft || !source) throw Error();
            const j = this.jobs.propose(
              offer.title,
              offer.model,
              {
                summary: offer.title,
                steps: [{ kind: "file", target: "draft.txt", value: offer.draft, check: "" }],
              },
              source,
              offer.id,
            );
            this.jobs.approve(j.id, j.version);
            this.r.corpus().attention.respond(offer, "accepted", Date.now());
            await this.jobs.tick();
            break;
          }
          const applied = lessons(
            this.r.corpus(),
            z
              .string()
              .max(120)
              .parse(m.lessonScope ?? ""),
          );
          if (
            prior?.lessons?.length &&
            !prior.lessons.every((id: string) => applied.some((d) => d.id === id))
          )
            throw Error("Reattach the original lesson scope");
          if (m.lessonScope && !applied.length) throw Error("Unknown lesson scope");
          const refs = [...(source ? [source] : []), ...(offer?.refs ?? []), ...(prior?.lessons ?? [])];
          if (prior?.source) refs.push(prior.source);
          if (prior?.offerId) refs.push(...(this.r.corpus().attention.get(prior.offerId)?.refs ?? []));
          const restricted =
            !!pin?.localOnly ||
            (!!prior && privateReceipts(prior, this.r.policy)) ||
            applied.some((d) => d.localOnly) ||
            refs.some((id) => this.r.corpus().evidence(id)?.localOnly !== false);
          if (m.direct && plan.parse(m.direct).steps.some((s) => s.kind === "report"))
            checkScope(model, restricted);
          const projects =
            applied.length || restricted
              ? []
              : (
                  await Promise.all(
                    [...this.projects].map(async ([path, id]) => {
                      const p = await this.discover(path).catch(() => undefined);
                      return p?.project === id ? [p] : [];
                    }),
                  )
                ).flat();
          controller.signal.throwIfAborted();
          const originals = [...new Set(refs)].flatMap((id) => this.r.corpus().media(id) ?? []);
          const context = {
            standingPreferences: applied.length
              ? { scope: m.lessonScope, preferences: applied.map((d) => d.text) }
              : undefined,
            projects: projects.length
              ? projects.map((p) => ({ ...p, tests: p.tests.map((t) => t.name) }))
              : undefined,
            originals: originals.length
              ? originals.map(({ extension, title, ts }, i) => ({ number: i + 1, extension, title, ts }))
              : undefined,
            connected:
              applied.length || !this.available.size
                ? undefined
                : [...this.available].map(([server, v]) => ({ server, tools: v.tools })),
            source: source ? this.r.corpus().evidence(source)?.text.slice(0, 3000) : undefined,
            prior: prior?.receipts.map(({ verified, evidence }) => ({ verified, evidence })),
            evidence: offer?.refs.slice(1, 6).map((id) => this.r.corpus().evidence(id)?.text.slice(0, 600)),
            selection: pin?.selection,
          };
          this.send({ planning: true, workStatus: "Preparing a plan…" });
          const available = kinds.filter(
            (k) =>
              (!applied.length || k === "file" || k === "report") &&
              (!k.startsWith("host-") || m.host === true) &&
              (k !== "mcp" || this.available.size > 0) &&
              (k !== "t3" || !!projects.length),
          );
          let delegation;
          if (!m.direct) {
            const choice = await selectPlanner(
              models,
              m.model,
              restricted,
              request,
              available,
              controller.signal,
            );
            model = choice.chosen;
            delegation = choice.delegation;
          }
          const proposal = m.direct
            ? plan.parse(m.direct)
            : await makePlan(model, redact(request), context, controller.signal, available);
          controller.signal.throwIfAborted();
          if (this.closed) return;
          for (const s of proposal.steps) {
            if (!available.includes(s.kind)) throw Error("Tool outside scope");
            if (s.kind === "t3") {
              const spec = JSON.parse(s.value);
              const p = projects.find((x) => x.path === s.target && x.project === spec.project);
              if (
                !p ||
                this.projects.get(p.path) !== p.project ||
                (spec.thread && !p.threads.some((t) => t.id === spec.thread))
              )
                throw Error("Project mismatch");
              const test = p.tests.find((t) => t.name === spec.test);
              if (spec.test && !test) throw Error("Unknown project check");
              if (spec.media) throw Error("Unknown input");
              const { original, ...rest } = spec;
              const media =
                original === undefined
                  ? undefined
                  : originals[z.number().int().positive().parse(original) - 1];
              if ((original !== undefined && !media) || (selected && !media))
                throw new ModelError("Review which original to send to T3.");
              if ((test || media) && (!spec.output || !s.check.trim() || !test))
                throw new ModelError(
                  "Choose a project test, output file and expected new text to verify the handoff.",
                );
              s.value = JSON.stringify(handoff.parse({ ...rest, media: media?.id, test }));
            }
            if (s.kind === "mcp") {
              const info = this.available.get(s.target);
              if (!info) throw Error("Choose a connection first");
              const spec = z
                .object({ tool: z.string(), args: z.record(z.string(), z.unknown()) })
                .parse(JSON.parse(s.value));
              s.value = JSON.stringify({ ...spec, binding: info.binding });
            }
          }
          if (process.argv.includes("--desktop-replay") && proposal.steps.some((s) => s.kind !== "file"))
            throw Error("Replay only allows workspace files");
          if (redact(JSON.stringify(proposal).replaceAll("[redacted]", "")).includes("[redacted]"))
            throw Error("Sensitive proposal");
          if (offer) {
            const fresh = this.r.corpus().attention.get(offer.id);
            if (!fresh || fresh.updated !== offer.updated || !new Delivery(this.r).valid(fresh))
              throw Error();
          }
          this.jobs.propose(
            request,
            m.direct && !proposal.steps.some((s) => s.kind === "report") ? "Owner" : model,
            proposal,
            source,
            offer?.id ?? prior?.offerId,
            applied.map((d) => d.id),
            undefined,
            undefined,
            delegation,
          );
          if (offer)
            this.r
              .corpus()
              .attention.respond(offer, request === offer.title ? "accepted" : "edited", Date.now());
          this.send({ planning: false, workStatus: "" });
          break;
        }
        case "stopPlan":
          this.planning?.abort();
          this.send({ planning: false, workStatus: "" });
          break;
        case "approve":
          this.jobs.approve(
            id,
            z.number().int().parse(m.version),
            z.number().int().parse(m.due),
            z.string().optional().parse(m.business),
          );
          await this.jobs.tick();
          break;
        case "stop":
          this.jobs.cancel(id);
          break;
        case "pause":
          this.jobs.pause(id);
          break;
        case "resume":
          this.effects.handBack(id);
          this.takeover = undefined;
          this.jobs.resume(id);
          break;
        case "review":
          await this.jobs.reconcile(id);
          break;
        case "undo":
          await this.jobs.undo(id);
          break;
        case "recentMedia": {
          const reader = new WhatsApp(this.r, join(this.root, "whatsapp"), "linked");
          await reader.recent(AbortSignal.timeout(30000));
          this.publish();
          this.send({ workStatus: "Recent WhatsApp attachments checked." });
          break;
        }
        case "removeProject": {
          this.projects.delete(z.string().parse(m.path));
          this.saveProjects();
          break;
        }
        case "projects": {
          const p = await this.discover(z.string().parse(m.path)).catch(() => {
            throw new ModelError(
              "Choose the exact Git root of an active T3 project and check that T3 Code is running.",
            );
          });
          this.projects.set(p.path, p.project);
          this.saveProjects();
          this.send({
            repo: p.path,
            project: p.project,
            threads: p.threads,
            checks: p.tests.map((t) => t.name),
          });
          break;
        }
        case "vault": {
          const u = webURL(z.string().parse(m.site));
          if (u.protocol !== "https:") throw Error();
          if (m.remove) remove(u.origin);
          else {
            const username = z.string().min(1).parse(m.username),
              password = z.string().min(1).parse(m.password),
              totp = z.string().parse(m.totp) || undefined;
            if (totp && !base32Decode(totp).length) throw Error();
            put({ origin: u.origin, username, password, totp });
          }
          this.send({ workStatus: m.remove ? "Login removed." : "Saved in Windows Credential Manager." });
          break;
        }
        case "view":
          this.viewing = m.id ? id : undefined;
          break;
        case "frame": {
          if (this.viewing !== id || this.rendering) return;
          this.rendering = true;
          try {
            const frame = await this.effects.frame(id);
            if (frame && id === this.viewing) this.send({ frameData: frame, id });
          } finally {
            this.rendering = false;
          }
          break;
        }
        case "input": {
          if (this.viewing !== id || !(this.jobs.get(id).state === "paused" || this.takeover === id)) return;
          await this.effects.input(id, input.parse(m.input));
          break;
        }
        default:
          this.publish();
      }
    } catch (error) {
      if (!this.closed)
        this.send({
          planning: false,
          workStatus:
            error instanceof ModelError
              ? error.message
              : "Could not complete this step. Check the target, permissions and plan.",
        });
    }
  }
}
