import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readFileSync,
  realpathSync,
  mkdirSync,
  writeFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { join, relative, dirname } from "node:path";
import { z } from "zod";
import { hash } from "./store.js";

export const verification = z.object({ name: z.string(), binding: z.string() });
export type Verification = z.infer<typeof verification>;
const exec = promisify(execFile);

// The host constructs argv from the repository inventory, never from planner text.
function commands(cwd: string) {
  const tests = new Map<string, { exe: string; args: string[]; binding: string }>();
  const add = (name: string, exe: string, args: string[], spec: unknown = "") =>
    tests.set(name, { exe, args, binding: hash(name, spec) });
  if (existsSync(join(cwd, "package.json"))) {
    const scripts = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).scripts ?? {};
    add("node --test", process.execPath, ["--test", "--test-reporter=tap"]);
    for (const key of Object.keys(scripts)) {
      if (!/^test(?:[:._-][\w:.-]+)?$/.test(key)) continue;
      const name = "npm run " + key;
      const npm = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
      const win = process.platform === "win32";
      add(
        name,
        existsSync(npm) ? process.execPath : win ? process.env.ComSpec || "cmd.exe" : "npm",
        existsSync(npm) ? [npm, "run", key] : win ? ["/d", "/c", "npm.cmd", "run", key] : ["run", key],
        [scripts["pre" + key], scripts[key], scripts["post" + key]],
      );
    }
  }
  if (existsSync(join(cwd, "Cargo.toml"))) add("cargo test", "cargo", ["test"]);
  if (existsSync(join(cwd, "go.mod"))) add("go test ./...", "go", ["test", "./..."]);
  if (["pyproject.toml", "pytest.ini"].some((file) => existsSync(join(cwd, file))))
    add("python -m pytest", "python", ["-m", "pytest"]);
  return tests;
}
export function projectChecks(cwd: string): Verification[] {
  return Array.from(commands(cwd), ([name, { binding }]) => ({ name, binding }));
}
export async function verifyProject(cwd: string, test: Verification, signal?: AbortSignal) {
  const cmd = commands(cwd).get(test.name);
  if (!cmd || cmd.binding !== test.binding)
    return { passed: false, detail: "Test definition changed. Review again." };
  try {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const { stdout, stderr } = await exec(cmd.exe, cmd.args, {
      cwd,
      env,
      windowsHide: true,
      timeout: 300000,
      maxBuffer: 4_000_000,
      signal,
    });
    const output = (stdout + "\n" + stderr).trim();
    if (test.name === "node --test" && !/# pass [1-9]\d*/.test(output))
      return { passed: false, detail: "No passing Node tests found" };
    return { passed: true, detail: output.slice(-1200) };
  } catch (e) {
    const err = e as { code?: number | string; stdout?: string; stderr?: string };
    return {
      passed: false,
      detail:
        "Exit " +
        (err.code ?? "interrupted") +
        "\n" +
        ((err.stderr || "") + "\n" + (err.stdout || "")).slice(-1200),
    };
  }
}
export type Staged = { cwd: string; attempt: string; extension: string; digest: string };
function inputPaths(s: Staged) {
  if (
    !/^[a-f0-9]{64}$/.test(s.attempt) ||
    !/^\.[a-z0-9]{1,12}$/.test(s.extension) ||
    realpathSync(s.cwd) !== s.cwd
  )
    throw Error("Invalid input destination");
  const dir = join(s.cwd, ".alongra-input-" + s.attempt);
  return { dir, ignore: join(dir, ".gitignore"), file: join(dir, "original" + s.extension) };
}
export function stageInput(s: Staged, bytes: Buffer) {
  const { dir, file, ignore } = inputPaths(s);
  if (createHash("sha256").update(bytes).digest("hex") !== s.digest) throw Error("Input changed");
  mkdirSync(dir);
  writeFileSync(ignore, "*\n", { flag: "wx" });
  writeFileSync(file, bytes, { flag: "wx", flush: true });
  return relative(s.cwd, file);
}
export function checkInput(s: Staged) {
  const { dir, file, ignore } = inputPaths(s);
  if (
    realpathSync(dir) !== dir ||
    realpathSync(file) !== file ||
    realpathSync(ignore) !== ignore ||
    !lstatSync(file).isFile() ||
    lstatSync(file).size > 128 * 1024 * 1024 ||
    readFileSync(ignore, "utf8") !== "*\n" ||
    createHash("sha256").update(readFileSync(file)).digest("hex") !== s.digest
  )
    throw Error("T3 input changed");
}
export function releaseInput(s: Staged) {
  const { dir, file, ignore } = inputPaths(s);
  if (!existsSync(dir)) return;
  if (lstatSync(dir).isSymbolicLink() || realpathSync(dir) !== dir) throw Error("Input folder changed");
  if (existsSync(file)) {
    if (
      lstatSync(file).isSymbolicLink() ||
      createHash("sha256").update(readFileSync(file)).digest("hex") !== s.digest
    )
      throw Error("Input copy changed");
    unlinkSync(file);
  }
  if (existsSync(ignore) && !lstatSync(ignore).isSymbolicLink() && readFileSync(ignore, "utf8") === "*\n")
    unlinkSync(ignore);
  rmdirSync(dir);
}
