import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { z } from "zod";
import { codexServer } from "./mcp.js";
import { ModelError, modelId, route, type Provider, type Api } from "./model-routes.js";

type Cli = "claude" | "antigravity" | "opencode";
function executable(provider: Cli) {
  const name = provider === "antigravity" ? "agy" : provider;
  if (process.platform !== "win32") return name;
  const paths = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute);
  paths.push(join(homedir(), ".local", "bin"), join(process.env.LOCALAPPDATA ?? homedir(), "agy", "bin"));
  for (const dir of paths) {
    const file = join(dir, name + ".exe");
    if (existsSync(file)) return file;
    if (provider === "opencode") {
      const npm = join(dir, "node_modules/@opencode/cli/bin/opencode.exe");
      if (existsSync(npm)) return npm;
    }
  }
  throw new ModelError("Install " + name + " and refresh the provider.");
}

const opencodeConfig = JSON.stringify({
  agents: {
    alongra: {
      description: "Structured output only",
      mode: "primary",
      permissions: [{ action: "*", resource: "*", effect: "deny" }],
    },
  },
});
const agyConfig = JSON.stringify({
  toolPermission: "strict",
  permissions: {
    deny: ["read_file", "write_file", "command", "read_url", "execute_url", "mcp"].map((a) => a + "(*)"),
  },
});
export function quotaError(provider: Cli, output: string) {
  if (provider === "opencode" && /"status":\s*429\b/.test(output))
    return new ModelError("OpenCode quota reached. Switch models or check your provider plan.");
  if (provider !== "claude") return;
  try {
    const { is_error, result } = JSON.parse(output);
    if (!is_error || typeof result !== "string" || !/hit your .*limit|rate limit|usage limit/i.test(result))
      return;
    // Only reflect the time and zone, never raw provider output or prompt text.
    const reset = result.match(/resets (\d{1,2}:\d{2}(?:am|pm)? \([A-Za-z_]+\/[A-Za-z_]+\))/i);
    return new ModelError(
      "Claude Code quota reached. " +
        (reset ? "Resets " + reset[1] + ". " : "") +
        "Choose another model or try later.",
    );
  } catch {
    return;
  }
}
async function cli(provider: Cli, args: string[], signal: AbortSignal, input = "") {
  signal.throwIfAborted();
  const file = executable(provider);
  const env = { ...process.env };
  if (provider === "opencode") env.OPENCODE_CONFIG_CONTENT = opencodeConfig;
  if (provider === "claude") {
    // The subscription route must never pick up API billing from the parent shell.
    for (const name of Object.keys(env))
      if (/^(ANTHROPIC_|CLAUDE_CODE_USE_|CLAUDE_CODE_OAUTH_TOKEN)/i.test(name)) delete env[name];
  }
  const cwd = mkdtempSync(join(tmpdir(), "alongra-model-"));
  try {
    return await new Promise<string>((resolve, reject) => {
      const child = execFile(
        file,
        args,
        {
          cwd,
          signal,
          windowsHide: true,
          maxBuffer: 8 * 1024 * 1024,
          env,
        },
        (error, stdout) => {
          const limit = error && quotaError(provider, stdout);
          if (limit) reject(limit);
          else if (error)
            reject(new ModelError(provider + " failed. Check sign-in, CLI version, model access and quota."));
          else resolve(stdout);
        },
      );
      child.stdin?.on("error", () => {}).end(input);
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true, maxRetries: 2 });
  }
}

const endpoints = {
  openai: "https://api.openai.com/v1/",
  anthropic: "https://api.anthropic.com/v1/",
  console: "https://opencode.ai/inference/openai/v1/",
};
async function api(provider: Api, path: string, signal: AbortSignal, body?: object) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (provider !== "console" || body) {
    const key = (await import("./vault.js")).apiKey(provider);
    if (!key) throw new ModelError("Add the provider API key in Settings.");
    if (provider === "anthropic") {
      headers["x-api-key"] = key.reveal();
      headers["anthropic-version"] = "2023-06-01";
    } else headers.Authorization = "Bearer " + key.reveal();
  }
  const res = await fetch(endpoints[provider] + path, {
    method: body ? "POST" : "GET",
    signal,
    redirect: "error",
    headers,
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new ModelError("API returned " + res.status + ". Check the key, model and quota.");
  return res.json();
}

async function requireChatGPT(rpc: Awaited<ReturnType<typeof codexServer>>["rpc"]) {
  const account = z
    .object({ account: z.object({ type: z.string() }).nullable() })
    .parse(await rpc("account/read", {}));
  if (!account.account?.type.toLowerCase().startsWith("chatgpt"))
    throw new ModelError("Sign in with ChatGPT through Codex.");
}

async function requireClaudePlan(signal: AbortSignal) {
  const auth = JSON.parse(await cli("claude", ["auth", "status", "--json"], signal));
  if (!auth.loggedIn || auth.authMethod !== "claude.ai")
    throw new ModelError("Sign in to Claude Code with a Claude account.");
}

export async function catalog(provider: Provider, signal: AbortSignal) {
  const ids = (values: string[]) => [...new Set(values.filter((s) => modelId.safeParse(s).success))];
  if (provider === "codex") {
    const { rpc, close } = await codexServer(signal);
    try {
      await requireChatGPT(rpc);
      const list = z
        .object({ data: z.array(z.object({ model: z.string() })) })
        .parse(await rpc("model/list", { limit: 100 }));
      return ids(list.data.map((m) => m.model));
    } finally {
      close();
    }
  }
  if (provider === "claude") {
    await requireClaudePlan(signal);
    return ["sonnet", "opus", "haiku"];
  }
  if (provider === "openai" || provider === "anthropic" || provider === "console") {
    const list = z
      .object({
        data: z.array(
          z.object({
            id: z.string(),
            type: z.string().optional(),
            api: z.object({ responses: z.unknown().optional() }).optional(),
          }),
        ),
      })
      .parse(await api(provider, "models", signal));
    return ids(
      list.data
        .filter((m) =>
          provider === "console"
            ? m.type === "chat" && !!m.api?.responses
            : provider === "anthropic" || m.id.startsWith("gpt-"),
        )
        .map((m) => m.id)
        .sort(),
    );
  }
  if (provider === "ollama") {
    const response = await fetch("http://127.0.0.1:11434/api/tags", { redirect: "error", signal });
    return ids((await response.json()).models.map((m: { name: string }) => m.name));
  }
  if (provider === "antigravity") await cli(provider, ["login", "--status"], signal);
  const output = await cli(
    provider,
    provider === "opencode" ? ["models", "--standalone"] : ["models"],
    signal,
  );
  return ids(
    output
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/)[0]!)
      .filter((x) => provider !== "opencode" || x.includes("/")),
  );
}

async function codex(model: string, system: string, input: string, signal: AbortSignal) {
  let answer = "",
    threadId: string | undefined;
  let finish!: (value: string) => void;
  const done = new Promise<string>((resolve) => {
    finish = resolve;
  });
  const { rpc, close } = await codexServer(
    signal,
    (method, p) => {
      if (!threadId || p?.threadId !== threadId) return;
      if (method === "item/completed" && p.item.type === "agentMessage") answer = p.item.text;
      if (method === "turn/completed") finish(p.turn.status === "completed" ? answer : "");
    },
    () => finish(""),
  );
  try {
    await requireChatGPT(rpc);
    const started = z.object({ thread: z.object({ id: z.string() }), model: z.string() }).parse(
      await rpc("thread/start", {
        model,
        modelProvider: "openai",
        ephemeral: true,
        approvalPolicy: "never",
        sandbox: "read-only",
        environments: [],
        isolatedDynamicTools: true,
        dynamicTools: [],
        baseInstructions: system,
        developerInstructions: "Return JSON only.",
      }),
    );
    if (started.model !== model)
      throw new ModelError("Codex selected a different model. Refresh the catalog.");
    threadId = started.thread.id;
    await rpc("turn/start", { threadId, input: [{ type: "text", text: input }] });
    const result = await done;
    if (!result) throw new ModelError("Codex did not complete the turn. Check access and quota.");
    return result;
  } finally {
    close();
  }
}

export function parseOpenCode(output: string) {
  let text = "";
  for (const line of output.trim().split(/\r?\n/)) {
    const item = JSON.parse(line);
    if (item.type === "error" || item.type === "tool_use")
      throw quotaError("opencode", line) ?? new ModelError("OpenCode could not complete a text-only turn.");
    if (item.type === "text") text += item.part.text;
  }
  return text;
}

export async function generate(
  value: string,
  system: string,
  input: string,
  schema: object,
  cancel?: AbortSignal,
) {
  const { provider, id } = route(value);
  const timeout = AbortSignal.timeout(120000);
  const signal = cancel ? AbortSignal.any([cancel, timeout]) : timeout;
  signal.throwIfAborted();
  const instructions =
    system + "\nReturn only a JSON object matching this schema. Do not use tools.\n" + JSON.stringify(schema);
  const prompt = instructions + "\n\n" + input;
  try {
    let output: string;
    switch (provider) {
      case "codex":
        output = await codex(id, instructions, input, signal);
        break;
      case "claude": {
        await requireClaudePlan(signal);
        const r = JSON.parse(
          await cli(
            provider,
            [
              "-p",
              "--model",
              id,
              "--output-format",
              "json",
              "--tools",
              "",
              "--strict-mcp-config",
              "--disable-slash-commands",
              "--no-session-persistence",
              "--setting-sources",
              "",
              "--system-prompt",
              instructions,
            ],
            signal,
            input,
          ),
        );
        if (r.is_error)
          throw (
            quotaError(provider, JSON.stringify(r)) ??
            new ModelError("Claude Code declined the request. Check model access and quota.")
          );
        output = r.result;
        break;
      }
      case "antigravity": {
        const events = await cli(
          provider,
          [
            "--no-server",
            "--model",
            id,
            "--input-format",
            "stream-json",
            "--output-format",
            "stream-json",
            "--disable-slash-commands",
            "--settings",
            agyConfig,
            "--json-schema",
            JSON.stringify(schema),
          ],
          signal,
          JSON.stringify({ event: "user", message: { content: prompt } }) + "\n",
        );
        const r = events
          .trim()
          .split(/\r?\n/)
          .map((line) => JSON.parse(line))
          .find((e) => e.event === "result")?.result;
        if (r.status !== "SUCCESS") throw new ModelError("Antigravity did not complete the turn.");
        if (r.structured_output != null) return r.structured_output;
        output = r.response;
        break;
      }
      case "opencode":
        output = parseOpenCode(
          await cli(
            provider,
            ["run", "--standalone", "--archived", "--agent", "alongra", "--format", "json", "--model", id],
            signal,
            prompt,
          ),
        );
        break;
      case "console": {
        const r = await api(provider, "responses", signal, { model: id, store: false, instructions, input });
        if (r.status !== "completed") throw new ModelError("OpenCode Console did not complete the request.");
        output = r.output
          .filter((item: { type: string }) => item.type === "message")
          .flatMap((item: { content: unknown[] }) => item.content)
          .filter((part: { type: string }) => part.type === "output_text")
          .map((part: { text: string }) => part.text)
          .join("");
        break;
      }
      case "anthropic": {
        const r = await api(provider, "messages", signal, {
          model: id,
          max_tokens: 8192,
          system: instructions,
          messages: [{ role: "user", content: input }],
        });
        output = r.content
          .filter((part: { type: string }) => part.type === "text")
          .map((part: { text: string }) => part.text)
          .join("");
        break;
      }
      case "openai": {
        const r = await api(provider, "chat/completions", signal, {
          model: id,
          store: false,
          response_format: { type: "json_object" },
          messages: [
            { role: "developer", content: instructions },
            { role: "user", content: input },
          ],
        });
        output = r.choices[0].message.content;
        break;
      }
      default:
        throw Error();
    }
    return JSON.parse(output.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  } catch (e) {
    signal.throwIfAborted();
    if (e instanceof ModelError) throw e;
    throw new ModelError(provider + " returned no usable JSON. Test the model in Settings.");
  }
}

export async function connectProvider(provider: Provider) {
  if (provider === "openai" || provider === "anthropic" || provider === "console" || provider === "ollama")
    throw new ModelError("Use the provider settings.");
  const file = provider === "codex" ? "codex.exe" : executable(provider);
  const args = provider === "codex" || provider === "antigravity" ? ["login"] : ["auth", "login"];
  // Only the explicit Connect button opens an interactive provider console.
  await new Promise<void>((resolve, reject) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference='Stop'; Start-Process -FilePath $env:ALONGRA_LOGIN_EXE -ArgumentList $env:ALONGRA_LOGIN_ARGS",
      ],
      {
        cwd: homedir(),
        windowsHide: true,
        env: { ...process.env, ALONGRA_LOGIN_EXE: file, ALONGRA_LOGIN_ARGS: args.join(" ") },
      },
      (error) => (error ? reject(error) : resolve()),
    );
  });
}
