import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "smol-toml";
import { settings } from "./privacy.js";

export const home = join(homedir(), ".alongra");
export function loadSettings() {
  const path = join(home, "settings.toml");
  return settings.parse(existsSync(path) ? parse(readFileSync(path, "utf8")) : {});
}
