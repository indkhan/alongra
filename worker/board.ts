import { checkScope, model as modelChoice, resolveModel, ModelError } from "./model-routes.js";
import { CrewPanel } from "./crew-panel.js";
import { join } from "node:path";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { z } from "zod";
import { configuration, home } from "./settings.js";
import { lessons } from "./recall.js";
import { clashes } from "./dates.js";
import { Jobs, kinds, plan, privateReceipts } from "./jobs.js";
import { Effects, artifact } from "./effects.js";
import { reap } from "./windows.js";
import { makePlan } from "./brain.js";
import type { FocusRecord } from "./record.js";
import { redact } from "./privacy.js";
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
  private project?: { path: string; project: string };
  private available = new Map<string, { binding: string; tools: unknown[] }>();
  constructor(
    private r: FocusRecord,
    private send: (m: object) => void,
    private root = home,
  ) {
    this.effects = new Effects(root, r.policy, (m) => {
      if ("takeover" in m) {
        this.takeover = String(m.takeover);
        this.viewing = this.takeover;
      }
      this.send(m);
    });
    this.jobs = new Jobs(r, this.effects, () => this.publish());
    this.crew = new CrewPanel(r, this.jobs, root, send);
  }
  publish(maintenance = false) {
    if (this.closed) return;
    const db = this.r.corpus();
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
    this.send({ jobs, lessonScopes: scopes });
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
          const model =
            m.model === undefined
              ? resolveModel(configuration().models, "planning")
              : modelChoice.parse(m.model);
          if (
            m.model === undefined &&
            !m.direct &&
            !m.host &&
            !m.offer &&
            !m.prior &&
            !m.lessonScope &&
            !m.pin &&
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
          const source = offer?.source ?? prior?.source ?? pin?.id;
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
          if (!m.direct || plan.parse(m.direct).steps.some((s) => s.kind === "report"))
            checkScope(
              model,
              !!pin?.localOnly ||
                (!!prior && privateReceipts(prior, this.r.policy)) ||
                applied.some((d) => d.localOnly) ||
                refs.some((id) => this.r.corpus().evidence(id)?.localOnly !== false),
            );
          const context = {
            standingPreferences: applied.length
              ? { scope: m.lessonScope, preferences: applied.map((d) => d.text) }
              : undefined,
            project: applied.length ? undefined : this.project,
            connected: applied.length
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
              (k !== "t3" || !!this.project),
          );
          const proposal = m.direct
            ? plan.parse(m.direct)
            : await makePlan(model, redact(request), context, controller.signal, available);
          controller.signal.throwIfAborted();
          if (this.closed) return;
          for (const s of proposal.steps) {
            if (!available.includes(s.kind)) throw Error("Tool outside scope");
            if (
              s.kind === "t3" &&
              (!this.project ||
                s.target !== this.project.path ||
                JSON.parse(s.value).project !== this.project.project)
            )
              throw Error("Project mismatch");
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
        case "projects": {
          const path = z.string().parse(m.path);
          const t = await this.effects.t3.find(path);
          this.project = { path: t.cwd, project: t.project };
          this.send({
            repo: t.cwd,
            project: t.project,
            threads: t.threads.map((d) => ({ id: d.threadId, title: redact(d.title) })),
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
