import { z } from "zod";
import { structured } from "./brain.js";
import { checkScope, model, remote, resolveModel, type Models } from "./model-routes.js";
import { redact } from "./privacy.js";

export async function selectPlanner(
  models: Models,
  override: unknown,
  restricted: boolean,
  request: string,
  tools: string[],
  signal: AbortSignal,
  decide = structured,
) {
  const pool = models.implementers;
  if (override !== undefined || !pool?.length) {
    const chosen = override === undefined ? resolveModel(models, "planning") : model.parse(override);
    checkScope(chosen, restricted);
    return { chosen };
  }
  checkScope(models.orchestrator, restricted);
  const eligible = pool.filter((id) => !restricted || !remote(id));
  if (!eligible.length) checkScope(pool[0]!, restricted);
  signal.throwIfAborted();
  const result =
    eligible.length === 1
      ? { index: 0, reason: "Only eligible model" }
      : await decide(
          models.orchestrator,
          z.object({
            index: z
              .number()
              .int()
              .min(0)
              .max(eligible.length - 1),
            reason: z.string().min(1).max(240),
          }),
          "Choose a planner from the supplied models. Return its zero-based index and a short reason.",
          JSON.stringify({ request: redact(request), tools, models: eligible }),
          signal,
        );
  signal.throwIfAborted();
  const chosen = eligible[result.index];
  if (!chosen) throw Error("Planner outside approved pool");
  return {
    chosen,
    delegation: {
      by: eligible.length === 1 ? "Approved pool" : models.orchestrator,
      reason: redact(result.reason),
    },
  };
}
