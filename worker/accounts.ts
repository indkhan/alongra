import { z } from "zod";
import { hash } from "./store.js";
import { blocked } from "./privacy.js";
import type { Reader } from "./mcp.js";
import type { FocusRecord } from "./record.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export const sources = z.enum(["Gmail", "Calendar", "Notion", "GitHub"]);
type Source = z.infer<typeof sources>;
const obj = z.record(z.string(), z.unknown());
const list = z.array(obj);
type Row = z.infer<typeof obj>;
const str = (s: unknown) => (typeof s === "string" ? s : "");
const stamp = (s: unknown) => Number(s) || Date.parse(str(s)) || 0;
const json = (v: unknown) => JSON.stringify(v) ?? "";
const text = (...xs: unknown[]) =>
  xs
    .filter(Boolean)
    .map((x) => (typeof x === "string" ? x : json(x)))
    .join("\n");
function plain(part: unknown): string {
  const p = obj.safeParse(part).data;
  if (!p || p.filename) return "";
  if (p.mime_type === "text/plain") {
    const b = obj.parse(p.body);
    return str(b.content) || Buffer.from(str(b.base64_url_content), "base64url").toString("utf8");
  }
  return (list.safeParse(p.parts).data ?? []).map(plain).filter(Boolean).join("\n");
}
function eventTime(v: unknown) {
  const o = obj.safeParse(v).data;
  const raw = str(o?.date_time) || str(o?.dateTime) || str(o?.date) || str(v);
  return Date.parse(/^\d{4}-\d\d-\d\d$/.test(raw) ? raw + "T00:00" : raw);
}
export function eventInterval(e: Record<string, unknown>) {
  if (
    e.status === "cancelled" ||
    (list.safeParse(e.attendees).data ?? []).some(
      (a) => a.self === true && (a.response_status ?? a.responseStatus) === "declined",
    )
  )
    return;
  const start = eventTime(e.start),
    end = eventTime(e.end);
  if (start >= 0 && end > start) return { start, end, where: str(e.location) };
}
export interface Import {
  when?: { start: number; end: number; where?: string };
  source: string;
  account: string;
  item: string;
  thread?: string;
  title: string;
  text: string;
  url?: string;
  ts?: number;
  revision?: string;
}
export function save(r: FocusRecord, e: Import, since?: number) {
  const revision = e.revision || hash(e.title, e.text);
  const ts = Math.min(e.ts || Date.now(), Date.now());
  const id = hash(hash(e.source, e.account, e.item), revision);
  const fresh = !r.corpus().has(id);
  r.ingest({
    ...e,
    t: "revision",
    ts,
    mode:
      since === undefined ? "history" : e.ts && e.ts >= since && e.ts <= Date.now() ? "live" : "reconnect",
    revision,
    title: e.title.slice(0, 4000),
    text: e.text.slice(0, 131072),
  });
  return fresh && r.corpus().has(id);
}

export async function sync(
  r: FocusRecord,
  reader: Reader,
  source: Source,
  signal: AbortSignal,
  options: {
    count: number;
    query?: string;
    cursor?: string;
    sent?: boolean;
    since?: number;
    observed?: (id: string) => void;
  },
) {
  const { count, query, cursor, sent } = options;
  let added = 0,
    scanned = 0,
    failed = 0,
    next: string | undefined;
  const read = async (name: string, args: Row = {}) => {
    signal.throwIfAborted();
    const response = await reader.read(name, args);
    signal.throwIfAborted();
    return obj.parse(response);
  };
  const emit = (e: Omit<Import, "source">) => {
    signal.throwIfAborted();
    if (!e.item || !e.account) throw Error("Missing native identity");
    scanned++;
    options.observed?.(hash(e.account, e.item, e.revision || hash(e.title, e.text)));
    if (save(r, { ...e, source }, options.since)) added++;
  };
  if (blocked({ app: source, title: "" }, r.policy)) throw Error("Source excluded");
  if (source === "Gmail") {
    const profile = await read("gmail.get_profile");
    const account = str(profile.id) || str(profile.email);
    const page = await read("gmail.search_emails", {
      // The connector silently returns no mail for an empty query.
      query: sent ? "in:sent " + (query || "") : query || "-in:spam -in:trash",
      max_results: count,
      next_page_token: cursor,
    });
    next = str(page.next_page_token) || undefined;
    for (const m of list.parse(page.emails)) {
      const title = str(m.subject) || "(No subject)",
        url = str(m.display_url) || undefined;
      if (blocked({ app: source, title, url }, r.policy)) continue;
      try {
        const mail = await read("gmail.read_email", { message_id: m.id });
        emit({
          account,
          item: str(m.id),
          thread: str(m.thread_id) || undefined,
          title,
          url,
          ts: stamp(mail.internal_date) || stamp(m.email_ts),
          text: text(
            m.from_,
            m.to,
            m.labels,
            plain(mail.payload) || m.snippet,
            (list.safeParse(m.attachments).data ?? []).map(({ filename, mime_type, size_bytes }) => ({
              filename,
              mime_type,
              size_bytes,
            })),
          ),
        });
      } catch {
        signal.throwIfAborted();
        failed++;
      }
    }
  } else if (source === "Calendar") {
    const calendars = list.parse(
      (await read("google_calendar.list_calendars", { max_results: 100 })).calendars,
    );
    const account = str(calendars.find((c) => c.primary)?.id);
    const page = await read("google_calendar.search", {
      calendar_id: "primary",
      query: query || undefined,
      max_results: count,
      next_page_token: cursor,
    });
    next = str(page.next_page_token) || undefined;
    for (const e of list.parse(page.events))
      emit({
        account,
        item: str(e.id),
        ts: stamp(e.updated) || stamp(e.created),
        revision: str(e.etag),
        when: eventInterval(e),
        url: str(e.web_link) || undefined,
        title: str(e.summary) || "(Untitled event)",
        text: text(e.status, e.start, e.end, e.location, e.description, e.organizer, e.attendees),
      });
  } else if (source === "Notion") {
    const users = await read("notion.notion-get-users", { user_id: "self" });
    const account = str(list.parse(users.results)[0]?.id);
    const page = query
      ? await read("notion.search", { query, page_size: count })
      : await read("notion.notion-list-pages", { source: "recent", limit: count, cursor });
    next = str(page.nextCursor) || undefined;
    for (const n of list.parse(page.results).slice(0, count)) {
      if (blocked({ app: source, title: str(n.title), url: str(n.url) }, r.policy)) continue;
      try {
        const p = await read("notion.fetch", { id: n.id || n.url });
        emit({
          account,
          item: str(p.id) || hash(n.url),
          title: str(p.title) || str(n.title),
          ts: stamp(p.last_edited_time) || stamp(n.last_edited_time) || stamp(n.lastEditedTime),
          url: str(p.url) || undefined,
          text: str(p.text),
        });
      } catch {
        signal.throwIfAborted();
        failed++;
      }
    }
  } else {
    const account = str((await read("github.get_profile")).id);
    for (const kind of ["issues", "prs"]) {
      const page = await read("github.search_" + kind, {
        query: query || "involves:@me",
        topn: count,
        sort: "updated",
      });
      for (const row of list.parse(page.issues)) {
        emit({
          account,
          item: kind + "/" + row.id,
          ts: stamp(row.updated_at) || stamp(row.created_at),
          title: str(row.title),
          url: str(row.display_url) || str(row.url) || undefined,
          text: text(row.state, row.body, row.labels, row.user),
        });
      }
    }
  }
  signal.throwIfAborted();
  return { source, scanned, added, failed, next };
}

// Start with a recent snapshot. After that, follow bursts until a page overlaps
// the previous snapshot, keeping a continuation if the per-poll budget runs out.
export type PollState = { head?: string[]; pending?: string[]; cursor?: string };
export async function syncRecent(
  r: FocusRecord,
  reader: Reader,
  source: Source,
  signal: AbortSignal,
  since: number,
  state: PollState,
  sent = false,
) {
  const seen = new Set<string>();
  for (let page = 0; page < 5; page++) {
    if (state.cursor) seen.add(state.cursor);
    const items: string[] = [];
    const result = await sync(r, reader, source, signal, {
      count: 10,
      since,
      sent,
      cursor: state.cursor,
      observed: (id) => items.push(id),
    });
    if (result.failed) return result.failed + " failed · retrying";
    if (!state.cursor) state.pending = items;
    if (
      !result.next ||
      !state.head?.length ||
      items.some((id) => state.head!.includes(id)) ||
      !items.length ||
      seen.has(result.next)
    ) {
      state.head = state.pending;
      state.pending = state.cursor = undefined;
      if (!result.next) return "Connected";
      return seen.has(result.next) ? "Repeated page · check source" : "Recent items checked";
    }
    state.cursor = result.next;
  }
  return "Catching up · more pages";
}

// The app connector's issue and PR searches do not expose the notification inbox.
export async function notifications(record: FocusRecord, signal: AbortSignal) {
  if (blocked({ app: "GitHub", title: "" }, record.policy)) throw Error("Source excluded");
  const get = async (path: string) =>
    JSON.parse(
      (
        await promisify(execFile)("gh", ["api", "--method", "GET", path], {
          windowsHide: true,
          signal,
          timeout: 30000,
          maxBuffer: 8_000_000,
        })
      ).stdout,
    );
  const user = obj.parse(await get("user"));
  const rows = list.parse(await get("notifications?all=true&per_page=50"));
  let added = 0;
  signal.throwIfAborted();
  for (const row of rows) {
    const subject = obj.parse(row.subject);
    if (
      save(record, {
        source: "GitHub",
        account: "gh/" + user.id,
        item: "notification/" + row.id,
        ts: stamp(row.updated_at),
        title: str(subject.title),
        url: str(subject.url) || undefined,
        text: text(row.reason, subject.type, row.updated_at),
      })
    )
      added++;
  }
  return { source: "GitHub inbox", scanned: rows.length, added, failed: 0 };
}
