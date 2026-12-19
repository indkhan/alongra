import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export type Args = Record<string, unknown>;
export type ReadTool = {
  name: string;
  description?: string;
  inputSchema?: unknown;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
};
export interface Reader {
  tools: ReadTool[];
  read(name: string, args: Args): Promise<unknown>;
  close(): void;
}
const readOnly = (t: ReadTool) => t.annotations?.readOnlyHint === true && !t.annotations.destructiveHint;
function data(response: unknown) {
  const r = z
    .object({
      isError: z.boolean().optional(),
      structuredContent: z.unknown().optional(),
      content: z.array(z.unknown()),
    })
    .parse(response);
  if (r.isError) throw Error("Read rejected by account. Check connection and arguments.");
  if (r.structuredContent != null) return r.structuredContent;
  const text = r.content
    .map((c) => z.object({ text: z.string() }).safeParse(c).data?.text)
    .filter(Boolean)
    .join("\n");
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
export function guarded(
  tools: ReadTool[],
  call: (name: string, args: Args) => Promise<unknown>,
  close: () => void,
): Reader {
  const allowed = tools.filter(readOnly);
  return {
    tools: allowed,
    close,
    async read(name, args) {
      if (!allowed.some((t) => t.name === name)) throw Error("Tool is not declared read-only.");
      return data(await call(name, args));
    },
  };
}

// Shared stdio transport. Connector reads and model turns each own a separate server.
export async function codexServer(
  signal: AbortSignal,
  notify?: (method: string, params: any) => void,
  onClose?: () => void,
) {
  const child = spawn("codex", ["app-server"], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
  let id = 0,
    dead = false;
  const pending = new Map<number, (value?: unknown) => void>();
  const close = () => {
    if (dead) return;
    dead = true;
    onClose?.();
    child.kill();
    for (const finish of pending.values()) finish();
    signal.removeEventListener("abort", close);
  };
  child.on("error", close).on("exit", close);
  child.stdin.on("error", close);
  signal.addEventListener("abort", close, { once: true });
  if (signal.aborted) close();
  const send = (msg: object) => child.stdin.write(JSON.stringify(msg) + "\n");
  createInterface({ input: child.stdout }).on("line", (line) => {
    try {
      const m = JSON.parse(line);
      if (m.method && m.id != null) send({ id: m.id, error: { code: -32601, message: "Read-only client" } });
      else if (m.id != null) pending.get(m.id)?.(m.result);
      else if (m.method) notify?.(m.method, m.params);
    } catch {
      close();
    }
  });
  const rpc = (method: string, params: object) =>
    new Promise<unknown>((resolve, reject) => {
      if (dead) return reject(Error("Account service is offline."));
      const key = ++id;
      const timeout = setTimeout(close, 45000);
      pending.set(key, (value) => {
        pending.delete(key);
        clearTimeout(timeout);
        if (value === undefined) reject(Error("Account service could not complete " + method));
        else resolve(value);
      });
      send({ id: key, method, params });
    });
  try {
    await rpc("initialize", {
      clientInfo: { name: "alongra", version: "0.1.0" },
      capabilities: { experimentalApi: true },
    });
    send({ method: "initialized" });
    return { rpc, close };
  } catch (error) {
    close();
    throw error;
  }
}

export async function apps(signal: AbortSignal): Promise<Reader> {
  const { rpc, close } = await codexServer(signal);
  try {
    const { thread } = z
      .object({ thread: z.object({ id: z.string() }) })
      .parse(await rpc("thread/start", { ephemeral: true, sandbox: "read-only", approvalPolicy: "never" }));
    const threadId = thread.id;
    const status = z
      .object({ data: z.array(z.object({ name: z.string(), tools: z.record(z.string(), z.any()) })) })
      .parse(await rpc("mcpServerStatus/list", { threadId, serverName: "codex_apps" }));
    const list = status.data.find((s) => s.name === "codex_apps")?.tools ?? {};
    return guarded(
      Object.entries(list).map(([name, t]) => ({ ...t, name })),
      (tool, args) => rpc("mcpServer/tool/call", { threadId, server: "codex_apps", tool, arguments: args }),
      close,
    );
  } catch (error) {
    close();
    throw error;
  }
}

export const server = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("http"),
    url: z.url().refine((s) => {
      const u = new URL(s);
      return (
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash &&
        (u.protocol === "https:" ||
          (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)))
      );
    }),
  }),
  z.object({ kind: z.literal("stdio"), command: z.string().min(1), args: z.array(z.string()).default([]) }),
]);

export async function connect(config: z.infer<typeof server>, signal: AbortSignal) {
  const c = new Client({ name: "alongra", version: "0.1.0" });
  const transport =
    config.kind === "http"
      ? new StreamableHTTPClientTransport(new URL(config.url))
      : new StdioClientTransport({ ...config, stderr: "ignore" });
  const close = () => {
    void c.close().catch(() => {});
  };
  signal.throwIfAborted();
  signal.addEventListener("abort", close, { once: true });
  try {
    await c.connect(transport, { signal });
    const tools: ReadTool[] = [];
    let cursor: string | undefined;
    do {
      const page = await c.listTools({ cursor }, { signal });
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    return guarded(
      tools,
      (name, args) => c.callTool({ name, arguments: args }, undefined, { signal }),
      close,
    );
  } catch (error) {
    close();
    throw error;
  }
}
