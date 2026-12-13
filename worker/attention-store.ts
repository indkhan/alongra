import type { DatabaseSync } from "node:sqlite";
export type State =
  "open" | "accepted" | "edited" | "dismissed" | "never" | "expired" | "did_it_myself" | "closed";
export type Card = {
  id: string;
  type: "offer" | "mine" | "theirs" | "date" | "watch" | "result";
  title: string;
  kind: string;
  scope: string;
  source: string;
  refs: string[];
  created: number;
  updated: number;
  state: State;
  due?: number;
  sure: boolean;
  shadow: boolean;
  history: boolean;
  model: string;
  seen?: number;
  reminded?: number;
  shown?: number;
  placement?: "source" | "tap";
  left?: boolean;
  job?: string;
  parent?: string;
  url?: string;
  expected?: string;
  checked?: number;
  problem?: string;
  draft?: string;
  quote?: string;
};
type Outcome = Exclude<State, "open" | "closed"> | "ignored" | "missed";
export type Mode = "source_only" | "tap_ok" | "silent" | "off";
const day = 86400000;
export function score(events: { ts: number; outcome: string }[], now: number) {
  let acc = 0,
    rej = 0,
    ign = 0,
    count = 0;
  for (const e of events) {
    const w = 2 ** (-Math.max(0, now - e.ts) / (30 * day));
    if (["accepted", "edited"].includes(e.outcome)) acc += w;
    else if (e.outcome === "dismissed") rej += w;
    else if (e.outcome === "ignored") ign += w;
    else continue;
    count++;
  }
  return { value: (acc + 1) / (acc + rej + ign / 4 + 2), count };
}
export class AttentionStore {
  constructor(private db: DatabaseSync) {
    db.exec(`
 CREATE TABLE IF NOT EXISTS triage(id TEXT PRIMARY KEY,ready INTEGER,attempts INTEGER DEFAULT 0,stage TEXT DEFAULT 'queued',latency INTEGER);
 CREATE INDEX IF NOT EXISTS waiting ON triage(stage,ready);
 CREATE TABLE IF NOT EXISTS cards(id TEXT PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS card_sources(id TEXT,ref TEXT,PRIMARY KEY(id,ref));
 CREATE INDEX IF NOT EXISTS by_source ON card_sources(ref);
 CREATE TABLE IF NOT EXISTS responses(id TEXT,kind TEXT,ts INTEGER,outcome TEXT,placement TEXT,visible INTEGER,model TEXT);
 CREATE INDEX IF NOT EXISTS by_kind ON responses(kind,ts);
 CREATE TABLE IF NOT EXISTS delivery(kind TEXT PRIMARY KEY,mode TEXT,firstScreen INTEGER);
 CREATE TABLE IF NOT EXISTS attention_settings(key TEXT PRIMARY KEY,value TEXT);
 INSERT OR IGNORE INTO triage(id,ready,stage)
 SELECT id,ingested,'history' FROM records WHERE NOT EXISTS(SELECT 1 FROM attention_settings WHERE key='seeded')
 AND body IS NOT NULL AND meta->>'source' NOT IN ('owner','learned','screen');
 INSERT OR IGNORE INTO attention_settings VALUES('seeded','1');
 CREATE INDEX IF NOT EXISTS thread_context ON records((meta->>'source'),(meta->>'account'),(meta->>'thread'),ts);
 CREATE INDEX IF NOT EXISTS source_context ON records((meta->>'ref'),ts);
 CREATE TRIGGER IF NOT EXISTS queue_arrival AFTER INSERT ON records
 WHEN new.body IS NOT NULL AND new.meta->>'source' NOT IN ('owner','learned') BEGIN
 INSERT OR IGNORE INTO triage(id,ready,stage) VALUES(new.id,new.ingested,
 CASE WHEN new.meta->>'mode' IN ('history','reconnect') THEN 'history' ELSE 'queued' END);
 END;
 CREATE TRIGGER IF NOT EXISTS forget_card AFTER DELETE ON cards BEGIN
 DELETE FROM card_sources WHERE id=old.id; DELETE FROM responses WHERE id=old.id;
 END;
 CREATE TRIGGER IF NOT EXISTS forget_offer_jobs AFTER DELETE ON cards BEGIN
 DELETE FROM jobs WHERE data->>'offerId'=old.id;
 END;
 CREATE INDEX IF NOT EXISTS card_job ON cards((data->>'job'));
 CREATE TRIGGER IF NOT EXISTS purge_completion AFTER DELETE ON jobs BEGIN
 DELETE FROM cards WHERE data->>'job'=old.id;
 END;
 CREATE TRIGGER IF NOT EXISTS retire_completion AFTER UPDATE ON jobs
 WHEN new.data->>'state'<>old.data->>'state' BEGIN
 DELETE FROM cards WHERE data->>'job'=old.id;
 END;
 ${["DELETE", "UPDATE OF body"]
   .map(
     (
       op,
       i,
     ) => `CREATE TRIGGER IF NOT EXISTS forget_attention_${i} AFTER ${op} ON records ${i ? "WHEN new.body IS NULL" : ""} BEGIN
 DELETE FROM triage WHERE id=old.id;
 DELETE FROM cards WHERE id IN (SELECT id FROM card_sources WHERE ref=old.id);
 END;`,
   )
   .join("\n")}
 `);
  }
  exclude() {
    this.db.exec(
      "DELETE FROM cards WHERE id IN (SELECT id FROM card_sources WHERE ref IN excluded);DELETE FROM triage WHERE id IN excluded",
    );
  }
  setting(key: string, value?: string) {
    if (value !== undefined)
      this.db.prepare("INSERT OR REPLACE INTO attention_settings VALUES(?,?)").run(key, value);
    return this.db.prepare("SELECT value FROM attention_settings WHERE key=?").get(key)?.value as
      string | undefined;
  }
  current(id: string) {
    return !!this.db
      .prepare(
        `SELECT 1 FROM records r WHERE id=? AND body IS NOT NULL AND id NOT IN excluded
 AND rowid=(SELECT rowid FROM records WHERE item=r.item ORDER BY ts DESC,rowid DESC LIMIT 1)`,
      )
      .get(id);
  }
  next(now: number) {
    return this.db
      .prepare(
        `SELECT t.id,r.ingested,t.attempts FROM triage t JOIN records r USING(id)
 WHERE stage='queued' AND ready<=? AND t.id NOT IN excluded
 ORDER BY CASE WHEN r.meta->>'mode' IN ('history','reconnect') THEN 2
               WHEN r.meta->>'source'='screen' THEN 1 ELSE 0 END,ready,t.rowid LIMIT 1`,
      )
      .get(now) as { id: string; ingested: number; attempts: number } | undefined;
  }
  history(limit: number) {
    this.db
      .prepare(
        `UPDATE triage SET stage='queued' WHERE id IN (SELECT id FROM triage JOIN records USING(id)
 WHERE stage='history' AND meta->>'source'<>'screen' AND id NOT IN excluded ORDER BY ts DESC LIMIT ?)`,
      )
      .run(limit);
  }
  skipOldScreens(active?: string) {
    this.db
      .prepare(
        "UPDATE triage SET stage='superseded' WHERE stage='queued' AND id<>? AND EXISTS (SELECT 1 FROM records WHERE id=triage.id AND meta->>'source'='screen')",
      )
      .run(active ?? "");
  }
  finish(id: string, stage: string, now: number, delay = 0) {
    this.db
      .prepare(
        "UPDATE triage SET stage=?,ready=?,attempts=attempts+1,latency=?-(SELECT ingested FROM records WHERE id=?) WHERE id=?",
      )
      .run(stage, now + delay, now, id, id);
  }
  stats() {
    return this.db
      .prepare("SELECT stage,count(*) AS count,round(avg(latency)) AS ms FROM triage GROUP BY stage")
      .all();
  }
  related(id: string) {
    return this.db
      .prepare(
        `SELECT a.id FROM records a JOIN records b ON b.id=? WHERE a.id<>b.id AND a.body IS NOT NULL AND a.id NOT IN excluded AND
 (a.item=b.meta->>'ref' OR a.meta->>'ref'=b.item OR (a.meta->>'source'=b.meta->>'source' AND a.meta->>'account'=b.meta->>'account' AND a.meta->>'thread'=b.meta->>'thread'))
 ORDER BY a.ts DESC LIMIT 8`,
      )
      .all(id)
      .map((r) => String(r.id))
      .filter((i) => this.current(i));
  }
  cards(): Card[] {
    return this.db
      .prepare("SELECT data FROM cards ORDER BY rowid DESC")
      .all()
      .map((row) => JSON.parse(String(row.data)));
  }
  get(id: string): Card | undefined {
    const x = this.db.prepare("SELECT data FROM cards WHERE id=?").get(id);
    return x && JSON.parse(String(x.data));
  }
  save(c: Card) {
    this.db.exec("SAVEPOINT save_card");
    try {
      this.db
        .prepare("INSERT INTO cards VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
        .run(c.id, JSON.stringify(c));
      this.db.prepare("DELETE FROM card_sources WHERE id=?").run(c.id);
      for (const ref of new Set(c.refs))
        this.db.prepare("INSERT INTO card_sources VALUES(?,?)").run(c.id, ref);
      this.db.exec("RELEASE save_card");
    } catch (e) {
      this.db.exec("ROLLBACK TO save_card; RELEASE save_card");
      throw e;
    }
  }
  policy(kind: string, now: number, screen = false) {
    this.db
      .prepare(
        "INSERT INTO delivery VALUES(?,'source_only',?) ON CONFLICT(kind) DO UPDATE SET firstScreen=excluded.firstScreen WHERE firstScreen IS NULL AND excluded.firstScreen IS NOT NULL",
      )
      .run(kind, screen ? now : null);
    const row = this.db.prepare("SELECT * FROM delivery WHERE kind=?").get(kind)!;
    const events = this.db
      .prepare(
        screen
          ? `SELECT r.ts,r.outcome FROM responses r JOIN cards c ON c.id=r.id
          JOIN records d ON d.id=c.data->>'source' WHERE r.kind=? AND d.meta->>'source'='screen' ORDER BY r.rowid DESC`
          : "SELECT ts,outcome FROM responses WHERE kind=? ORDER BY rowid DESC",
      )
      .all(kind) as { ts: number; outcome: string }[];
    return {
      mode: row.mode as Mode,
      shadow: screen && now < Number(row.firstScreen) + 7 * day,
      ...score(events, now),
    };
  }
  mode(kind: string, mode: Mode) {
    this.db.prepare("UPDATE delivery SET mode=? WHERE kind=?").run(mode, kind);
  }
  respond(c: Card, outcome: Outcome, now: number) {
    if (c.state !== "open") return;
    this.db.exec("SAVEPOINT respond");
    try {
      this.db
        .prepare("INSERT INTO responses VALUES(?,?,?,?,?,?,?)")
        .run(
          c.id,
          c.kind,
          now,
          outcome,
          c.placement ?? "inbox",
          c.shown === undefined ? 0 : Math.max(now - c.shown, 0),
          c.model,
        );
      if (outcome === "never") this.mode(c.kind, "off");
      if (outcome === "ignored") {
        const last = this.db
          .prepare("SELECT outcome FROM responses WHERE kind=? ORDER BY rowid DESC LIMIT 2")
          .all(c.kind);
        if (
          last.length === 2 &&
          last.every((e) => e.outcome === "ignored") &&
          this.policy(c.kind, now).mode === "tap_ok"
        )
          this.mode(c.kind, "source_only");
        if (c.reminded !== undefined) c.state = "expired";
        else c.reminded = now;
        c.left = false;
      } else if (outcome !== "missed") c.state = outcome;
      delete c.shown;
      this.save(c);
      this.db.exec("RELEASE respond");
    } catch (e) {
      this.db.exec("ROLLBACK TO respond; RELEASE respond");
      throw e;
    }
  }
}
