import "./fixtures/local-models.js";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FocusRecord } from "./record.js";
import { suggestSetup } from "./crew-panel.js";
import { Crew } from "./crew.js";
import { Jobs } from "./jobs.js";
import { Effects } from "./effects.js";
import { learnProcedure, projectCrew } from "./procedures.js";
import { Delivery } from "./delivery.js";
const root = mkdtempSync(join(tmpdir(), "alongra-week-"));
const pigments = ["ochre", "silver", "jade", "scarlet", "indigo", "pearl", "umber"];
const start = Date.parse("2032-03-26T08:00:00+01:00");
try {
  const draft = await suggestSetup(
    "Every weekday at 08:15 prepare an inventory snapshot and keep quiet.",
    [],
    new AbortController().signal,
  );
  assert.equal(draft.cadence, "weekday");
  assert.equal(draft.time, "08:15");
  assert.equal(draft.quiet, true);
  for (const [text, expected] of [
    ["At 16:45 every Sunday check supply levels.", "weekly"],
    ["At 09:30 every day summarize activity.", "daily"],
    ["Make a brief when I ask.", "manual"],
  ] as const) {
    const settings = await suggestSetup(text, [], new AbortController().signal);
    assert.equal(settings.cadence, expected);
    if (expected === "weekly") assert.equal(settings.day, 7);
  }
  console.log("Verified weekday, named day, daily and on-request setup");
  for (const [i, pigment] of pigments.entries()) {
    let now = start + i * 86400000 - (i >= 2 ? 3600000 : 0);
    const clock = () => now,
      r = new FocusRecord(join(root, "history"), [], clock);
    const effects = new Effects(root, r.policy, () => {}),
      jobs = new Jobs(r, effects, undefined, clock),
      crew = new Crew(r, jobs, undefined, clock);
    try {
      const db = r.corpus();
      if (!i) {
        db.attention.setting("since", "1");
        crew.save({
          name: "Kiln",
          instruction:
            "The catalog integration is unavailable. Use the current dispatch record to create pigment.txt with only the lowercase pigment name, no other text.",
          tools: ["file", "report"],
          reports: "quiet",
          trust: "auto",
          source: "Dispatch",
          schedule: {
            time: "08:00",
            zone: "Europe/Berlin",
            missed: "latest",
            days: [1, 2, 3, 4, 5, 6, 7],
            windowMinutes: 60,
          },
        });
      }
      r.ingest({
        t: "revision",
        ts: now,
        title: "Daily dispatch",
        source: "Dispatch",
        item: "assignment",
        account: "demo",
        text: "The selected pigment for this batch is " + pigment + ".",
        mode: "live",
        revision: String(i),
      });
      if (i === 3) now += 1800000;
      await jobs.recover();
      await crew.tick();
      await jobs.tick();
      await crew.tick();
      await jobs.tick();
      assert.equal(jobs.list().length, i + 1);
      const j = jobs.list()[0]!;
      assert.equal(j.state, "done");
      assert.equal(j.receipts.length, 1);
      assert.equal(readFileSync(join(root, "work", j.id, "pigment.txt"), "utf8").trim(), pigment);
      new Delivery(r, clock).heartbeat();
      assert.equal(db.attention.cards().length, 0);
      console.log("Verified local day", i + 1, j.crew?.reason, pigment);
      if (i === 6) {
        const p = await learnProcedure(r, new AbortController().signal, j.id);
        assert.ok(p);
        projectCrew(r, root);
        assert.match(readFileSync(join(root, "procedures", p.id, "SKILL.md"), "utf8"), /## Learned from/);
        console.log("Real-model example and skill projection verified");
        const arrival = (item: string, text: string) =>
          r.ingest({
            t: "revision",
            ts: now,
            title: "Dispatch",
            source: "Freight",
            item,
            account: "demo",
            text,
            mode: "live",
            revision: "one",
          });
        arrival("proposal", "Tentative date only. No shipment has been approved.");
        arrival("confirmed", "Shipping authorized. Dispatch batch Dune this evening.");
        const trial = crew.save({
          name: "Dock",
          source: "Freight",
          trigger: "Only on explicit shipping authorization for a named batch.",
          instruction: "Create batch.txt containing only the batch name.",
          tools: ["file"],
        });
        const n = jobs.list().length;
        const rehearsal = await crew.rehearse(trial);
        assert.equal(rehearsal.ready, true);
        assert.deepEqual(
          rehearsal.results.map((x) => x.act),
          [true, false],
        );
        assert.equal(jobs.list().length, n);
        crew.save(trial, trial.id, trial.version, "active", true);
        arrival("fresh", "Shipping authorized. Please dispatch batch Arctic.");
        await crew.tick();
        await jobs.tick();
        await crew.tick();
        assert.equal(jobs.list().length, n + 1);
        const next = jobs.list()[0]!;
        assert.equal(next.state, "pending");
        assert.equal(next.steps[0]!.value.trim(), "Arctic");
        console.log(
          "Rehearsed approval vs tentative message without action, then verified a fresh pending draft",
        );
        const editor = crew.save({ name: "Studio", instruction: "Write a plain text workshop label." });
        for (const [file, initial, correction, expected] of [
          ["stamp.txt", "vermilion", "Use cobalt instead", "cobalt"],
          ["code.txt", "189", "Change it to 571", "571"],
        ] as const) {
          const pending = await crew.direct(editor, `Create a file ${file} containing only ${initial}`);
          assert.ok(pending);
          const updated = await crew.direct(editor, correction, pending);
          assert.equal(updated?.id, pending.id);
          assert.equal(updated?.steps.find((s) => s.target === file)?.value, expected);
          assert.throws(() => jobs.approve(pending.id, pending.version));
          jobs.approve(updated!.id, updated!.version);
          await jobs.tick();
          assert.equal(readFileSync(join(root, "work", pending.id, file), "utf8"), expected);
        }
        console.log("Verified two in-place corrections, stale approval rejection and final file contents");
      }
    } finally {
      crew.close();
      await jobs.close();
      await effects.close();
      r.close();
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
