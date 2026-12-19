import { z } from "zod";

// A double colon cannot occur in a legacy Ollama name (including tags).
export const apis = z.enum(["openai", "anthropic", "console"]);
export type Api = z.infer<typeof apis>;
export const providers = z.enum(["codex", "claude", "antigravity", "opencode", ...apis.options, "ollama"]);
export type Provider = z.infer<typeof providers>;
export const modelId = z
  .string()
  .max(200)
  .regex(/^[\w][\w./-]*(?::[\w.-]+)?(?:#[\w.-]+)?$/);
const local = z
  .string()
  .regex(/^[\w./-]+(:[\w.-]+)?$/)
  .refine((m) => !m.endsWith("-cloud") && !m.endsWith(":cloud"));
export function route(value: string) {
  const pos = value.indexOf("::");
  if (pos === -1) return { provider: "ollama" as const, id: local.parse(value) };
  const provider = providers.exclude(["ollama"]).parse(value.slice(0, pos));
  const id = modelId.parse(value.slice(pos + 2));
  if (provider === "opencode" && !/^[^/]+\/[^/]/.test(id)) throw Error("Use provider/model");
  return { provider, id };
}
export const remote = (value: string) => value.includes("::");
export const model = z.string().refine((s) => {
  try {
    route(s);
    return true;
  } catch {
    return false;
  }
});
export const models = z.strictObject({
  orchestrator: model.or(z.literal("")).default(""),
  answers: model.optional(),
  planning: model.optional(),
  implementers: z
    .array(model)
    .refine((ids) => new Set(ids).size === ids.length)
    .optional(),
  crew: model.optional(),
  quick: model.optional(),
  deep: model.optional(),
  search: local.or(z.literal("")).default(""),
  listening: z
    .string()
    .regex(/^[\w][\w.-]{0,100}$/)
    .optional(),
});
export type Models = z.infer<typeof models>;
export function resolveModel(m: Models, role: "quick" | "deep" | "answers" | "planning" | "crew") {
  if (role === "quick" || role === "deep" || role === "crew") return m[role] ?? "";
  return m[role] ?? m.orchestrator;
}
export class ModelError extends Error {}
export function checkScope(model: string, restricted: boolean) {
  if (restricted && remote(model))
    throw new ModelError("This context is local-only. Remove it before using a cloud model.");
}
