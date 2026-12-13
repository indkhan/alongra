import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";
import { dream } from "./dream.js";
import { Notebook } from "./notebook.js";
import { save } from "./accounts.js";
import { embedding } from "./brain.js";
import { recall } from "./recall.js";
const cases = [
  ["Sable", "Mira oversees soundproofing for the Sable migration.", "Who handles acoustics for Sable?"],
  ["Rainpath", "Joel calibrates the Rainpath salinity instruments.", "Who tunes salt sensors on Rainpath?"],
  [
    "Tide",
    "The Tide expedition stores its oxygen cylinders at Pier 8.",
    "Where are Tide breathing tanks kept?",
  ],
  [
    "Archive",
    "Noor manages conservation of the vellum archive.",
    "Who looks after parchment preservation in the archive?",
  ],
  ["Lake", "Keiko schedules deliveries across the lake by ferry.", "Who arranges lake transport?"],
  ["Quarry", "The quarry lease renews in September.", "When do we extend the quarry agreement?"],
] as const;
const root = mkdtempSync(join(tmpdir(), "alongra-eval-")),
  path = join(root, "db");
let r = new FocusRecord(path);
try {
  for (const [item, text] of cases) save(r, { source: "Inbox", account: "test", item, title: item, text });
  const added = await dream(r, new Notebook(r, join(root, "memory")), new AbortController().signal);
  console.log("Grounded notes", added);
  assert.ok(added);
  r.close();
  r = new FocusRecord(path);
  assert.equal(r.corpus().dreamBatch().length, 0);
  let hits = 0,
    first = 0;
  for (const [, text, question] of cases) {
    const result = await recall(r, question, embedding());
    assert.ok(result.semantic);
    const pos = result.hits.findIndex(
      (d) => d.text.includes(text) || d.dependencies?.some((id) => r.corpus().evidence(id)?.text === text),
    );
    if (pos === 0) first++;
    if (pos >= 0 && pos < 3) hits++;
  }
  console.log("Fresh questions", cases.length, "top one", first, "top three", hits);
  assert.equal(hits, cases.length);
} finally {
  r.close();
  rmSync(root, { recursive: true, force: true });
}
