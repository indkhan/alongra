import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { z } from "zod";
export async function listen(path: string, signal: AbortSignal) {
  const { stdout } = await promisify(execFile)(
    process.env.ALONGRA_PYTHON || "python",
    [resolve("worker/listen.py"), path],
    { windowsHide: true, timeout: 1800000, signal, maxBuffer: 16000000 },
  );
  const segments = z
    .array(z.object({ start: z.number().nonnegative(), end: z.number().nonnegative(), text: z.string() }))
    .min(1)
    .parse(JSON.parse(stdout));
  return segments.map((s) => "[" + s.start.toFixed(1) + "s] " + s.text).join("\n");
}
