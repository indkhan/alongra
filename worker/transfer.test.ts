import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  existsSync,
  mkdirSync,
  rmSync,
  realpathSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Handoff } from "./handoff.js";
import { FocusRecord } from "./record.js";
import { originalMedia, WhatsApp } from "./incoming.js";
import { Jobs } from "./jobs.js";
import { Effects } from "./effects.js";
import { Delivery } from "./delivery.js";
import { projectChecks, releaseInput, verifyProject } from "./project-checks.js";
import { hash } from "./store.js";

for (const outcome of [
  "passed",
  "failed",
  "withdrawn",
  "changed",
  "copy changed",
  "superseded",
  "stop",
] as const)
  test("WhatsApp original to a T3 project with a real test · " + outcome, async (t) => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "alongra-transfer-")));
    const folder = join(root, "whatsapp");
    const cwd = join(root, "project");
    mkdirSync(cwd);
    mkdirSync(join(folder, "media"), { recursive: true });
    const db = new DatabaseSync(join(folder, "wacli.db"));
    const r = new FocusRecord(":memory:");
    const effects = new Effects(root, r.policy, () => {}, r);
    let clock = Date.now();
    const jobs = new Jobs(
      r,
      effects,
      () => {},
      () => clock,
    );
    const delivery = new Delivery(r, () => clock);
    delivery.s.setting("since", String(clock));
    t.after(async () => {
      await jobs.close();
      await effects.close();
      r.close();
      db.close();
      rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    });
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd, windowsHide: true, encoding: "utf8" });
    git("init", "-q");
    writeFileSync(join(cwd, "package.json"), "{}");
    writeFileSync(
      join(cwd, "verify.test.cjs"),
      "const fs=require('node:fs');require('node:assert/strict').equal(fs.readFileSync('result.txt','utf8'),'ready and valid');",
    );
    git("add", ".");
    git("-c", "user.name=Replay", "-c", "user.email=replay@example.invalid", "commit", "-qm", "fixture");
    const source = join(folder, "media", "note.wav");
    const sample = Buffer.alloc(8044);
    sample.write("RIFF");
    sample.writeUInt32LE(8036, 4);
    sample.write("WAVEfmt ", 8);
    sample.writeUInt32LE(16, 16);
    sample.writeUInt16LE(1, 20);
    sample.writeUInt16LE(1, 22);
    sample.writeUInt32LE(8000, 24);
    sample.writeUInt32LE(16000, 28);
    sample.writeUInt16LE(2, 32);
    sample.writeUInt16LE(16, 34);
    sample.write("data", 36);
    sample.writeUInt32LE(8000, 40);
    for (let i = 0; i < 4000; i++) sample.writeInt16LE(Math.round(1000 * Math.sin(i / 4)), 44 + 2 * i);
    writeFileSync(source, sample);
    db.exec(
      "CREATE TABLE messages(chat_jid,chat_name,msg_id,sender_name,ts,from_me,text,media_type,media_caption,local_path,downloaded_at,revoked,deleted_for_me,deleted_at,edited_ts,payload_purged_at)",
    );
    db.prepare(
      "INSERT INTO messages(chat_jid,msg_id,ts,text,local_path,media_type) VALUES('a','1',?,'recording',?,'audio')",
    ).run(Math.floor(Date.now() / 1000), source);
    await new WhatsApp(r, folder, "linked").recent(new AbortController().signal);
    const media = r.corpus().recentMedia()[0]!;
    assert.deepEqual(originalMedia(r, folder, media.id).bytes, sample);
    assert.equal(r.corpus().attention.setting("wa:" + hash("linked")), undefined);
    let sent = 0,
      status = "running",
      file = "",
      run = "run";
    effects.t3 = new Handoff(async ([op], _cwd, prompt) => {
      if (op === "list")
        return [
          {
            projectId: "abc",
            threadId: "xyz",
            latestRunId: run,
            status,
            title: "Example",
            link: "https://app.t3.codes/threads/local/xyz",
          },
        ];
      if (op === "show") return { messages: ["done"] };
      assert.equal(op, "start");
      sent++;
      const names = JSON.parse(prompt!.split("Authorized inputs: ")[1]!.split("\n")[0]!);
      file = join(cwd, names[0]);
      assert.deepEqual(readFileSync(file), sample);
      assert.ok(!git("status", "--short").includes("original"));
      assert.ok(!prompt!.includes(source));
      assert.ok(prompt!.includes(JSON.stringify({ file: "result.txt", contains: "ready" })));
      return { threadId: "xyz", runId: "run" };
    });
    const check = projectChecks(cwd)[0]!;
    assert.equal(check.name, "node --test");
    const j = jobs.propose(
      "Use this audio",
      "codex::fixture",
      {
        summary: "Implement",
        steps: [
          {
            kind: "t3",
            target: cwd,
            check: "ready",
            value: JSON.stringify({
              project: "abc",
              brief: "Use audio",
              output: "result.txt",
              media: media.id,
              test: check,
            }),
          },
        ],
      },
      media.id,
    );
    if (outcome === "withdrawn") db.exec("UPDATE messages SET revoked=1");
    if (outcome === "changed") writeFileSync(source, "replacement");
    jobs.approve(j.id, j.version);
    await jobs.tick();
    if (outcome === "withdrawn" || outcome === "changed") {
      assert.equal(sent, 0);
      assert.throws(() => originalMedia(r, folder, media.id));
      assert.equal(r.corpus().stagedInputs().length, 0);
      return;
    }
    assert.equal(sent, 1);
    assert.ok(existsSync(file));
    assert.equal(jobs.get(j.id).state, "unconfirmed");
    clock += 16000;
    await jobs.tick();
    assert.equal(jobs.get(j.id).receipts[0]?.pending, true);
    delivery.heartbeat();
    assert.equal(delivery.s.cards().length, 0);
    status = "waiting";
    clock += 16000;
    await jobs.tick();
    delivery.heartbeat();
    assert.equal(jobs.get(j.id).receipts[0]?.needsInput, true);
    assert.equal(jobs.get(j.id).receipts[0]?.pending, true);
    assert.equal(jobs.get(j.id).receipts[0]?.t3Link, "https://app.t3.codes/threads/local/xyz");
    assert.equal(delivery.s.cards().filter((c) => delivery.valid(c)).length, 1);
    if (outcome === "stop" || outcome === "copy changed" || outcome === "superseded") {
      if (outcome === "stop") jobs.cancel(j.id);
      if (outcome === "copy changed") writeFileSync(file, "changed");
      if (outcome === "superseded") run = "other";
      clock += 16000;
      await jobs.tick();
      const current = jobs.get(j.id);
      assert.equal(current.state, outcome === "stop" ? "cancelled" : "unconfirmed");
      assert.equal(current.receipts[0]?.verified, false);
      assert.equal(r.corpus().pendingHandoffs().length, 0);
      assert.equal(sent, 1);
      return;
    }
    writeFileSync(join(cwd, "result.txt"), outcome === "passed" ? "ready and valid" : "ready but invalid");
    status = "completed";
    clock += 16000;
    await jobs.tick();
    const result = jobs.get(j.id);
    delivery.heartbeat();
    assert.equal(delivery.s.cards().filter((c) => delivery.valid(c)).length, 1);
    assert.equal(result.state, outcome === "passed" ? "done" : "unconfirmed", result.receipts[0]?.evidence);
    assert.match(result.receipts[0]!.evidence, new RegExp("node --test " + outcome));
    clock += 16000;
    await jobs.tick();
    assert.equal(jobs.get(j.id).version, result.version);
    assert.equal(sent, 1);
    releaseInput(r.corpus().stagedInputs()[0]!.input);
    assert.equal(existsSync(file), false);
    assert.deepEqual(readFileSync(source), sample);
    assert.equal((await verifyProject(cwd, { ...check, binding: "changed" })).passed, false);
  });
