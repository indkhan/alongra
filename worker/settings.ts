import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, isAbsolute } from "node:path";
import { parse, stringify } from "smol-toml";
import { z } from "zod";
import { models } from "./model-routes.js";
import { settings } from "./privacy.js";
import { server } from "./mcp.js";

export const home = join(homedir(), ".alongra");
const path = join(home, "settings.toml");
export const name = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,62}$/)
  .refine((n) => !["constructor", "prototype"].includes(n));
export const config = settings
  .extend({
    listeningPython: z.string().refine(isAbsolute).optional(),
    models: models.prefault({}),
    servers: z.record(name, server).default({}),
  })
  .strict();
export function configuration() {
  return config.parse(existsSync(path) ? parse(readFileSync(path, "utf8")) : {});
}
export function loadSettings() {
  const { models, servers, listeningPython, ...policy } = configuration();
  return policy;
}

export function changeModels(value: unknown) {
  const c = configuration();
  c.models = models.extend({ orchestrator: models.shape.orchestrator.refine(Boolean) }).parse(value);
  writeFileSync(path + ".tmp", stringify(c));
  renameSync(path + ".tmp", path);
  return c.models;
}

export function changeServer(key: unknown, value: unknown) {
  const n = name.parse(key);
  const c = configuration();
  if (value === null) delete c.servers[n];
  else c.servers[n] = server.parse(value);
  writeFileSync(path + ".tmp", stringify(c));
  renameSync(path + ".tmp", path);
  return Object.keys(c.servers);
}
