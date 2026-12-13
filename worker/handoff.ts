import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { z } from "zod";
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
  ) {
    const target = await this.find(path);
    if (target.project !== project) throw Error("Project changed");
    if (thread && !target.threads.some((t) => t.threadId === thread)) throw Error("Thread mismatch");
    for (const file of files) projectFile(target.cwd, file);
    const canVerify = !!output && !!expected && !contains(target.cwd, output, expected);
    signal.throwIfAborted();
    const title = "alongra-" + id.parse(attempt);
    const prompt =
      brief +
      "\nAuthorized inputs: " +
      JSON.stringify(files) +
      "\nStay within the requested work. Keep inputs private. Report changed files and test results. No push or external publication.";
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
  ): Promise<Proof> {
    const t = await this.find(path);
    const row = t.threads.find((x) => x.threadId === thread);
    if (t.project !== project || !row || (run && row.latestRunId !== run))
      throw Error("Cannot identify the run");
    const ref = JSON.stringify({ thread, project, run, canVerify: !!output && !!expected });
    const report = await this.invoke(["show", id.parse(thread), "--messages", "3"], t.cwd);
    const status = await git("git", ["status", "--short"], { cwd: t.cwd, windowsHide: true });
    const diff = await git("git", ["diff", "--check"], { cwd: t.cwd, windowsHide: true }).then(
      () => "passed",
      () => "failed",
    );
    const matched = !!run && ["completed", "idle"].includes(row.status) && contains(t.cwd, output, expected);
    return {
      verified: matched && diff === "passed",
      ref,
      evidence: [
        row.status,
        row.link,
        "git diff --check " + diff,
        matched ? "Expected file text confirmed" : "Outcome not independently confirmed",
        status.stdout,
        JSON.stringify(report.messages ?? report.summary ?? "").slice(-1800),
      ].join("\n"),
    };
  }
}
