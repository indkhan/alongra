import { readFileSync } from "node:fs";
import { FocusRecord } from "./record.js";
import { embedding, assistant } from "./brain.js";
import { answer } from "./answer.js";
import { save } from "./accounts.js";

const fixtures = JSON.parse(readFileSync("docs/handoff-cases.json", "utf8"));
const cases = [
  {
    id: "unrelated",
    texts: ["The observatory issues cobalt passes for the west stairwell."],
    question: "Who signed the contract for the train station?",
    match: /couldn’t verify/i,
    abstain: true,
  },
  {
    id: "before-clarification",
    texts: fixtures.cases.find((c: { id: string }) => c.id === "later-thanks").events.slice(0, 3),
    question: "Which project was audio B for? If uncertain, say so.",
    match:
      /couldn’t verify|unclear|ambiguous|unknown|uncertain|either|both|cannot|not (clear|specified|enough)/i,
  },
  {
    id: "changed-deadline",
    texts: ["Die Abgabe ist am Montag.", "Korrektur: Die Abgabe ist jetzt am Donnerstag."],
    question: "When is the submission due? Answer in English.",
    match: /Thursday/i,
  },
  {
    id: "unfamiliar",
    texts: ["The observatory issues cobalt passes for the west stairwell. The lift takes ivory badges."],
    question: "Welche Farbe brauche ich für den Aufzug?",
    match: /elfenbein|ivory/i,
  },
  {
    id: "late-evidence",
    texts: fixtures.cases.find((c: { id: string }) => c.id === "later-thanks").events,
    question: "Which project was audio B for? If uncertain, say so.",
    match: /voice lab/i,
  },
];
for (const c of cases) {
  const r = new FocusRecord(":memory:");
  try {
    for (const [i, text] of c.texts.entries())
      save(r, {
        source: "Inbox",
        account: "test",
        title: "Message",
        item: c.id === "changed-deadline" ? "a" : String(i),
        ts: i + 1,
        text,
      });
    const result = await answer(r, c.question, assistant("qwen3:4b"), embedding());
    const ok =
      (c.abstain ? !result.sources.length : !!result.sources.length || c.id === "before-clarification") &&
      c.match.test(result.text) &&
      result.semantic &&
      result.text.length < 180 &&
      (c.id !== "late-evidence" || result.sources.some((s) => s.ts === 4));
    console.log(c.id, ok ? "pass" : "FAIL", result.text.slice(0, 200), result.sources.length);
    if (!ok) process.exitCode = 1;
  } finally {
    r.close();
  }
}
