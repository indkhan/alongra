import { join } from "node:path";
import { z } from "zod";
import { configuration, home } from "./settings.js";
import { Jobs, plan } from "./jobs.js";
import { Effects } from "./effects.js";
import { reap } from "./windows.js";
import { makePlan } from "./brain.js";
import type { FocusRecord } from "./record.js";
import { redact } from "./privacy.js";
import { put, remove } from "./vault.js";
import { webURL } from "./browser.js";
import { base32Decode } from "./totp.js";
const input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  z.object({ type: z.literal("wheel"), delta: z.number() }),
  z.object({ type: z.enum(["key", "text"]), value: z.string().max(2048) }),
]);
export class Board {
  private effects: Effects;
  private jobs: Jobs;
  private timer?: NodeJS.Timeout;
  private planning?: AbortController;
  private viewing?: string;
  private takeover?: string;
  private rendering = false;
  private closed = false;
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
  }
  publish() {
    if (!this.closed) this.send({ jobs: this.jobs.list() });
  }
  async start() {
    await reap(join(this.root, "leases")).catch(() =>
      this.send({ notice: "An old agent session still needs cleanup." }),
    );
    if (this.closed) return;
    await this.jobs.recover();
    this.publish();
    if (!this.closed)
      this.timer = setInterval(
        () => void this.jobs.tick().catch(() => this.send({ notice: "Check the task board." })),
        1000,
      );
  }
  async close() {
    this.closed = true;
    clearInterval(this.timer);
    this.planning?.abort();
    await this.jobs.close();
    await this.effects.close();
  }
  async handle(m: Record<string, unknown>) {
    try {
      const id = String(m.id);
      switch (m.op) {
        case "plan": {
          this.planning?.abort();
          const request = z.string().trim().min(1).max(4096).parse(m.request);
          const controller = (this.planning = new AbortController());
          const model = configuration().models.orchestrator;
          const pin = m.pin ? this.r.pinned() : undefined;
          if (m.pin && !pin) throw Error();
          const prior = m.prior ? this.jobs.get(String(m.prior)) : undefined;
          if (prior?.intent) throw Error("Verify outstanding action first");
          const source = prior?.source ?? pin?.id;
          const context = {
            source: source ? this.r.corpus().evidence(source)?.text.slice(0, 3000) : undefined,
            prior: prior?.receipts,
            selection: pin?.selection,
          };
          this.send({ planning: true, workStatus: "Preparing a plan…" });
          const proposal = m.direct
            ? plan.parse(m.direct)
            : await makePlan(model, redact(request), context, controller.signal);
          controller.signal.throwIfAborted();
          if (this.closed) return;
          if (
            redact(JSON.stringify(proposal)).includes("[redacted]") &&
            !JSON.stringify(proposal).includes("[redacted]")
          )
            throw Error("Sensitive proposal");
          this.jobs.propose(request, m.direct ? "Owner" : model, proposal, source);
          this.send({ planning: false, workStatus: "" });
          break;
        }
        case "stopPlan":
          this.planning?.abort();
          this.send({ planning: false, workStatus: "" });
          break;
        case "approve":
          this.jobs.approve(id, z.number().int().parse(m.version), z.number().int().parse(m.due));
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
    } catch {
      if (!this.closed)
        this.send({
          planning: false,
          workStatus: "Could not complete this step. Check the target, permissions and plan.",
        });
    }
  }
}
