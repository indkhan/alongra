import { mkdirSync, lstatSync, readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { Browser, type Input } from "./browser.js";
import { Computer, host } from "./windows.js";
import type { FocusRecord } from "./record.js";
import { originalMedia } from "./incoming.js";
import { checkInput, projectChecks, releaseInput, stageInput, verification } from "./project-checks.js";
import { Handoff, RunChanged } from "./handoff.js";
import {
  grant,
  keyFor,
  privateReceipts,
  scope,
  type Executor,
  type Job,
  type Proof,
  type Step,
} from "./jobs.js";
import { hash } from "./store.js";
import type { Policy } from "./privacy.js";
import { borrow } from "./screen.js";
import { compose } from "./brain.js";
import { connect } from "./mcp.js";
import { configuration } from "./settings.js";
import { blocked, localOnly } from "./privacy.js";
import { checkScope } from "./model-routes.js";

export const handoff = z.strictObject({
  media: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  test: verification.optional(),
  project: z.string(),
  thread: z.string().optional(),
  brief: z.string().min(1),
  files: z.array(z.string()).default([]),
  output: z.string().min(1).optional(),
});
export function artifact(root: string, id: string, name: string) {
  if (
    !/^[a-f0-9-]+$/.test(id) ||
    !name ||
    /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name) ||
    /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)
  )
    throw Error("Choose a single filename");
  let dir = root;
  for (const part of ["work", id]) {
    dir = join(dir, part);
    if (!existsSync(dir)) mkdirSync(dir);
    if (!lstatSync(dir).isDirectory() || lstatSync(dir).isSymbolicLink()) throw Error("Invalid folder");
  }
  const path = join(dir, name);
  if (existsSync(path) && (!lstatSync(path).isFile() || lstatSync(path).nlink !== 1))
    throw Error("Invalid artifact");
  return path;
}
export class Effects implements Executor {
  browser: Browser;
  t3 = new Handoff();
  private computers = new Map<string, Promise<Computer>>();
  private remaining = new Map<string, () => void>();
  private screen?: string;
  constructor(
    private root: string,
    private policy: Policy,
    private emit: (m: object) => void = () => {},
    private record?: FocusRecord,
    private projectAllowed: (path: string, project: string) => boolean = () => true,
  ) {
    this.browser = new Browser(root, policy);
  }
  private computer(id: string) {
    const old = this.computers.get(id);
    if (old) return old;
    const c = new Computer(join(this.root, "leases"));
    const pending = c
      .start()
      .then(() => c)
      .catch(async (e) => {
        await c.close();
        throw e;
      });
    this.computers.set(id, pending);
    return pending;
  }
  private file(j: Job, s: Step, create: boolean): Proof {
    const path = artifact(this.root, j.id, s.target);
    if (create) writeFileSync(path, s.value, { flag: "wx", flush: true });
    const content = readFileSync(path, "utf8");
    const verified = content === s.value;
    return {
      verified,
      evidence: verified
        ? "Read back " + Buffer.byteLength(content) + " bytes in " + s.target
        : "File changed",
      ref: path,
      undo: verified ? hash(content) : undefined,
    };
  }
  async run(j: Job, s: Step, signal: AbortSignal): Promise<Proof> {
    if (
      j.state !== "executing" ||
      j.intent !== keyFor(j) ||
      scope(j) !== j.approval ||
      !j.grants.includes(grant(s)) ||
      hash(s) !== hash(j.steps[j.receipts.length])
    )
      throw Error("Unauthorized step");
    signal.throwIfAborted();
    const id = j.id;
    const output = (terminal: string) => this.emit({ id, terminal });
    switch (s.kind) {
      case "mcp": {
        const cfg = configuration().servers[s.target];
        const spec = z
          .object({ tool: z.string(), args: z.record(z.string(), z.unknown()), binding: z.string() })
          .parse(JSON.parse(s.value));
        const surface = { app: "MCP/" + s.target, title: spec.tool };
        if (!cfg || hash(cfg) !== spec.binding || blocked(surface, this.policy))
          throw Error("Connection changed");
        const reader = await connect(cfg, signal);
        try {
          const value = await reader.read(spec.tool, spec.args);
          const evidence = typeof value === "string" ? value : JSON.stringify(value);
          return {
            verified: !!evidence && evidence.includes(s.check),
            evidence,
            localOnly: localOnly(surface, this.policy),
          };
        } finally {
          reader.close();
        }
      }
      case "report": {
        checkScope(j.model, privateReceipts(j, this.policy));
        const value = await compose(
          j.model,
          s.value,
          j.receipts.map((p) => p.evidence),
          signal,
          s.check,
        );
        signal.throwIfAborted();
        if (s.check && !value.includes(s.check))
          return { verified: false, evidence: "Report did not meet the requested check. No file created." };
        return this.file(j, { ...s, value }, true);
      }
      case "file":
        return this.file(j, s, true);
      case "host-terminal": {
        const cwd = join(artifact(this.root, id, "placeholder"), "..");
        const result = await host(s.value, cwd, signal, output);
        return {
          verified: result.code === 0 && !!s.check && result.output.includes(s.check),
          evidence: "Exit " + result.code + "\n" + result.output,
        };
      }
      case "terminal": {
        const c = await this.computer(id);
        signal.throwIfAborted();
        const text = await c.terminal(s.value, signal);
        return { verified: !!s.check && text.includes(s.check), evidence: text };
      }
      case "computer": {
        const c = await this.computer(id);
        await c.connect();
        signal.throwIfAborted();
        if (s.target === "input") {
          const action = z
            .discriminatedUnion("op", [
              z.object({ op: z.literal("click"), x: z.number(), y: z.number() }),
              z.object({ op: z.literal("text"), s: z.string() }),
              z.object({ op: z.literal("keys"), k: z.string() }),
            ])
            .parse(JSON.parse(s.value));
          await c.request(action);
        } else await c.request({ op: "launch", exe: s.target, args: s.value });
        await delay(800, undefined, { signal });
        const windows = JSON.stringify((await c.request({ op: "windows" })).windows);
        return { verified: !!s.check && windows.includes(s.check), evidence: windows };
      }
      case "host-screen": {
        if (this.screen) throw Error("Desktop already borrowed");
        this.screen = id;
        this.emit({ borrowing: id });
        try {
          return await borrow(s, signal, this.policy);
        } finally {
          this.screen = undefined;
          this.emit({ borrowing: null });
        }
      }
      case "t3": {
        const h = handoff.parse(JSON.parse(s.value));
        if (!this.projectAllowed(s.target, h.project)) throw Error("Project removed");
        if (
          h.test &&
          !projectChecks(s.target).some((t) => t.name === h.test!.name && t.binding === h.test!.binding)
        )
          throw Error("Check changed");
        const ref = await this.t3.dispatch(
          s.target,
          h.project,
          h.thread,
          h.brief,
          j.intent!,
          h.files,
          signal,
          h.output,
          s.check,
          h.media
            ? () => {
                if (!this.projectAllowed(s.target, h.project)) throw Error("Project removed");
                const db = this.record!.corpus();
                const { bytes, extension, digest } = originalMedia(
                  this.record!,
                  join(this.root, "whatsapp"),
                  h.media!,
                );
                const staged = { cwd: s.target, attempt: j.intent!, extension, digest };
                const file = stageInput(staged, bytes);
                try {
                  db.trackInput(j.id, h.media!, staged);
                } catch (error) {
                  releaseInput(staged);
                  throw error;
                }
                return file;
              }
            : undefined,
        );
        return {
          verified: false,
          pending: !!ref.run,
          t3Link: ref.link,
          evidence: "T3 accepted the brief. Inspect the run and its checks.",
          ref: JSON.stringify(ref),
        };
      }
      default: {
        const result = await this.browser.run(id, s, signal);
        if ((s.kind === "site" || s.kind === "login") && s.value === "takeover") {
          await new Promise<void>((ok, fail) => {
            signal.throwIfAborted();
            this.remaining.set(id, ok);
            signal.addEventListener("abort", () => fail(Error("Stopped")), { once: true });
            this.emit({ takeover: id });
          });
          this.remaining.delete(id);
        }
        return result;
      }
    }
  }
  handBack(id: string) {
    this.remaining.get(id)?.();
  }
  async frame(id: string) {
    const c = this.computers.get(id);
    if (c) {
      const computer = await c;
      await computer.connect();
      const image = await computer.request({ op: "shot", q: 65 });
      return image.b64;
    }
    return (await this.browser.frame(id))?.toString("base64");
  }
  async input(id: string, input: Input) {
    const c = this.computers.get(id);
    if (!c) return this.browser.input(id, input);
    const computer = await c;
    if (input.type === "click") {
      const { screen } = await computer.request({ op: "ping" });
      await computer.request({
        op: "click",
        x: Math.round(screen[0] * input.x),
        y: Math.round(screen[1] * input.y),
      });
    } else if (input.type !== "wheel")
      await computer.request(
        input.type === "text" ? { op: "text", s: input.value } : { op: "keys", k: input.value },
      );
  }
  async reconcile(j: Job, s: Step) {
    if (s.kind === "file") return this.file(j, s, false);
    if (s.kind === "t3") {
      const h = handoff.parse(JSON.parse(s.value));
      if (!this.projectAllowed(s.target, h.project))
        return { verified: false, evidence: "T3 project removed. Verification stopped." };
      const intact = () => {
        if (!h.media) return true;
        try {
          const original = originalMedia(this.record!, join(this.root, "whatsapp"), h.media);
          checkInput({
            cwd: s.target,
            attempt: j.intent ?? j.receipts.at(-1)!.key,
            extension: original.extension,
            digest: original.digest,
          });
          return true;
        } catch {
          return false;
        }
      };
      const changed = {
        verified: false,
        evidence: "Original or T3 input changed or unavailable. Verification stopped.",
      };
      if (!intact()) return changed;
      const ref = j.intent ? undefined : j.receipts.at(-1)?.ref;
      let target = ref ? JSON.parse(ref) : undefined;
      if (!target) {
        const t = await this.t3.find(s.target);
        const matches = t.threads.filter((r) => r.title === "alongra-" + j.intent);
        if (matches.length !== 1) return;
        target = { thread: matches[0]!.threadId };
      }
      const { thread, run, canVerify } = target;
      const proof = await this.t3
        .inspect(s.target, h.project, thread, run, canVerify ? h.output : undefined, s.check, h.test, () => {
          const db = this.record!.corpus();
          if (!this.projectAllowed(s.target, h.project) || db.job(j.id)?.version !== j.version) return false;
          if (!intact()) return false;
          return db.claimTest(j.receipts.at(-1)!.key);
        })
        .catch((error) => {
          if (!(error instanceof RunChanged)) throw error;
          return { verified: false, evidence: "T3 project, thread or run changed. Verification stopped." };
        });
      return proof.verified && (!intact() || !this.projectAllowed(s.target, h.project)) ? changed : proof;
    }
  }
  async undo(j: Job) {
    const paths = j.steps.map((s, i) => {
      const path = artifact(this.root, j.id, s.target);
      if (!["file", "report"].includes(s.kind) || hash(readFileSync(path, "utf8")) !== j.receipts[i]?.undo)
        throw Error("File changed");
      return path;
    });
    for (const path of paths) unlinkSync(path);
  }
  async release(id: string) {
    this.remaining.delete(id);
    const c = this.computers.get(id);
    this.computers.delete(id);
    await this.browser.release(id);
    if (c) await c.then((x) => x.close()).catch(() => this.emit({ notice: "Check agent session cleanup." }));
  }
  async close() {
    await Promise.all([...this.computers.keys()].map((id) => this.release(id)));
    await this.browser.close();
  }
}
