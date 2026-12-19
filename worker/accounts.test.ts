import test from "node:test";
import assert from "node:assert/strict";
import { guarded, server } from "./mcp.js";
import { sync, syncRecent, type PollState } from "./accounts.js";
import { FocusRecord } from "./record.js";

test("MCP denies unclassified and destructive tools before transport", async () => {
  let calls = 0;
  const r = guarded(
    [
      { name: "write" },
      { name: "remove", annotations: { readOnlyHint: true, destructiveHint: true } },
      { name: "read", annotations: { readOnlyHint: true } },
    ],
    async () => {
      calls++;
      return { content: [{ type: "text", text: "data" }] };
    },
    () => {},
  );
  for (const name of ["write", "remove", "unknown"]) await assert.rejects(r.read(name, {}));
  assert.equal(await r.read("read", {}), "data");
  assert.equal(calls, 1);
  assert.throws(() => server.parse({ kind: "http", url: "https://example.org/?token=test" }));
});
test("mail reads skip excluded items and merge repeated Sent imports", async (t) => {
  const r = new FocusRecord(":memory:", ["blocked.example"]);
  t.after(() => r.close());
  let bodies = 0;
  const reader = {
    tools: [],
    close() {},
    async read(name: string, args: Record<string, unknown>) {
      if (name === "gmail.get_profile") return { id: "a" };
      if (name === "gmail.search_emails") {
        assert.match(String(args.query), /in:sent/);
        return {
          emails: [
            {
              id: "1",
              subject: "Delivery",
              thread_id: "abc",
              attachments: [
                { filename: "plan.pdf", mime_type: "application/pdf", attachment_id: "volatile" + bodies },
              ],
            },
            { id: "2", display_url: "https://blocked.example/path" },
          ],
        };
      }
      assert.equal(name, "gmail.read_email");
      bodies++;
      return { internal_date: "123", payload: { mime_type: "text/plain", body: { content: "Lighthouse" } } };
    },
  };
  const run = () => sync(r, reader, "Gmail", new AbortController().signal, { sent: true, count: 2 });
  assert.equal((await run()).added, 1);
  assert.equal((await run()).added, 0);
  assert.equal(bodies, 2);
  assert.equal(r.search("Lighthouse")[0].thread, "abc");
  assert.equal(r.search("plan")[0].thread, "abc");
  assert.equal(r.search("volatile0").length, 0);
  r.forget(r.search("Lighthouse")[0].id);
  assert.equal((await run()).added, 0);
});
test("an unfiltered mail read never sends the empty query the connector ignores", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  const seen: string[] = [];
  const reader = {
    tools: [],
    close() {},
    async read(name: string, args: Record<string, unknown>) {
      if (name === "gmail.get_profile") return { id: "a" };
      seen.push(String(args.query));
      return { emails: [] };
    },
  };
  for (const query of [undefined, "", "from:lena"])
    await sync(r, reader, "Gmail", new AbortController().signal, { count: 1, query });
  assert.deepEqual(seen, ["-in:spam -in:trash", "-in:spam -in:trash", "from:lena"]);
});
test("pausing mid read prevents publication", async (t) => {
  const r = new FocusRecord(":memory:");
  t.after(() => r.close());
  const c = new AbortController();
  await assert.rejects(
    sync(
      r,
      {
        tools: [],
        close() {},
        async read() {
          c.abort();
          return { id: "x" };
        },
      },
      "Gmail",
      c.signal,
      { count: 1 },
    ),
  );
  assert.equal(r.corpus().latest().length, 0);
});

test("recent sync handles bursts, retries partial reads and bounds pagination", async (t) => {
  const record = new FocusRecord(":memory:");
  t.after(() => record.close());
  let newest = 10,
    failure = 0,
    repeated = false;
  const pages: number[] = [];
  const reader = {
    tools: [],
    close() {},
    async read(name: string, args: Record<string, unknown>) {
      if (name === "gmail.get_profile") return { id: "profile" };
      if (name === "gmail.search_emails") {
        const n = Number(args.next_page_token ?? newest);
        pages.push(n);
        return {
          emails: Array.from({ length: 10 }, (_, i) => ({ id: String(n - i), subject: "Letter" })),
          next_page_token: String(repeated ? n : n - 10),
        };
      }
      if (Number(args.message_id) === failure) throw Error("unavailable");
      return { payload: { mime_type: "text/plain", body: { content: "Item " + args.message_id } } };
    },
  };
  const state: PollState = {};
  const poll = (signal = new AbortController().signal) =>
    syncRecent(record, reader, "Gmail", signal, 1, state);
  assert.match(await poll(), /Recent/);
  assert.deepEqual(pages, [10]);
  newest = 34;
  failure = 17;
  assert.match(await poll(), /1 failed/);
  assert.equal(state.cursor, "24");
  failure = 0;
  assert.match(await poll(), /Recent/);
  assert.deepEqual(pages, [10, 34, 24, 24, 14]);
  assert.equal(record.corpus().latest().length, 34);
  newest = 97;
  assert.match(await poll(), /Catching up/);
  assert.equal(state.cursor, "47");
  assert.match(await poll(), /Recent/);
  assert.equal(record.corpus().latest().length, 97);
  newest = 120;
  repeated = true;
  assert.match(await poll(), /Repeated/);
  await assert.rejects(poll(AbortSignal.abort()), /abort/i);
});

test("Pause persists across a restart and preserves the user's reader choices", async (t) => {
  const { Followups } = await import("./followups.js");
  const { Board } = await import("./board.js");
  const record = new FocusRecord(":memory:");
  const board = new Board(record, () => {});
  const settings = record.corpus().attention;
  settings.setting("on", "1");
  settings.setting("Calendar", "1");
  const first = new Followups(record, board, () => {});
  first.pause(true);
  await first.close();
  let view = "";
  const next = new Followups(record, board, (m) => {
    if ("followups" in m) view = JSON.stringify(m.followups);
  });
  t.after(async () => {
    await next.close();
    await board.close();
    record.close();
  });
  next.start();
  const status = () => JSON.parse(view).sources.find((s: { name: string }) => s.name === "Calendar");
  assert.equal(JSON.parse(view).paused, true);
  assert.equal(status().on, false);
  assert.equal(settings.setting("Calendar"), "1");
  next.pause(false);
  assert.equal(status().on, true);
  next.pause(true);
  assert.equal(status().on, false);
});
