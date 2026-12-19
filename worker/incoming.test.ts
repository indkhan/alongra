import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { WhatsApp, segments, mediaFile, wispr } from "./incoming.js";
import { FocusRecord } from "./record.js";
test("voice notes keep distinct identity, edits supersede and deletion withdraws without reading outside media", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "wa-"));
  const db = new DatabaseSync(join(root, "wacli.db"));
  const r = new FocusRecord(":memory:");
  t.after(() => {
    db.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  mkdirSync(join(root, "media"));
  const path = join(root, "media", "note.ogg");
  writeFileSync(path, "fixture");
  assert.throws(() => mediaFile(root, join(root, "wacli.db")));
  db.exec(
    "CREATE TABLE messages(chat_jid,chat_name,msg_id,sender_name,ts,from_me,text,media_type,media_caption,local_path,downloaded_at,revoked,deleted_for_me,deleted_at,edited_ts,payload_purged_at)",
  );
  const add = db.prepare(
    "INSERT INTO messages(chat_jid,msg_id,ts,text,local_path,media_type) VALUES('a',?,?,?,?,'audio')",
  );
  const now = Math.floor(Date.now() / 1000);
  add.run("first", now, "history", null);
  let count = 0;
  const reader = () =>
    new WhatsApp(r, root, "one", async () => {
      count++;
      return "spoken";
    });
  const live = reader();
  const sig = new AbortController().signal;
  await live.scan(sig);
  add.run("second", now, "one", path);
  add.run("third", now, "two", path);
  assert.equal((await live.scan(sig)).added, 2);
  assert.equal(count, 2);
  assert.equal(r.corpus().latest().length, 3);
  const second = r
    .corpus()
    .latest()
    .find((id) => r.corpus().evidence(id)!.text.includes("one"))!;
  assert.equal(r.corpus().evidence(second)?.mode, "live");
  db.prepare("UPDATE messages SET edited_ts=?, text='edited' WHERE msg_id='second'").run(now);
  db.prepare("UPDATE messages SET deleted_at=?,revoked=1 WHERE msg_id='third'").run(now);
  await reader().scan(sig);
  assert.ok(!r.corpus().attention.current(second));
  assert.equal(r.corpus().latest().length, 2);
  assert.equal(r.search("edited").length, 1);
  add.run("fourth", now, "late", path);
  const interrupted = new WhatsApp(r, root, "one", async () => {
    db.exec("UPDATE messages SET revoked=1 WHERE msg_id='fourth'");
    return "withdrawn transcript";
  });
  await interrupted.scan(sig);
  assert.equal(r.search("withdrawn").length, 0);
  assert.equal(r.corpus().latest().length, 2);
  add.run("newest", now + 1, "newest audio", path);
  add.run("backfill", now - 60, "older import", path);
  await live.scan(sig, 1, false, true);
  assert.equal(r.search("newest audio").length, 1);
  assert.equal(r.search("older import").length, 0);
});
test("Wispr keeps legacy channels separate from refined speaker assignments", () => {
  const entries = ["Local 1", "Remote 1", "Speaker 1", "Speaker 2"]
    .map((speaker) => JSON.stringify({ speaker, text: "word" }))
    .join("\n");
  const labels = segments(
    entries,
    JSON.stringify({
      assignments: { "1": { user: "a" }, "2": "b" },
      people: { a: { origin: "self" }, b: { name: "Lee" } },
    }),
  );
  assert.deepEqual(
    labels.split("\n").map((line) => line.split(" ")[1]),
    ["Owner", "Participant", "Owner", "Lee"],
  );
});
test("Wispr requires finalized, readable meetings, speaker channels and withdrawal", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "wispr-"));
  const db = new DatabaseSync(join(root, "flow.sqlite"));
  const r = new FocusRecord(":memory:");
  t.after(() => {
    db.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  db.exec(
    "CREATE TABLE Meetings(id,title,modifiedAt,endedAt,isDeleted,finalized,transcriptReady,summaryReady,refineStatus,historyLocked,contentWithheld,summary,calendarEventExternalId,speakerMap);INSERT INTO Meetings VALUES('m','Repair','x',1234,0,1,1,0,'complete',0,0,'Test',null,null)",
  );
  const load = () =>
    wispr(r, root, 100, async () =>
      segments(
        '{"speaker":{"source":"mic"},"text":"I promised","startRecordingMs":2000}\n{"speaker":{"source":"system"},"text":"thank you"}',
      ),
    );
  assert.equal((await load()).added, 0);
  db.exec("UPDATE Meetings SET summaryReady=1");
  assert.equal((await load()).added, 1);
  assert.match(r.corpus().evidence(r.corpus().latest()[0]!)!.text, /2s\] Owner.*\n.*Participant/);
  db.exec("UPDATE Meetings SET isDeleted=1");
  await load();
  assert.equal(r.corpus().latest().length, 0);
  db.exec("UPDATE Meetings SET isDeleted=0,modifiedAt='y'");
  await wispr(r, root, 100, async () => {
    db.exec("UPDATE Meetings SET contentWithheld=1");
    return "withdrawn meeting";
  });
  assert.equal(r.corpus().latest().length, 0);
});
