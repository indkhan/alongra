import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { z } from "zod";
import { verifyProject, type Verification } from "./project-checks.js";
import { hash } from "./store.js";
import type { Proof } from "./jobs.js";
const git = promisify(execFile);
const id = z.string().regex(/^[a-zA-Z0-9_-]+$/);
function projectFile(cwd: string, file: string) {
  const path = realpathSync(resolve(cwd, file));
  const rel = relative(cwd, path);
  if (rel.startsWith("..") || isAbsolute(rel) || !statSync(path).isFile()) throw Error("File not in project");
  return path;
}
function contains(cwd: string, output?: string, expected?: string) {
  if (!output || !expected) return false;
  try {
    const file = projectFile(cwd, output);
    return statSync(file).size <= 2_000_000 && readFileSync(file, "utf8").includes(expected);
  } catch {
    return false;
  }
}
type Thread = {
  threadId: string;
  projectId: string;
  latestRunId?: string | null;
  link: string;
  status: string;
  title: string;
  waitingForInput?: boolean;
  pendingBackgroundTasks?: number;
};
type Invoke = (args: string[], cwd: string, input?: string, signal?: AbortSignal) => Promise<any>;
const cli: Invoke = async (args, cwd, input, signal) => {
  if (args.some((s) => !/^[-.\w]+$/.test(s))) throw Error("Invalid CLI argument");
  return new Promise((ok, fail) => {
    const child = spawn(
      process.env.ComSpec ?? "cmd.exe",
      ["/d", "/c", "%USERPROFILE%\\.t3\\bin\\t3.cmd", "thread", ...args, "--json"],
      { cwd, signal, windowsHide: true, timeout: 60000, stdio: ["pipe", "pipe", "ignore"] },
    );
    let out = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      out += chunk;
      if (out.length > 4000000) child.kill();
    });
    child.once("error", fail);
    child.stdin.on("error", fail);
    child.stdin.end(input);
    child.once("close", (code) => {
      try {
        if (code !== 0) throw Error();
        ok(JSON.parse(out));
      } catch {
        fail(Error("T3 unavailable or unsupported response"));
      }
    });
  });
};
export class Handoff {
  constructor(private invoke: Invoke = cli) {}
  async find(path: string) {
    if (!isAbsolute(path)) throw Error("Select an absolute repository root");
    const cwd = realpathSync(path);
    const root = (
      await git("git", ["rev-parse", "--show-toplevel"], { cwd, windowsHide: true })
    ).stdout.trim();
    if (realpathSync(root) !== cwd) throw Error("Repository mismatch");
    const threads: Thread[] = await this.invoke(["list", "--project", "."], cwd);
    if (new Set(threads.map((r) => id.parse(r.projectId))).size !== 1) throw Error("No unique T3 project");
    return { cwd, project: id.parse(threads[0]?.projectId), threads };
  }
  async dispatch(
    path: string,
    project: string,
    thread: string | undefined,
    brief: string,
    attempt: string,
    files: string[],
    signal: AbortSignal,
    output?: string,
    expected?: string,
    prepare?: () => string,
  ) {
    const target = await this.find(path);
    if (target.project !== project) throw Error("Project changed");
    if (thread && !target.threads.some((t) => t.threadId === thread)) throw Error("Thread mismatch");
    for (const file of files) projectFile(target.cwd, file);
    const canVerify = !!output && !!expected && !contains(target.cwd, output, expected);
    signal.throwIfAborted();
    const title = "alongra-" + id.parse(attempt);
    const inputs = prepare ? [...files, prepare()] : files;
    const prompt =
      brief +
      "\nAuthorized inputs: " +
      JSON.stringify(inputs) +
      "\nStay within the requested work. Keep original inputs private, unchanged and out of Git. Report changed files and test results. No push or external publication.";
    const r = await this.invoke(
      thread ? ["send", id.parse(thread), "-"] : ["start", project, "-", "--title", title],
      target.cwd,
      prompt,
      signal,
    );
    if (thread && r.threadId && r.threadId !== thread) throw Error("Thread changed");
    return { thread: id.parse(r.threadId ?? thread), run: r.runId ?? r.latestRunId, project, canVerify };
  }
  async inspect(
    path: string,
    project: string,
    thread: string,
    run?: string,
    output?: string,
    expected?: string,
    test?: Verification,
    claim?: () => boolean,
    signal?: AbortSignal,
  ): Promise<Proof> {
    const t = await this.find(path);
    const row = t.threads.find((x) => x.threadId === thread);
    if (t.project !== project || !row || (run && row.latestRunId !== run))
      throw Error("Cannot identify the run");
    const ref = JSON.stringify({ thread, project, run, canVerify: !!output && !!expected });
    if (row.waitingForInput || row.status === "running" || (row.pendingBackgroundTasks ?? 0) > 0) {
      return {
        verified: false,
        pending: !!run && !row.waitingForInput,
        ref,
        evidence: (row.waitingForInput ? "T3 needs your input" : "T3 is working") + "\n" + row.link,
      };
    }
    const report = await this.invoke(["show", id.parse(thread), "--messages", "3"], t.cwd);
    const readGit = async (...args: string[]) =>
      (await git("git", args, { cwd: t.cwd, windowsHide: true, signal })).stdout.trim();
    const snapshot = async () => {
      const head = await readGit("rev-parse", "HEAD");
      const status = await readGit("status", "--short");
      const digest =
        output && contains(t.cwd, output, expected)
          ? hash(readFileSync(projectFile(t.cwd, output), "utf8"))
          : undefined;
      const diff = await readGit("diff", "--check", "HEAD").then(
        () => true,
        () => false,
      );
      return { head, status, digest, diff };
    };
    const before = await snapshot();
    const matched = !!run && ["completed", "idle"].includes(row.status) && !!before.digest;
    let verified = matched && before.diff;
    const checks: string[] = [];
    if (verified && test) {
      if (!claim?.()) {
        verified = false;
        checks.push("Check already attempted. Inspect the prior outcome.");
      } else {
        const result = await verifyProject(t.cwd, test, signal);
        checks.push(test.name + " " + (result.passed ? "passed" : "failed"), result.detail);
        const after = await snapshot();
        const latest = await this.find(path);
        const current = latest.threads.find((x) => x.threadId === thread);
        const stable =
          hash(before) === hash(after) &&
          latest.project === project &&
          current?.latestRunId === run &&
          current?.status === row.status;
        verified = result.passed && stable;
        if (!stable) checks.push("Run or repository changed during checks");
      }
    }
    return {
      verified,
      ref,
      evidence: [
        row.status,
        row.link,
        "HEAD " + before.head,
        "git diff --check HEAD " + (before.diff ? "passed" : "failed"),
        matched ? "Expected file text confirmed · " + before.digest : "Outcome not independently confirmed",
        ...checks,
        before.status,
        JSON.stringify(report.messages ?? report.summary ?? "").slice(-1800),
      ].join("\n"),
    };
  }
}
