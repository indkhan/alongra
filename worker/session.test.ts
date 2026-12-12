import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Session } from "./session.js";
import { FocusRecord } from "./record.js";

test("session edits full owner turns, rejects stale edits and clears recalled sources on Forget", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "alongra-session-"));
  const r = new FocusRecord(":memory:");
  const messages: object[] = [];
  const s = new Session(r, (m) => messages.push(m), root);
  t.after(() => {
    s.close();
    r.close();
    rmSync(root, { recursive: true, force: true });
  });
  const note = { scope: "Choir", page: "projects", text: "A".repeat(2200) };
  await s.handle({ action: "remember", note });
  const [id] = r.corpus().latest("owner");
  assert.ok(id);
  assert.ok(
    messages.some((m) => "memory" in m && Array.isArray(m.memory) && m.memory[0].excerpt === note.text),
  );
  const edit = { action: "remember", note: { ...note, text: "Changed", replaces: id } };
  await s.handle(edit);
  await assert.rejects(s.handle(edit), /Stale correction/);
  s.forget(id);
  assert.deepEqual(r.corpus().latest("owner"), []);
  assert.ok(messages.some((m) => "answer" in m && m.answer === null));
});
test("stopping an outstanding request prevents publication", async (t) => {
  const r = new FocusRecord(":memory:");
  const messages: object[] = [];
  const s = new Session(r, (m) => messages.push(m));
  t.after(() => {
    s.close();
    r.close();
  });
  const pending = s.handle({ action: "ask", query: "unknown" });
  await s.handle({ action: "cancel" });
  await pending;
  assert.equal(
    messages.some((m) => "answer" in m && m.answer),
    false,
  );
  assert.deepEqual(messages.at(-1), { statusLine: "Stopped." });
});
