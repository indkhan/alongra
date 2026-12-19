import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { homedir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { verifyProject, type Verification } from "./project-checks.js";
import { hash } from "./store.js";
import type { Proof } from "./jobs.js";
const git = promisify(execFile);
const id = z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_:-]*$/);
// The CLI resolves ancestor folders and returns no project metadata for an empty list.
// Only read the local project index. All thread operations still go through the CLI.
export function projectAt(cwd: string, home = process.env.T3CODE_HOME || join(homedir(), ".t3")) {
  const file = join(home, "userdata", "statev2.sqlite");
  if (!existsSync(file)) return;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const matches = db
      .prepare(
        "SELECT project_id FROM projection_projects WHERE deleted_at IS NULL AND archived_at IS NULL AND workspace_root = ? COLLATE NOCASE",
      )
      .all(cwd);
    if (matches.length !== 1) throw Error("No unique T3 project at this repository root");
    return id.parse(matches[0]!.project_id);
  } finally {
    db.close();
  }
}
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
  pendingBackgroundTasks?: number | unknown[] | null;
  activeRunId?: string | null;
  relationshipToParent?: string | null;
  worktreePath?: string | null;
};
function busy(t: Thread) {
  const tasks = t.pendingBackgroundTasks;
  return (
    !!t.activeRunId ||
    !!t.waitingForInput ||
    ["preparing", "queued", "starting", "running", "waiting"].includes(t.status) ||
    (Array.isArray(tasks) ? tasks.length : (tasks ?? 0)) > 0
  );
}
export function availableThread(t: Thread) {
  return !busy(t) && t.relationshipToParent !== "subagent" && !t.worktreePath;
}
export function threadLink(link: unknown, thread: string) {
  if (typeof link !== "string" || !id.safeParse(thread).success) return;
  const match = /^https:\/\/app\.t3\.codes\/threads\/[\w-]+\/([\w%:-]+)$/.exec(link);
  if (match && (match[1] === encodeURIComponent(thread) || match[1] === thread)) return link;
}
export class RunChanged extends Error {}
type Invoke = (args: string[], cwd: string, input?: string, signal?: AbortSignal) => Promise<any>;
const cli: Invoke = async (args, cwd, input, signal) => {
  if (args.some((s) => !/^[-.:\w]+$/.test(s))) throw Error("Invalid CLI argument");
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
    const indexed = this.invoke === cli ? projectAt(cwd) : undefined;
    const threads: Thread[] = await this.invoke(["list", "--project", indexed ?? "."], cwd);
    const project = id.parse(indexed ?? threads[0]?.projectId);
    if (threads.some((r) => r.projectId !== project)) throw Error("No unique T3 project");
    return { cwd, project, threads };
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
    if (thread) {
      const selected = target.threads.find((t) => t.threadId === thread);
      if (!selected || !availableThread(selected)) throw Error("Thread unavailable");
      // List omits worktreePath. Never stage an original in a different checkout.
      const { thread: current } = await this.invoke(
        ["show", id.parse(thread), "--messages", "0"],
        target.cwd,
        undefined,
        signal,
      );
      if (
        !current ||
        current.threadId !== thread ||
        current.projectId !== project ||
        current.latestRunId !== selected.latestRunId ||
        !availableThread(current)
      )
        throw Error("Thread changed or uses a separate worktree");
    }
    for (const file of files) projectFile(target.cwd, file);
    const canVerify = !!output && !!expected && !contains(target.cwd, output, expected);
    signal.throwIfAborted();
    const title = "alongra-" + id.parse(attempt);
    const inputs = prepare ? [...files, prepare()] : files;
    const prompt =
      brief +
      "\nAuthorized inputs: " +
      JSON.stringify(inputs) +
      (output && expected
        ? "\nApproved output check: " + JSON.stringify({ file: output, contains: expected })
        : "") +
      "\nStay within the requested work. Keep original inputs private, unchanged and out of Git. Report changed files and test results. No push or external publication.";
    const r = await this.invoke(
      thread ? ["send", id.parse(thread), "-"] : ["start", project, "-", "--title", title],
      target.cwd,
      prompt,
      signal,
    );
    if (thread && r.threadId && r.threadId !== thread) throw Error("Thread changed");
    const sent = id.parse(r.threadId ?? thread);
    return {
      thread: sent,
      run: r.runId ?? r.latestRunId,
      project,
      canVerify,
      link: threadLink(r.link, sent),
    };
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
      throw new RunChanged("Cannot identify the run");
    const t3Link = threadLink(row.link, thread);
    const ref = JSON.stringify({ thread, project, run, canVerify: !!output && !!expected });
    if (busy(row)) {
      const needsInput = !!row.waitingForInput || row.status === "waiting";
      return {
        verified: false,
        pending: !!run,
        needsInput,
        t3Link,
        ref,
        evidence: needsInput ? "T3 needs your input" : "T3 is working",
      };
    }
    const report = await this.invoke(["show", id.parse(thread), "--messages", "3"], t.cwd);
    if (
      report.thread &&
      (report.thread.projectId !== project ||
        report.thread.threadId !== thread ||
        (run && report.thread.latestRunId !== run) ||
        report.thread.worktreePath)
    )
      throw new RunChanged("T3 target changed");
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
          current?.status === row.status &&
          !busy(current);
        verified = result.passed && stable;
        if (!stable) checks.push("Run or repository changed during checks");
      }
    }
    return {
      verified,
      ref,
      t3Link,
      evidence: [
        row.status,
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
