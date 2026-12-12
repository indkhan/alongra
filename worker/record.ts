import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";

const timestamp = z.number().int().nonnegative();
export const sensorEvent = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("focus"), ts: timestamp, hwnd: z.string().min(1),
    pid: z.number().int().nonnegative(), app: z.string().min(1),
    title: z.string(), url: z.string().optional(),
  }),
  z.object({ t: z.literal("hotkey"), ts: timestamp, id: z.literal("handoff") }),
]);

const lifetime = 14 * 24 * 60 * 60 * 1000;
const privateWindow = /\b(incognito|inprivate|private browsing|private window|1password|bitwarden|keepass(?:xc)?|banking)\b/i;
function redact(text: string) {
  return text
    .replace(/\b(?:password|passwort|api[ _-]?key|token|otp|verification code)\s*[:=]?\s*\S+/gi, "[redacted]")
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[redacted]");
}

function source(event: Extract<z.infer<typeof sensorEvent>, {t: "focus"}>, exclusions: string[]) {
  const raw = [event.app, event.title, event.url ?? ""].join("\n");
  if (privateWindow.test(raw) || exclusions.some(s => raw.toLowerCase().includes(s.toLowerCase()))) return;
  let url: string | undefined;
  if (event.url) {
    const parsed = URL.parse(event.url);
    if (!parsed || !["http:", "https:"].includes(parsed.protocol)) return;
    // Keep only the origin until individual page resolvers can identify safe URLs.
    url = parsed.origin;
  }
  const focus = { hwnd: event.hwnd, app: redact(event.app), title: redact(event.title), url };
  const id = createHash("sha256").update(JSON.stringify([event.ts, event.pid, focus])).digest("hex");
  return { id, ts: event.ts, focus };
}
type Snapshot = NonNullable<ReturnType<typeof source>>;

export class FocusRecord {
  private readonly db: DatabaseSync;
  private readonly clock: () => number;
  private readonly exclusions: string[];
  private active?: Snapshot;
  private lastFocus = -1;

  constructor(path: string, exclusions: string[] = [], clock = Date.now) {
    this.clock = clock;
    this.exclusions = [...exclusions];
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, ts INTEGER NOT NULL, focus TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS events_time ON events(ts);
      CREATE VIRTUAL TABLE IF NOT EXISTS focus_search USING fts5(app, title, origin);
      CREATE TRIGGER IF NOT EXISTS focus_added AFTER INSERT ON events BEGIN
        INSERT INTO focus_search(rowid, app, title, origin)
        VALUES (new.rowid, new.focus ->> 'app', new.focus ->> 'title', new.focus ->> 'url');
      END;
      CREATE TRIGGER IF NOT EXISTS focus_removed AFTER DELETE ON events BEGIN
        DELETE FROM focus_search WHERE rowid = old.rowid;
      END;
    `);
    this.expire();
  }

  private expire() {
    const cutoff = this.clock() - lifetime;
    this.db.prepare("DELETE FROM events WHERE ts <= ?").run(cutoff);
    if (this.active && this.active.ts <= cutoff) this.active = undefined;
    return cutoff;
  }

  ingest(input: unknown) {
    const event = sensorEvent.parse(input);
    const cutoff = this.expire();
    if (event.ts <= cutoff || event.ts > this.clock()) return;
    if (event.t === "hotkey") {
      return event.ts >= this.lastFocus ? this.current() : undefined;
    }
    const snapshot = source(event, this.exclusions);
    // Entering an excluded window must also clear the prior handoff target.
    if (event.ts >= this.lastFocus) {
      this.lastFocus = event.ts;
      this.active = snapshot;
    }
    if (snapshot) {
      this.db.prepare("INSERT INTO events VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING")
        .run(snapshot.id, snapshot.ts, JSON.stringify(snapshot.focus));
    }
  }

  current() {
    this.expire();
    return structuredClone(this.active);
  }

  search(query: string) {
    this.expire();
    if (!query.trim()) return [];
    const phrase = '"' + query.replaceAll('"', '""') + '"';
    return this.db.prepare(`
      SELECT events.id, events.ts, focus_search.app, focus_search.title, focus_search.origin
      FROM focus_search JOIN events ON events.rowid = focus_search.rowid
      WHERE focus_search MATCH ? ORDER BY events.ts DESC
    `).all(phrase);
  }

  close() { this.db.close(); }
}
