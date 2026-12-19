import "./fixtures/local-models.js";
import { Attention, configuredJudge } from "./attention.js";
import { FocusRecord } from "./record.js";
import assert from "node:assert/strict";
let failures = 0;
for (const test of [
  {
    name: "two destinations",
    past: [
      "Owner: I need a photo for both the dunes catalogue and the ivy field guide. Ask which collection before preparing any labels.",
    ],
    text: "Sam: Here it is. [image]",
    check: (x: string[], all: string[]) =>
      all.length === x.length && (!x.length || x.every((s) => /which|clarif|ask|confirm/i.test(s))),
  },
  {
    name: "late evidence",
    past: [
      "Owner: Once I get the ceramic photos I need to write alt text for the Alpine Archive.",
      "Jo: [image]",
    ],
    text: "Owner: Thank you, this is the missing ceramic photo for the Alpine Archive. I still need the alt text.",
    check: (x: string[]) => x.length === 1 && /alt text|description/i.test(x[0]!),
  },
  {
    name: "unrelated attachment",
    past: ["Owner: We need an audio clip for the kiln alarm model."],
    text: "Paz: This recording is my cousin singing for her birthday, just for fun. [audio]",
    check: (_: string[], all: string[]) => !all.length,
  },
  {
    name: "meeting directions",
    past: [],
    text: "[1s] Owner · I promise to prepare the route map.\n[8s] Morgan · I will bring the tent pegs for you.",
    check: (x: string[], all: string[]) =>
      all.some((s) => /mine.*map/i.test(s)) && all.some((s) => /theirs.*pegs/i.test(s)),
  },
]) {
  const r = new FocusRecord(":memory:");
  const judge = configuredJudge(),
    a = new Attention(r, judge);
  const base = {
    t: "revision",
    source: test.name === "meeting directions" ? "Wispr" : "Chat",
    thread: "test",
    title: "Studio",
    account: "abc",
    revision: "one",
  };
  try {
    test.past.forEach((text, i) =>
      r.ingest({ ...base, item: "past" + i, ts: Date.now() - 10000 + i, mode: "history", text }),
    );
    r.ingest({ ...base, item: "new", ts: Date.now(), mode: "live", text: test.text });
    const stage = await a.process(AbortSignal.timeout(120000));
    const cards = a.store.cards();
    const all = cards.map((c) => c.type + " " + c.title);
    const ok =
      stage !== "failed" &&
      test.check(
        cards.filter((c) => c.type === "offer").map((c) => c.title),
        all,
      );
    console.log(test.name, stage, all, ok ? "pass" : "FAIL");
    if (!ok) failures++;
  } finally {
    r.close();
  }
}
assert.equal(failures, 0);
