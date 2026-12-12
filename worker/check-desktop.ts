import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const root = mkdtempSync(resolve("dist", "replay-"));
try {
  const APPDATA = join(root, "AppData", "Roaming"),
    LOCALAPPDATA = join(root, "AppData", "Local");
  for (const dir of [APPDATA, LOCALAPPDATA]) mkdirSync(dir, { recursive: true });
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
