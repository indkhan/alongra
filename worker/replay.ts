import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { FocusRecord } from "./record.js";

const path = process.argv[2];
if (!path) throw new Error("Provide a synthetic JSONL replay file.");
const input = createInterface({ input: createReadStream(path) });
// Fixture timestamps are relative to the beginning of the replay.
let now = 0;
const record = new FocusRecord(":memory:", [], () => now);
try {
  for await (const line of input) {
    const event = JSON.parse(line);
    now = Math.max(now, event.ts);
    const pinned = record.ingest(event);
    if (pinned) console.log("Pinned for handoff:", pinned.focus);
  }
  console.log("Current focus:", record.current()?.focus);
  console.log("Search:", record.search(process.argv[3] ?? "survey"));
} finally {
  record.close();
}
