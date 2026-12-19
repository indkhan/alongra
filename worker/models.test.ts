import test from "node:test";
import assert from "node:assert/strict";
import { parse, stringify } from "smol-toml";
import { privateReceipts, type Step } from "./jobs.js";
import { settings } from "./privacy.js";
import { config } from "./settings.js";
import { checkScope, models, resolveModel, route } from "./model-routes.js";
import { generate, parseOpenCode, quotaError } from "./providers.js";
import { definition } from "./crew-store.js";
import { FocusRecord } from "./record.js";
import { answer } from "./answer.js";
import { Attention } from "./attention.js";

test("legacy tags stay local and each task can select its own provider", () => {
  const local = models.parse({ orchestrator: "custom:v2" });
  assert.deepEqual(route(local.orchestrator), { provider: "ollama", id: "custom:v2" });
  assert.equal(resolveModel(local, "quick"), "");
  const values = {
    orchestrator: "codex::gpt-example",
    planning: "claude::sonnet",
    answers: "antigravity::gemini-example",
    crew: "opencode::provider/custom#large",
    quick: "console::free",
    deep: "anthropic::example",
  };
  const original = config.parse({
    models: values,
    local: { apps: ["calendar"] },
    servers: { files: { kind: "stdio", command: "reader" } },
  });
  const loaded = config.parse(parse(stringify(original)));
  assert.deepEqual(loaded, original);
  for (const role of ["answers", "planning", "quick", "deep", "crew"] as const)
    assert.equal(resolveModel(loaded.models, role), values[role]);
  assert.equal(
    definition.parse({ name: "Notes", instruction: "Organize", model: values.crew }).model,
    values.crew,
  );
});
test("subscription defaults cannot opt background review or scheduled Crew into cloud", () => {
  assert.deepEqual(models.parse({}), { orchestrator: "", search: "" });
  const m = models.parse({ orchestrator: "codex::gpt-example" });
  assert.equal(resolveModel(m, "answers"), m.orchestrator);
  assert.equal(resolveModel(m, "planning"), m.orchestrator);
  for (const role of ["quick", "deep", "crew"] as const) assert.equal(resolveModel(m, role), "");
  assert.equal(m.search, "");
  assert.equal(models.parse({ quick: "claude::haiku", deep: m.orchestrator }).deep, m.orchestrator);
  for (const invalid of [
    { orchestrator: "opencode::no-provider" },
    { answers: "unknown::bad" },
    { planning: "codex::--help" },
    { crew: "claude::haiku & echo unsafe" },
    { search: m.orchestrator },
    { orchestrator: "example:cloud" },
    { token: "secret" },
  ])
    assert.equal(models.safeParse(invalid).success, false);
  assert.throws(() => checkScope(m.orchestrator, true), /local-only/i);
});
test("OpenCode text events are assembled and tool or error responses fail closed", () => {
  const lines = [
    { type: "step_start" },
    { type: "text", part: { text: '{"answer":' } },
    { type: "text", part: { text: "42}" } },
  ];
  const events = lines.map((x) => JSON.stringify(x)).join("\n");
  assert.deepEqual(JSON.parse(parseOpenCode(events)), { answer: 42 });
  for (const type of ["tool_use", "error"])
    assert.throws(() => parseOpenCode(events + "\n" + JSON.stringify({ type })));
});
test("cancelled requests never start a provider", async () => {
  for (const value of [
    "codex::a",
    "claude::b",
    "antigravity::c",
    "opencode::d/e",
    "openai::f",
    "console::g",
    "anthropic::h",
  ])
    await assert.rejects(generate(value, "", "", {}, AbortSignal.abort()), { name: "AbortError" });
});
const revision = {
  t: "revision",
  ts: 10,
  source: "Inbox",
  account: "test",
  mode: "live",
  item: "private",
  revision: "one",
  title: "Workshop",
  text: "Confidential meeting",
  localOnly: true,
};
test("local-only evidence is kept out of remote answers, review batches and incoming triage", async (t) => {
  const r = new FocusRecord(":memory:", [], () => 100);
  t.after(() => r.close());
  r.ingest(revision);
  const attention = new Attention(
    r,
    {
      model: "openai::example",
      external: true,
      quick: async () => assert.fail(),
      deep: async () => assert.fail(),
    },
    () => 100,
  );
  assert.equal(await attention.process(new AbortController().signal), "local-only");
  r.ingest({ ...revision, item: "public", text: "Workshop at noon", localOnly: false });
  assert.equal(r.corpus().dreamBatch().length, 2);
  assert.deepEqual(
    r
      .corpus()
      .dreamBatch(true)
      .map((d) => d.text),
    ["Workshop at noon"],
  );
  let calls = 0;
  const response = await answer(r, "Workshop", {
    model: "claude::sonnet",
    async complete(context) {
      calls++;
      assert.doesNotMatch(context, /Confidential/);
      assert.match(context, /at noon/);
      return { answer: "noon", sources: [1] };
    },
  });
  assert.equal(calls, 1);
  assert.equal(response.sources.length, 1);
  assert.equal(response.sources[0]?.excerpt, "Workshop at noon");
});

test("a local-only pin blocks remote answers before model or embedding calls", async (t) => {
  const r = new FocusRecord(":memory:", {
    never: { apps: [], titles: [], urls: [], all: [] },
    local: { apps: ["Notes"], titles: [], urls: [], all: [] },
    agentPids: [],
  });
  t.after(() => r.close());
  r.ingest({
    t: "focus",
    pid: 1,
    hwnd: "a",
    ts: Date.now(),
    app: "Notes",
    title: "Meeting",
    selection: "Private",
  });
  r.ingest({ t: "hotkey", id: "handoff", ts: Date.now() });
  let calls = 0;
  await assert.rejects(
    answer(
      r,
      "Summarize",
      {
        model: "codex::example",
        complete: async () => {
          calls++;
          return { answer: "", sources: [] };
        },
      },
      {
        model: "embedding",
        embed: async () => {
          calls++;
          return [];
        },
      },
    ),
    /local-only/,
  );
  assert.equal(calls, 0);
});

test("cloud composition and replanning respect saved and current tool restrictions", () => {
  const page: Step = { kind: "site", target: "https://example.test/a", value: "", check: "" };
  const mcp: Step = { kind: "mcp", target: "notes", value: '{"tool":"read"}', check: "" };
  const job = (step: Step, localOnly?: boolean) => ({
    steps: [step],
    receipts: [{ key: "key", at: 1, verified: true, evidence: "Syllabus\nData", localOnly }],
  });
  const clean = settings.parse({});
  assert.equal(privateReceipts(job(mcp), clean), false);
  assert.equal(privateReceipts(job(mcp, true), clean), true);
  assert.equal(privateReceipts(job(mcp), settings.parse({ local: { apps: ["MCP/notes"] } })), true);
  assert.equal(privateReceipts(job(mcp), settings.parse({ never: { titles: ["read"] } })), true);
  assert.equal(privateReceipts(job({ ...mcp, value: "" }), clean), true);
  assert.equal(privateReceipts(job(page), settings.parse({ local: { urls: ["example.test"] } })), true);
  assert.equal(privateReceipts(job(page), settings.parse({ local: { titles: ["Syllabus"] } })), true);
});

test("quota messages identify the provider without echoing prompt data", () => {
  const result = "You've hit your 5-hour limit · resets 10:30pm (Europe/Berlin) private note";
  const error = quotaError("claude", JSON.stringify({ is_error: true, result }));
  assert.match(error!.message, /Claude Code quota.*10:30pm \(Europe\/Berlin\)/);
  assert.doesNotMatch(error!.message, /private note/);
  assert.equal(quotaError("claude", JSON.stringify({ is_error: false, result })), undefined);
  assert.throws(() => parseOpenCode('{"type":"error","status":429}'), /OpenCode quota/);
});

test("delegation stays in the approved pool and honors manual choices and local context", async () => {
  const { selectPlanner } = await import("./delegation.js");
  const m = models.parse({
    orchestrator: "codex::a",
    planning: "claude::sonnet",
    implementers: ["codex::b", "claude::haiku"],
  });
  const signal = new AbortController().signal;
  let calls = 0;
  const invoke = async (override: unknown, restricted = false, index = 1) =>
    selectPlanner(m, override, restricted, "Prepare the schedule", ["file"], signal, async (_, schema) => {
      calls++;
      return schema.parse({ index, reason: "Fits this task" }) as never;
    });
  assert.equal((await invoke("claude::sonnet")).chosen, "claude::sonnet");
  await assert.rejects(invoke(undefined, true), /local-only/);
  assert.equal(calls, 0);
  assert.deepEqual(await invoke(undefined), {
    chosen: "claude::haiku",
    delegation: { by: "codex::a", reason: "Fits this task" },
  });
  await assert.rejects(invoke(undefined, false, 2));
  assert.equal(calls, 2);
});
