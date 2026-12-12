import { test } from "node:test";
import assert from "node:assert/strict";
import { FocusRecord } from "./record.js";
import { settings } from "./privacy.js";
import { readWindow, Watching, type Reader } from "./sensor.js";

const window = { hwnd: "1", pid: 42, monitor: 1, app: "Reader", title: "Garden", fullscreen: false };
const probe = { window, idle: 0, quiet: false, presenting: false };
const url = "https://library.example/books/12";
const focus = { t: "focus", ts: 100, ...window, url };
const revision = {
  t: "revision",
  ts: 40,
  source: "Archive",
  account: "me",
  item: "a",
  revision: "r1",
  title: "Book",
  text: "Vergissmeinnicht",
  mode: "history",
  url,
};
const hotkey = { t: "hotkey", ts: 111, id: "handoff" };

test("history and reconnect merge revisions, keep distinct accounts and never redirect handoff", (t) => {
  const r = new FocusRecord(":memory:", [], () => 200);
  t.after(() => r.close());
  r.ingest({ ...revision, localOnly: true });
  r.ingest({ ...revision, mode: "reconnect" });
  r.ingest({ ...revision, revision: "r2", text: "Löwenzahn" });
  r.ingest(focus);
  assert.equal(r.now()?.object.level, "sure");
  assert.equal(r.now()?.localOnly, true);
  const pin = r.ingest(hotkey)!;
  assert.equal(pin.ref, r.search("Löwenzahn")[0].item);
  r.ingest({ ...revision, account: "other" });
  assert.equal(r.search("Vergissmeinnicht").length, 2);
  assert.equal(r.search("Book").length, 3);
  assert.equal(r.pinned()?.id, pin.id);
  r.ingest({ ...focus, ts: 120 });
  assert.equal(r.now()?.object.level, "likely");
  assert.equal(r.search("Book")[0].ingested, 200);
});

test("redact selection, focused text, URLs, cards, API keys, bearer and OTP before FTS", (t) => {
  const r = new FocusRecord(":memory:", [], () => 200);
  t.after(() => r.close());
  r.ingest({
    ...focus,
    url: url + "?q=hiddenpath",
    text: "Public 4111 1111 1111 1111 Authorization: Bearer plumtree",
    selection: "api_key=dewberry",
    focusedText: "OTP: 125715 sk-abcdefg123456",
  });
  const data = JSON.stringify([r.ingest(hotkey), r.search("Public")]);
  for (const key of ["hiddenpath", "1111", "plumtree", "dewberry", "125715", "abcdefg123456"]) {
    assert.equal(r.search(key).length, 0);
    assert.ok(!data.includes(key));
  }
  assert.equal(r.search('" OR *').length, 0);
});

test("rules match original paths, apps, titles and agent PIDs before import", (t) => {
  const r = new FocusRecord(
    ":memory:",
    settings.parse({
      never: { titles: ["*gArd*"], apps: ["archive"], urls: ["*/books/*"] },
      agentPids: [42],
    }),
    () => 200,
  );
  t.after(() => r.close());
  for (const change of [{ title: "Garden" }, { url }, { pid: 42 }, { app: "Archive" }])
    r.ingest({ ...focus, title: "Wildflower", pid: 12, url: undefined, ...change, text: "Specimen" });
  r.ingest({ ...revision, url: undefined });
  assert.equal(r.current(), undefined);
  assert.equal(r.search("Specimen").length, 0);
  assert.equal(r.search("Book").length, 0);
});

test("only matching UIA updates attach, idle ends a segment, stale data cannot take over", (t) => {
  let now = 10100;
  const r = new FocusRecord(":memory:", [], () => now);
  t.after(() => r.close());
  r.ingest(focus);
  r.ingest({ t: "uia", ts: 102, hwnd: "1", text: "Orchid", selection: "Stem" });
  r.ingest({ t: "uia", ts: 104, hwnd: "2", text: "Wrong" });
  r.ingest({ t: "activity", ts: 106, typingBurst: true, fullscreen: true, inCall: false });
  assert.equal(r.now()?.state, "fullscreen");
  assert.equal(r.now()?.dwellS, 10);
  assert.equal(r.now()?.input, "typing");
  assert.equal(r.ingest(hotkey)?.selection, "Stem");
  r.ingest({ t: "idle", ts: 200, state: "away", sinceMs: 300000 });
  r.ingest({ t: "uia", ts: 300, hwnd: "1", text: "Wrong" });
  assert.equal(r.current(), undefined);
  assert.equal(r.search("Wrong").length, 0);
  assert.equal(r.pinned()?.selection, "Stem");
  r.ingest({ ...focus, ts: now });
  assert.equal(r.now()?.dwellS, 0);
});

test("forget suppresses all revisions and stale replay, expiry also prunes the index", (t) => {
  let now = 100;
  const r = new FocusRecord(":memory:", [], () => now);
  t.after(() => r.close());
  r.ingest(revision);
  r.ingest({ ...revision, revision: "r2" });
  r.forget(r.search("Book")[0].id);
  r.ingest({ ...revision, revision: "r3" });
  assert.equal(r.search("Book").length, 0);
  r.ingest({ ...revision, account: "other", expiresAt: 130 });
  assert.equal(r.search("Book").length, 1);
  now = 130;
  assert.equal(r.search("Book").length, 0);
  r.ingest(focus);
  const pin = r.ingest(hotkey)!;
  r.forget(pin.id);
  r.ingest({ ...focus, ts: 121 });
  assert.equal(r.current(), undefined);
  assert.equal(r.pinned(), undefined);
});

test("blocked URLs are rejected before visible text, navigation during read discards the result", async (t) => {
  const r = new FocusRecord(":memory:", ["excluded.example"]);
  t.after(() => r.close());
  const calls: object[] = [];
  const responses: unknown[] = [
    { url: "https://excluded.example" },
    { url },
    { via: "uia", text: "Scene" },
    { url: url + "/next" },
  ];
  const reader: Reader = {
    close() {},
    async request(cmd) {
      calls.push(cmd);
      return responses.shift();
    },
  };
  assert.equal(await readWindow(reader, r, probe), undefined);
  assert.equal(calls.length, 1);
  assert.equal(await readWindow(reader, r, probe), undefined);
  assert.equal(calls.length, 4);
});

test("pause invalidates a delayed handoff even if the provider answers after close", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  let release!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let closed = 0;
  const watcher = new Watching(
    r,
    12,
    () => {},
    () => ({
      close() {
        closed++;
      },
      request: () => pending,
    }),
  );
  watcher.start();
  const pin = watcher.handoff();
  watcher.pause();
  release(null);
  assert.equal(await pin, undefined);
  assert.equal(closed >= 2, true);
  assert.equal(watcher.running, false);
  assert.equal(r.pinned(), undefined);
});

test("a switch during UIA preserves only the source verified at the press", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  const answers: unknown[] = [probe, { url }, null, probe, { url: url + "/other" }, null];
  let first = true;
  const watcher = new Watching(
    r,
    12,
    () => {},
    () => {
      if (first) {
        first = false;
        return { close() {}, request: () => new Promise<unknown>(() => {}) };
      }
      return {
        close() {},
        async request() {
          return answers.shift();
        },
      };
    },
  );
  t.after(() => watcher.pause());
  watcher.start();
  r.ingest({ ...focus, ts: Date.now(), text: "Original paragraph" });
  assert.equal((await watcher.handoff())?.text, "Original paragraph");
  assert.equal(r.pinned()?.text, "Original paragraph");
  assert.equal(await watcher.handoff(), undefined);
  assert.equal(r.pinned(), undefined);
});

test("repeated handoffs preserve a single settled selection without multiplying searchable text", async (t) => {
  const r = new FocusRecord(":memory:");
  const text = "München 東京\nSequoia compass\nAmber waves";
  const selection = "Sequoia compass\nAmber waves";
  const watcher = new Watching(r, 12, () => {}, () => ({
    close() {},
    async request(cmd) {
      switch ((cmd as { op: string }).op) {
        case "probe": return probe;
        case "url": return { url: null };
        case "read": return { text, selection, focusedText: selection, via: "uia" };
      }
    },
  }));
  t.after(() => { watcher.pause(); r.close(); });
  watcher.start();
  const first = await watcher.handoff();
  assert.equal(first?.text, text);
  assert.equal(first?.selection, selection);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal((await watcher.handoff())?.id, first?.id);
  assert.equal(r.search("München 東京").length, 1);
  watcher.pause();
  assert.equal(r.current(), undefined);
  assert.equal(r.pinned()?.selection, selection);
});
