import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { FocusRecord } from "./record.js";
const root = mkdtempSync(resolve("dist", "replay-"));
try {
  const APPDATA = join(root, "AppData", "Roaming"),
    LOCALAPPDATA = join(root, "AppData", "Local");
  for (const dir of [APPDATA, LOCALAPPDATA]) mkdirSync(dir, { recursive: true });
  const storage = join(root, ".alongra");
  mkdirSync(storage);
  writeFileSync(
    join(storage, "settings.toml"),
    '[models]\norchestrator="qwen3:4b"\nanswers="codex::fixture"\nplanning="claude::fixture"\nsearch="qwen3-embedding:0.6b"\ncrew="qwen3:4b"\n',
  );
  const record = new FocusRecord(join(storage, "alongra.sqlite"));
  const now = Date.now();
  record.ingest({
    t: "revision",
    ts: now,
    title: "Materials workshop",
    mode: "history",
    source: "Mail",
    account: "test",
    item: "kiln",
    revision: "one",
    text: "Can you draft a short label for the glaze test?",
  });
  const source = record.corpus().latest()[0]!;
  record.corpus().attention.save({
    id: "test-offer",
    scope: "test",
    source,
    refs: [source],
    type: "offer",
    title: "Draft a label for the glaze test",
    kind: "workshop labels",
    draft: "Glaze test · Cobalt on porcelain",
    quote: "Can you draft a short label for the glaze test?",
    model: "fixture",
    state: "open",
    created: now,
    updated: now,
    history: false,
    shadow: false,
    sure: true,
  });
  record.close();
  const result = spawnSync(process.execPath, ["dist/worker/live.js", "--desktop-replay"], {
    env: { ...process.env, USERPROFILE: root, HOME: root, APPDATA, LOCALAPPDATA },
    windowsHide: true,
    stdio: "inherit",
    timeout: 350000,
  });
  if (result.status !== 0) throw Error("Desktop replay failed");
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
