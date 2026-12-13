import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { schedule, type Slot } from "./schedule.js";
import { redact } from "./privacy.js";

export const definition = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(56)
      .regex(/^[\p{L}\p{N} _-]+$/u),
    instruction: z.string().trim().min(1).max(3000),
    lessons: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
    source: z.string().trim().max(120).default(""),
    connector: z.string().max(64).optional(),
    heartbeat: z.boolean().default(false),
    trigger: z.string().trim().max(600).default(""),
    schedule: schedule.optional(),
    trust: z.enum(["ask", "auto", "silent"]).default("ask"),
    reports: z.enum(["bring", "quiet"]).default("bring"),
    condition: z.string().trim().max(180).default(""),
    tools: z
      .array(z.enum(["file", "report", "terminal", "computer", "site", "click", "fill", "mcp"]))
      .min(1)
      .default(["file", "report"]),
    model: z
      .string()
      .regex(/^[\w.\/-]+(:[\w.-]+)?$/)
      .optional(),
    procedure: z.string().length(64).optional(),
  })
  .refine((d) => !d.trigger || !!d.source, "Choose an event source");
export type Definition = z.infer<typeof definition>;
export type Member = Definition & {
  id: string;
  version: number;
  state: "active" | "paused" | "retired";
  since: number;
  armed: boolean;
  binding?: string;
  next?: Slot;
  wake?: { at: number; reason: string };
};
export type Ownership = {
  id: string;
  version: number;
  key: string;
  refs: string[];
  procedure?: string;
  until?: number;
  automatic: boolean;
  reason: string;
  facts: string[];
};
export type Procedure = {
  workspaceOnly: boolean;
  id: string;
  description: string;
  steps: string[];
  pitfalls: string;
  records: string[];
  jobs: string[];
  when: number;
};
export class CrewStore {
  constructor(private db: DatabaseSync) {
    db.exec(`
 CREATE TABLE IF NOT EXISTS crew(id TEXT PRIMARY KEY, version INTEGER, data TEXT NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS crew_names ON crew(lower(data->>'name')) WHERE data->>'state'<>'retired';
 CREATE TABLE IF NOT EXISTS crew_versions(id TEXT,version INTEGER,data TEXT,PRIMARY KEY(id,version));
 CREATE TABLE IF NOT EXISTS crew_runs(key TEXT PRIMARY KEY,owner TEXT,at INTEGER,state TEXT,job TEXT);
 CREATE INDEX IF NOT EXISTS runs_by_owner ON crew_runs(owner,at);
 CREATE TABLE IF NOT EXISTS crew_queue(owner TEXT,version INTEGER,source TEXT REFERENCES records(id) ON DELETE CASCADE,PRIMARY KEY(owner,source));
 CREATE TABLE IF NOT EXISTS crew_retry(owner TEXT,source TEXT,retry_at INTEGER,attempts INTEGER,PRIMARY KEY(owner,source),
 FOREIGN KEY(owner,source) REFERENCES crew_queue(owner,source) ON DELETE CASCADE);
 CREATE TRIGGER IF NOT EXISTS queue_for_crew AFTER INSERT ON records
 WHEN new.body IS NOT NULL AND (new.meta->>'mode'='live' OR new.meta->>'source'='screen') BEGIN
 INSERT OR IGNORE INTO crew_queue SELECT id,version,new.id FROM crew WHERE data->>'state'='active' AND data->>'armed'=1 AND data->>'source'=new.meta->>'source';
 END;
 CREATE TRIGGER IF NOT EXISTS reset_crew_queue AFTER UPDATE OF version ON crew BEGIN DELETE FROM crew_queue WHERE owner=new.id; END;
 CREATE TRIGGER IF NOT EXISTS clear_pending_notice AFTER UPDATE ON jobs WHEN old.data->>'state'='pending' AND old.data->>'crew' IS NOT NULL BEGIN
 DELETE FROM cards WHERE data->>'job'=old.id;
 END;
 CREATE TRIGGER IF NOT EXISTS duplicate_run BEFORE INSERT ON jobs WHEN new.data->>'crew' IS NOT NULL AND EXISTS(SELECT 1 FROM crew_runs WHERE key=new.data->'crew'->>'key') BEGIN SELECT RAISE(ABORT,'Duplicate run'); END;
 CREATE TRIGGER IF NOT EXISTS claim_run AFTER INSERT ON jobs WHEN new.data->>'crew' IS NOT NULL BEGIN
 INSERT INTO crew_runs VALUES(new.data->'crew'->>'key',new.data->'crew'->>'id',new.data->>'created','claimed',new.id);
 END;
 CREATE TRIGGER IF NOT EXISTS forget_crew_input AFTER DELETE ON records BEGIN
 DELETE FROM jobs WHERE EXISTS(SELECT 1 FROM json_each(jobs.data,'$.crew.refs') WHERE value=old.id);
 END;
 CREATE TRIGGER IF NOT EXISTS expire_crew_input AFTER UPDATE OF body ON records WHEN new.body IS NULL BEGIN
 DELETE FROM jobs WHERE EXISTS(SELECT 1 FROM json_each(jobs.data,'$.crew.refs') WHERE value=old.id);
 END;
 CREATE TABLE IF NOT EXISTS procedures(id TEXT PRIMARY KEY,data TEXT);
 CREATE TABLE IF NOT EXISTS removed_procedures(id TEXT PRIMARY KEY);
 CREATE TRIGGER IF NOT EXISTS forget_procedure AFTER DELETE ON procedures BEGIN
 INSERT OR IGNORE INTO removed_procedures VALUES(old.id);
 DELETE FROM jobs WHERE data->'crew'->>'procedure'=old.id;
 END;
 CREATE TRIGGER IF NOT EXISTS forget_trace AFTER DELETE ON jobs BEGIN
 DELETE FROM procedures WHERE EXISTS(SELECT 1 FROM json_each(procedures.data,'$.jobs') WHERE value=old.id);
 END;
 CREATE TRIGGER IF NOT EXISTS undo_trace AFTER UPDATE ON jobs WHEN old.data->>'state'='done' AND new.data->>'state'<>'done' BEGIN
 DELETE FROM procedures WHERE EXISTS(SELECT 1 FROM json_each(procedures.data,'$.jobs') WHERE value=old.id);
 END;
 CREATE TRIGGER IF NOT EXISTS forget_moment AFTER DELETE ON records BEGIN
 DELETE FROM procedures WHERE EXISTS(SELECT 1 FROM json_each(procedures.data,'$.records') WHERE value=old.id);
 END;
 CREATE TRIGGER IF NOT EXISTS expire_moment AFTER UPDATE OF body ON records WHEN new.body IS NULL BEGIN
 DELETE FROM procedures WHERE EXISTS(SELECT 1 FROM json_each(procedures.data,'$.records') WHERE value=old.id);
 END;
 CREATE TABLE IF NOT EXISTS crew_effects(key TEXT PRIMARY KEY,job TEXT,operation TEXT);
 `);
  }
  procedures(): Procedure[] {
    return this.db
      .prepare("SELECT data FROM procedures ORDER BY rowid DESC")
      .all()
      .map((row) => JSON.parse(String(row.data)));
  }
  addProcedure(p: Procedure) {
    return !!this.db
      .prepare("INSERT OR IGNORE INTO procedures SELECT ?,? WHERE ? NOT IN removed_procedures")
      .run(p.id, JSON.stringify(p), p.id).changes;
  }
  removeProcedure(id: string) {
    this.db.prepare("DELETE FROM procedures WHERE id=?").run(id);
  }
  removed() {
    return this.db
      .prepare("SELECT id FROM removed_procedures")
      .all()
      .map((x) => String(x.id));
  }
  exclude() {
    this.db.exec(
      "DELETE FROM procedures WHERE EXISTS(SELECT 1 FROM json_each(procedures.data,'$.records') WHERE value IN excluded)",
    );
    this.db.exec(
      "DELETE FROM jobs WHERE EXISTS(SELECT 1 FROM json_each(jobs.data,'$.crew.refs') WHERE value IN excluded)",
    );
  }
  members(): Member[] {
    return this.db
      .prepare("SELECT data FROM crew ORDER BY rowid")
      .all()
      .map((row) => JSON.parse(String(row.data)));
  }
  get(id: string): Member | undefined {
    const x = this.db.prepare("SELECT data FROM crew WHERE id=?").get(id);
    return x && JSON.parse(String(x.data));
  }
  save(m: Member) {
    const data = JSON.stringify(m);
    if (redact(JSON.stringify(definition.parse(m)).replaceAll("[redacted]", "")).includes("[redacted]"))
      throw Error("Sensitive instruction");
    this.db.exec("SAVEPOINT edit_member");
    try {
      const result =
        m.version === 1
          ? this.db.prepare("INSERT INTO crew VALUES(?,?,?)").run(m.id, m.version, data)
          : this.db
              .prepare(
                "UPDATE crew SET version=?,data=? WHERE id=? AND version=? AND data->>'state'<>'retired'",
              )
              .run(m.version, data, m.id, m.version - 1);
      if (!result.changes) throw Error("Stale instruction");
      this.db.prepare("INSERT INTO crew_versions VALUES(?,?,?)").run(m.id, m.version, data);
      this.db.exec("RELEASE edit_member");
    } catch (e) {
      this.db.exec("ROLLBACK TO edit_member; RELEASE edit_member");
      throw e;
    }
  }
  progress(m: Member) {
    if (
      !this.db
        .prepare("UPDATE crew SET data=? WHERE id=? AND version=?")
        .run(JSON.stringify(m), m.id, m.version).changes
    )
      throw Error("Stale instruction");
  }
  current(o: Ownership, now: number) {
    const m = this.get(o.id);
    return !!m && m.state === "active" && m.version === o.version && (o.until === undefined || now < o.until);
  }
  known(key: string) {
    return !!this.db.prepare("SELECT 1 FROM crew_runs WHERE key=?").get(key);
  }
  log(m: Member, key: string, at: number, state: string) {
    this.db.prepare("INSERT OR IGNORE INTO crew_runs VALUES(?,?,?,?,NULL)").run(key, m.id, at, state);
  }
  recent(id: string) {
    return this.db
      .prepare(
        "SELECT at,state,job FROM crew_runs WHERE owner=? AND state<>'ignored' ORDER BY rowid DESC LIMIT 14",
      )
      .all(id);
  }
  reserve(key: string, job: string, operation: string) {
    const result = this.db
      .prepare("INSERT OR IGNORE INTO crew_effects VALUES(?,?,?)")
      .run(key, job, operation);
    return (
      !!result.changes || this.db.prepare("SELECT job FROM crew_effects WHERE key=?").get(key)?.job === job
    );
  }
  defer(m: Member, id: string, now: number) {
    this.db
      .prepare(
        `INSERT INTO crew_retry VALUES(?,?,?,1)
      ON CONFLICT(owner,source) DO UPDATE SET attempts=attempts+1,retry_at=?+min(3600000,30000*(1 << min(attempts,7)))`,
      )
      .run(m.id, id, now + 30000, now);
  }
  event(m: Member, now = Date.now()) {
    const stmt = this.db.prepare(
      "SELECT source FROM crew_queue q LEFT JOIN crew_retry USING(owner,source) WHERE owner=? AND version=? AND (retry_at IS NULL OR retry_at<=?) ORDER BY q.rowid LIMIT 1",
    );
    return stmt.get(m.id, m.version, now)?.source as string | undefined;
  }
  handled(m: Member, id: string) {
    this.db
      .prepare("DELETE FROM crew_queue WHERE owner=? AND version=? AND source=?")
      .run(m.id, m.version, id);
  }
  sources() {
    return this.db
      .prepare(
        "SELECT DISTINCT meta->>'source' AS name FROM records WHERE id NOT IN excluded AND body IS NOT NULL AND meta->>'source' NOT IN ('owner','learned')",
      )
      .all()
      .map((x) => String(x.name));
  }
  inputs(source: string, since: number, limit: number, live = false) {
    return this.db
      .prepare(
        `SELECT id,ingested FROM records r WHERE id NOT IN excluded AND body IS NOT NULL AND meta->>'source'=? AND ingested>=?
 AND (?=0 OR meta->>'mode'='live' OR meta->>'source'='screen')
 AND ((?=0 AND meta->>'source'='screen') OR rowid=(SELECT rowid FROM records WHERE item=r.item ORDER BY ts DESC,rowid DESC LIMIT 1))
 ORDER BY ingested DESC,rowid DESC LIMIT ?`,
      )
      .all(source, since, Number(live), Number(live), limit)
      .map((x) => ({ id: String(x.id), at: Number(x.ingested) }));
  }
}
