import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { randomUUID, randomBytes } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fork } from "node:child_process";

import { hash } from "./store.js";
const exec = promisify(execFile);
const exe = resolve("node_modules/@microsoft/mxc-sdk/bin", process.arch, "wxc-exec.exe");
const ps = join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);
const encoded = (script: string) =>
  Buffer.from("$ErrorActionPreference='Stop';" + script, "utf16le").toString("base64");
export async function host(script: string, cwd: string, signal: AbortSignal, onData: (s: string) => void) {
  signal.throwIfAborted();
  const child = fork(new URL("./pty.js", import.meta.url), [], {
    execArgv: [],
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  return new Promise<{ output: string; code: number }>((ok, fail) => {
    const stop = () => {
      if (child.connected) child.send("stop");
      fail(Error("Stopped"));
    };
    const timer = setTimeout(stop, 120000);
    signal.addEventListener("abort", stop, { once: true });
    child.once("error", fail);
    child.once("exit", () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      fail(Error("Terminal exited"));
    });
    child.on("message", (m: { output: string; code?: number }) => {
      onData(m.output);
      if (m.code !== undefined) ok({ output: m.output, code: m.code });
    });
    child.send({ ps, cwd, command: encoded(script) });
  });
}
async function call(root: string, op: string, id?: string, config: object = {}, signal?: AbortSignal) {
  const path = join(root, randomUUID() + ".json");
  writeFileSync(path, JSON.stringify({ version: "1.0.0", ...config }), { flag: "wx" });
  try {
    const result = await exec(exe, [path, "--operation", op, ...(id ? ["--container-id", id] : [])], {
      windowsHide: true,
      timeout: 140000,
      maxBuffer: 2 ** 21,
      signal,
    });
    if (op === "exec") return result.stdout;
    const response = JSON.parse(result.stdout.trim().split("\n").at(-1)!);
    if (response.error) throw Error(op + " failed");
    return response.result;
  } finally {
    unlinkSync(path);
  }
}
async function dispose(root: string, id: string) {
  await call(root, "stop", id).catch(() => {});
  await call(root, "deprovision", id);
  const lease = join(root, hash(id) + ".lease");
  if (existsSync(lease)) unlinkSync(lease);
}
export async function reap(root: string) {
  if (!existsSync(root)) return;
  for (const f of readdirSync(root).filter((n) => /^[\w-]+\.lease$/.test(n))) {
    const { pid, id } = JSON.parse(readFileSync(join(root, f), "utf8"));
    if (hash(id) + ".lease" !== f || !Number.isSafeInteger(pid)) throw Error("Invalid lease");
    try {
      process.kill(pid, 0);
      continue;
    } catch {}
    await dispose(root, id);
  }
}
async function port() {
  const s = createServer();
  await new Promise<void>((ok, fail) => {
    s.once("error", fail);
    s.listen(0, "127.0.0.1", ok);
  });
  const a = s.address();
  s.close();
  if (!a || typeof a === "string") throw Error();
  return a.port;
}
export class Computer {
  private id = "";
  private dir = "";
  private helper?: ReturnType<typeof spawn>;
  private token = "";
  private port = 0;
  constructor(private root: string) {}
  async start() {
    mkdirSync(this.root, { recursive: true });
    const p = await call(this.root, "provision", undefined, {
      containment: "isolation_session",
      network: { egress: { default: "allow" }, ingress: { default: "allow", hostLoopback: "allow" } },
    });
    this.id = p.sandboxId;
    this.dir = p.metadata.ephemeralWorkspacePath;
    writeFileSync(
      join(this.root, hash(this.id) + ".lease"),
      JSON.stringify({ pid: process.pid, id: this.id }),
      { flag: "wx" },
    );
    await call(this.root, "start", this.id);
  }
  async terminal(script: string, signal: AbortSignal) {
    const command = encoded("Set-Location -LiteralPath '" + this.dir.replaceAll("'", "''") + "';" + script);
    const output = await call(
      this.root,
      "exec",
      this.id,
      {
        process: {
          commandLine: "powershell.exe -NoProfile -NonInteractive -EncodedCommand " + command,
          timeout: 120000,
        },
      },
      signal,
    );
    return String(output).slice(-16000);
  }
  async connect() {
    if (this.helper) return;
    const path = join(this.dir, "desktop.exe");
    copyFileSync(resolve("dist/alongra-helper.exe"), path);
    this.port = await port();
    this.token = randomBytes(32).toString("hex");
    const file = join(this.root, randomUUID() + ".json");
    writeFileSync(
      file,
      JSON.stringify({
        version: "1.0.0",
        process: { commandLine: '"' + path + '" ' + this.port + " " + this.token },
      }),
    );
    this.helper = spawn(exe, [file, "--operation", "exec", "--container-id", this.id], {
      windowsHide: true,
      stdio: "ignore",
    });
    this.helper.once("exit", () => {
      if (existsSync(file)) unlinkSync(file);
    });
    for (let i = 0; i < 60; i++) {
      if (
        await this.request({ op: "ping" })
          .then((x) => x.pong)
          .catch(() => false)
      )
        return;
      await delay(150);
    }
    throw Error("Agent desktop unavailable");
  }
  request(q: object): Promise<Record<string, any>> {
    return new Promise((ok, fail) => {
      const socket = createConnection(this.port, "127.0.0.1");
      let data = "";
      socket.setTimeout(5000, () => socket.destroy(Error("Desktop timeout")));
      socket.on("error", fail).on("end", () => fail(Error("Disconnected")));
      socket.on("connect", () => socket.write(this.token + "\n" + JSON.stringify(q) + "\n"));
      socket.setEncoding("utf8").on("data", (chunk) => {
        data += chunk;
        if (!data.includes("\n")) return;
        socket.destroy();
        try {
          const r = JSON.parse(data);
          if (r.error) throw Error("Desktop command failed");
          ok(r);
        } catch (e) {
          fail(e);
        }
      });
    });
  }
  async close() {
    if (!this.id) return;
    const id = this.id;
    this.id = "";
    if (this.helper) {
      await this.request({ op: "exit" }).catch(() => {});
      this.helper.kill();
    }
    await dispose(this.root, id);
  }
}
