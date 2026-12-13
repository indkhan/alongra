import test from "node:test";
import assert from "node:assert/strict";
import { hash } from "./store.js";
import { mkdirSync } from "node:fs";
import { Calls, CallGate, notetaker } from "./calls.js";
import { FocusRecord } from "./record.js";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setImmediate } from "node:timers/promises";
test("interrupted Whisper resumes from opted-in storage without a live offer", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "call-retry-")),
    r = new FocusRecord(":memory:");
  const item = "12ab5678-9876-1234-9876-123456789012",
    key = hash("Call", "local", item);
  mkdirSync(join(root, "calls"));
  writeFileSync(join(root, "calls", item + ".flac"), "fixture");
  r.ingest({
    t: "revision",
    ts: 1,
    source: "Call",
    item,
    account: "local",
    title: "Room",
    text: "",
    revision: "audio",
    mode: "live",
    localOnly: true,
  });
  const c = new Calls(
    r,
    root,
    () => {},
    () => {},
    undefined,
    () => false,
    async () => "Recovered",
  );
  t.after(async () => {
    await c.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  assert.equal(r.corpus().has(hash(key, "transcript")), false);
  c.arm(true);
  await setImmediate();
  assert.equal(r.corpus().evidence(hash(key, "transcript"))?.mode, "reconnect");
});
const s = { app: "Zoom.exe", title: "Room", pid: 7, hwnd: "10", controls: true, duplex: true };
test("duplex and real call controls must remain continuously present, independent of title", () => {
  for (const bad of [
    { ...s, duplex: false },
    { ...s, controls: false },
    { ...s, app: "Video.exe" },
    undefined,
  ]) {
    const g = new CallGate();
    for (let i = 0; i < 75; i++) assert.equal(g.check(bad, i * 1000, false), undefined);
  }
  const g = new CallGate();
  for (let i = 0; i < 60; i++) assert.equal(g.check(s, i * 1000, false), undefined);
  assert.ok(g.check(s, 60000, false));
  assert.equal(g.check(s, 61000, true), undefined);
  assert.equal(g.check(s, 62000, false), undefined);
  assert.equal(g.check(s, 130000, false), undefined);
});
test("Wispr busy and unknown states block backup", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wispr-")),
    path = join(dir, "flow.sqlite");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = new DatabaseSync(path);
  assert.equal(notetaker(path), true);
  db.exec(
    "CREATE TABLE Meetings(isDeleted,serverRecordingLive,endedAt,finalized); INSERT INTO Meetings VALUES(0,0,NULL,0)",
  );
  assert.ok(notetaker(path));
  db.exec("UPDATE Meetings SET endedAt=10,finalized=1");
  assert.ok(!notetaker(path));
  db.close();
});
for (const forget of [false, true])
  test(
    "opt in, yield to Wispr, purge audio and " +
      (forget ? "reject stale transcription" : "retain local transcript"),
    async (t) => {
      const dir = mkdtempSync(join(tmpdir(), "calls-")),
        r = new FocusRecord(":memory:");
      let file = "",
        busy = false,
        finish!: (value: string) => void;
      const transcript = new Promise<string>((resolve) => {
        finish = resolve;
      });
      const c = new Calls(
        r,
        dir,
        () => {},
        () => {},
        (_, path) => {
          file = path;
          writeFileSync(path, "synthetic");
          let stop!: () => void;
          const done = new Promise<boolean>((resolve) => {
            stop = () => resolve(true);
          });
          return { stop, done };
        },
        () => busy,
        async () => transcript,
      );
      t.after(async () => {
        finish("");
        await c.close();
        r.close();
        rmSync(dir, { recursive: true, force: true });
      });
      for (let i = 0; i <= 60; i++) c.observe(s, i * 1000);
      assert.ok(!c.recording);
      c.arm(true);
      for (let i = 70; i <= 130; i++) c.observe(s, i * 1000);
      assert.ok(c.recording);
      busy = true;
      c.observe(s, 132000);
      await setImmediate();
      assert.ok(!c.recording);
      if (forget) {
        r.forget(r.corpus().latest("Call")[0]!);
        c.clean();
      }
      finish("Owner · We're ready.");
      await setImmediate();
      if (!forget) {
        const id = r.corpus().latest("Call")[0]!,
          d = r.corpus().evidence(id)!;
        assert.ok(d.localOnly && d.untrusted);
        assert.match(d.text, /ready/);
        r.forget(id);
        c.clean();
      }
      assert.ok(file && !existsSync(file));
      assert.deepEqual(r.corpus().latest("Call"), []);
    },
  );
