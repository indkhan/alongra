// The local integration checks must never consume the owner's subscriptions.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stringify } from "smol-toml";
const root = mkdtempSync(join(tmpdir(), "alongra-local-models-"));
const dir = join(root, ".alongra");
mkdirSync(dir);
const text = "qwen3:4b";
writeFileSync(
  join(dir, "settings.toml"),
  stringify({ models: { orchestrator: text, quick: text, deep: text, crew: text } }),
);
process.env.USERPROFILE = process.env.HOME = root;
process.on("exit", () => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
