import { FocusRecord } from "./record.js";
import { Attention } from "./attention.js";
import assert from "node:assert/strict";
const record = new FocusRecord(":memory:");
const start = performance.now();
try {
  const base = {
    t: "revision",
    source: "Archive",
    account: "abc",
    title: "Archive",
    text: "A prior observation",
    mode: "history",
    revision: "one",
  };
  for (let i = 0; i < 80000; i++)
    record.ingest({ ...base, ts: 10 + i, item: String(i), thread: String(i % 300) });
  const s = record.corpus().attention;
  assert.equal(s.next(Date.now()), undefined);
  s.history(20);
  for (let i = 0; i < 1000; i++)
    record.ingest({
      t: "focus",
      hwnd: "1",
      pid: 1,
      title: "page",
      app: "editor",
      text: "Change " + i,
      ts: Date.now(),
    });
  const e = {
    ...base,
    source: "Inbox",
    mode: "live",
    ts: Date.now(),
    item: "latest",
    title: "Kiln maintenance",
    text: "Could you prepare the inspection log?",
  };
  for (let i = 0; i < 100; i++) record.ingest(e);
  let quick = 0;
  const engine = new Attention(record, {
    model: "deterministic",
    quick: async () => {
      quick++;
      return { consider: true, sure: true, reason: "requested" };
    },
    deep: async () => ({
      findings: [
        {
          title: "Prepare the log",
          quote: e.text,
          type: "offer",
          kind: "writing",
          previous: 0,
          due: "",
          draft: "",
        },
      ],
    }),
  });
  const ready = performance.now();
  const stage = await engine.process(new AbortController().signal);
  console.log({
    loadMs: Math.round(ready - start),
    dispatchMs: Math.round(performance.now() - ready),
    stage,
    stats: s.stats(),
  });
  assert.equal(stage, "offer");
  assert.equal(quick, 1);
  assert.equal(s.cards().length, 1);
  assert.equal(s.stats().find((r) => r.stage === "superseded")?.count, 999);
} finally {
  record.close();
}
