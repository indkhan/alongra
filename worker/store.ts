import type { Staged } from "./project-checks.js";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { CrewStore } from "./crew-store.js";
import { AttentionStore } from "./attention-store.js";
import { blocked, localOnly, type Policy } from "./privacy.js";

export const lifetime = 14 * 86400000;
export const hash = (...values: unknown[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex");

export type Evidence = {
  mode?: "live" | "history" | "reconnect";
  ref?: string;
  id: string;
  item: string;
  ts: number;
  expires: number | null;
  title: string;
  text: string;
  source: string;
  account?: string;
  revision?: string;
  thread?: string;
  url?: string;
  app: string;
  localOnly: boolean;
  untrusted: boolean;
  scope?: string;
  pageName?: string;
  when?: { start: number; end: number; where?: string };
  dependencies?: string[];
};

export class History {
  readonly attention: AttentionStore;
  readonly crew: CrewStore;
  private db: DatabaseSync;
  private nextExpiry = 0;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA secure_delete=ON;
      PRAGMA recursive_triggers=ON;
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS records(
        id TEXT PRIMARY KEY, item TEXT NOT NULL, ts INTEGER NOT NULL, ingested INTEGER NOT NULL,
        meta TEXT NOT NULL, body TEXT, digest TEXT, expires INTEGER
      );
      CREATE INDEX IF NOT EXISTS expiry ON records(expires) WHERE expires IS NOT NULL;
      CREATE INDEX IF NOT EXISTS items ON records(item,ts);
      CREATE INDEX IF NOT EXISTS pages ON records(json_extract(meta,'$.page'))
        WHERE json_extract(meta,'$.page') IS NOT NULL;
      CREATE TABLE IF NOT EXISTS staged_inputs(job TEXT, source TEXT, attempt TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS test_claims(attempt TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS media_refs(
        source TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE, message INTEGER NOT NULL,
        digest TEXT NOT NULL, extension TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS clear_media AFTER DELETE ON records BEGIN
        DELETE FROM media_refs WHERE source=old.id;
      END;
      CREATE TABLE IF NOT EXISTS suppressed(item TEXT PRIMARY KEY);
      CREATE TEMP TABLE excluded(id TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS scheduled_jobs ON jobs((data->>'due')) WHERE data->>'state'='scheduled';
      CREATE TABLE IF NOT EXISTS forgotten_jobs(id TEXT PRIMARY KEY, files TEXT NOT NULL);
      CREATE TRIGGER IF NOT EXISTS queue_job_cleanup AFTER DELETE ON jobs BEGIN
        INSERT OR REPLACE INTO forgotten_jobs SELECT old.id,
          json_group_array(json_object('name',json_extract(old.data,'$.steps['||p.key||'].target'),
                                       'digest',p.value->>'undo'))
          FROM json_each(old.data,'$.receipts') p WHERE p.value->>'undo' IS NOT NULL;
      END;
      CREATE TRIGGER IF NOT EXISTS forget_lesson_jobs AFTER DELETE ON records WHEN old.meta->>'pageName'='lessons' BEGIN
        DELETE FROM jobs WHERE EXISTS(SELECT 1 FROM json_each(jobs.data,'$.lessons') WHERE value=old.id);
      END;
      CREATE TRIGGER IF NOT EXISTS forget_jobs AFTER DELETE ON records BEGIN
        DELETE FROM jobs WHERE data->>'source'=old.id;
      END;
      CREATE TRIGGER IF NOT EXISTS expire_jobs AFTER UPDATE OF body ON records WHEN new.body IS NULL BEGIN
        DELETE FROM jobs WHERE data->>'source'=old.id;
      END;
      CREATE TRIGGER IF NOT EXISTS restrict_vector AFTER UPDATE OF meta ON records
      WHEN new.meta->>'localOnly'=1 BEGIN DELETE FROM vectors WHERE id=new.id; END;
      CREATE TABLE IF NOT EXISTS snapshots(digest TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS notebook_state(id INTEGER PRIMARY KEY, purge INTEGER NOT NULL);
      INSERT OR IGNORE INTO notebook_state VALUES(1,0);
      CREATE INDEX IF NOT EXISTS derived ON records(json_extract(meta,'$.source')) WHERE meta->>'source'='learned';
      CREATE TABLE IF NOT EXISTS reviewed(id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE);
      CREATE TRIGGER IF NOT EXISTS withdraw_summary AFTER DELETE ON records WHEN old.meta->>'source'<>'learned'
      BEGIN DELETE FROM records WHERE meta->>'source'='learned' AND EXISTS(SELECT 1 FROM json_each(records.meta,'$.dependencies') WHERE value=old.id); END;
      CREATE TRIGGER IF NOT EXISTS forget_projected_dates BEFORE DELETE ON records WHEN EXISTS(
        SELECT 1 FROM cards WHERE data->>'source'=old.id AND data->>'type'='date')
      BEGIN UPDATE notebook_state SET purge=1; END;
      CREATE TRIGGER IF NOT EXISTS purge_dates AFTER DELETE ON records WHEN old.meta->>'when' IS NOT NULL
      BEGIN UPDATE notebook_state SET purge=1; END;
      CREATE TRIGGER IF NOT EXISTS purge_summary AFTER DELETE ON records WHEN old.meta->>'source'='learned'
      BEGIN UPDATE notebook_state SET purge=1; END;
      CREATE TRIGGER IF NOT EXISTS supersede_summary AFTER INSERT ON records WHEN new.meta->>'source'<>'learned'
      BEGIN
        DELETE FROM records WHERE meta->>'source'='learned' AND EXISTS (
          SELECT 1 FROM json_each(records.meta,'$.dependencies') dep JOIN records d ON d.id=dep.value
          WHERE d.item=new.item AND d.id<>new.id AND d.ts<=new.ts);
      END;
      CREATE TABLE IF NOT EXISTS vectors(
        id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
        model TEXT NOT NULL, data BLOB NOT NULL
      );
      CREATE TRIGGER IF NOT EXISTS expire_vector AFTER UPDATE OF body ON records BEGIN
        DELETE FROM vectors WHERE id=old.id;
      END;
      CREATE TABLE IF NOT EXISTS handoff(slot INTEGER PRIMARY KEY CHECK(slot=1), id TEXT NOT NULL);
      CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(app,title,origin,content);
      INSERT INTO words(words,rank) VALUES('secure-delete',1);
      CREATE TRIGGER IF NOT EXISTS add_words AFTER INSERT ON records BEGIN
        INSERT INTO words(rowid,app,title,origin,content) VALUES(new.rowid,
          new.meta->>'app',new.meta->>'title',new.meta->>'url',new.body->>'text');
      END;
      CREATE TRIGGER IF NOT EXISTS expire_words AFTER UPDATE OF body ON records BEGIN
        UPDATE words SET content=new.body->>'text' WHERE rowid=new.rowid;
      END;
      CREATE TRIGGER IF NOT EXISTS remove_words AFTER DELETE ON records BEGIN
        DELETE FROM words WHERE rowid=old.rowid;
        DELETE FROM handoff WHERE id=old.id;
      END;
    `);
    this.attention = new AttentionStore(this.db);
    this.crew = new CrewStore(this.db);
    // Upgrade the original demo's already-redacted focus rows exactly once.
    if (this.db.prepare("SELECT 1 FROM sqlite_master WHERE name='events'").get()) {
      this.db.exec(`BEGIN IMMEDIATE;
        INSERT OR IGNORE INTO records(id,item,ts,ingested,meta)
        SELECT id,id,ts,ts,json_set(focus,'$.source','screen','$.localOnly',json('true')) FROM events;
        DROP TABLE events;
        DROP TABLE IF EXISTS focus_search;
        COMMIT;`);
    }
  }

  applyPolicy(policy: Policy) {
    const hide = this.db.prepare("INSERT OR IGNORE INTO excluded VALUES(?)");
    const restrict = this.db.prepare(
      "UPDATE records SET meta=json_set(meta,'$.localOnly',json('true')) WHERE id=?",
    );
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const row of this.db
        .prepare("SELECT id,meta FROM records WHERE meta->>'source'<>'owner'")
        .iterate()) {
        const m = JSON.parse(String(row.meta));
        const surfaces = [m, { ...m, app: m.source }];
        const denied = surfaces.some((s) => blocked(s, policy));
        if (denied) {
          hide.run(row.id!);
          if (m.when) this.db.exec("UPDATE notebook_state SET purge=1");
        }
        if (!m.localOnly && (denied || surfaces.some((s) => localOnly(s, policy)))) restrict.run(row.id!);
      }
      this.db.exec(
        "DELETE FROM records WHERE meta->>'source'='learned' AND (id IN excluded OR EXISTS (SELECT 1 FROM json_each(records.meta,'$.dependencies') WHERE value IN excluded))",
      );
      this.db.exec("DELETE FROM jobs WHERE data->>'source' IN excluded");
      this.attention.exclude();
      this.crew.exclude();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  forgottenJobs() {
    return this.db
      .prepare("SELECT id,files FROM forgotten_jobs")
      .all()
      .map((row) => ({
        id: String(row.id),
        files: JSON.parse(String(row.files)) as { name: string; digest: string }[],
      }));
  }
  cleaned(id: string) {
    this.db.prepare("DELETE FROM forgotten_jobs WHERE id=?").run(id);
  }
  trackInput(job: string, source: string, staged: Staged) {
    this.db
      .prepare("INSERT INTO staged_inputs VALUES(?,?,?,?)")
      .run(job, source, staged.attempt, JSON.stringify(staged));
  }
  stagedInputs() {
    return this.db
      .prepare("SELECT job,source,data FROM staged_inputs")
      .all()
      .map((row) => ({
        job: String(row.job),
        source: String(row.source),
        input: JSON.parse(String(row.data)) as Staged,
      }));
  }
  releasedInput(attempt: string) {
    this.db.prepare("DELETE FROM staged_inputs WHERE attempt=?").run(attempt);
  }
  claimTest(attempt: string) {
    return !!this.db.prepare("INSERT OR IGNORE INTO test_claims VALUES(?)").run(attempt).changes;
  }
  pendingHandoffs() {
    return this.db
      .prepare(
        "SELECT id FROM jobs WHERE data->>'state'='unconfirmed' AND json_extract(data,'$.receipts[#-1].pending')=1 AND data->>'stopped' IS NOT 1",
      )
      .all()
      .map((row) => String(row.id));
  }
  linkMedia(source: string, message: number, digest: string, extension: string) {
    this.db
      .prepare(
        "INSERT OR REPLACE INTO media_refs SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND body IS NOT NULL)",
      )
      .run(source, message, digest, extension, source);
  }
  media(id: string) {
    const d = this.evidence(id);
    if (!d || d.source !== "WhatsApp" || d.localOnly || d.expires || !this.attention.current(id)) return;
    const row = this.db.prepare("SELECT message,digest,extension FROM media_refs WHERE source=?").get(id);
    if (row)
      return {
        id,
        account: d.account!,
        title: d.title,
        ts: d.ts,
        message: Number(row.message),
        digest: String(row.digest),
        extension: String(row.extension),
      };
  }
  recentMedia() {
    return this.db
      .prepare(
        "SELECT id FROM records JOIN media_refs ON records.id=media_refs.source WHERE records.id NOT IN excluded ORDER BY records.ts DESC LIMIT 100",
      )
      .all()
      .flatMap(({ id }) => this.media(String(id)) ?? []);
  }
  dueJobs(now: number) {
    return this.db
      .prepare("SELECT id FROM jobs WHERE data->>'state'='scheduled' AND data->>'due'<=?")
      .all(now)
      .map((row) => String(row.id));
  }
  job(id: string) {
    const row = this.db.prepare("SELECT data FROM jobs WHERE id=?").get(id);
    return row && JSON.parse(String(row.data));
  }
  jobs() {
    return this.db
      .prepare("SELECT data FROM jobs ORDER BY rowid DESC")
      .all()
      .map((row) => JSON.parse(String(row.data)));
  }
  saveJob(job: { id: string; version: number }) {
    const data = JSON.stringify(job);
    const result =
      job.version === 1
        ? this.db.prepare("INSERT OR IGNORE INTO jobs VALUES(?,?,?)").run(job.id, 1, data)
        : this.db
            .prepare("UPDATE jobs SET version=?,data=? WHERE id=? AND version=?")
            .run(job.version, data, job.id, job.version - 1);
    if (!result.changes) throw Error("Stale job");
  }
  put(
    id: string,
    item: string,
    ts: number,
    now: number,
    meta: object,
    body: object | undefined,
    expires?: number,
  ) {
    // Older Calendar imports already have this immutable etag. Fill only missing interval metadata.
    if ("when" in meta && meta.when && "source" in meta && meta.source === "Calendar") {
      this.db
        .prepare(
          `UPDATE records SET meta=json_set(meta,'$.when',json(?))
        WHERE id=? AND item=? AND meta->>'source'='Calendar' AND meta->>'when' IS NULL`,
        )
        .run(JSON.stringify(meta.when), id, item);
    }
    const encoded = body && JSON.stringify(body);
    if (expires !== undefined) this.nextExpiry = Math.min(this.nextExpiry, expires);
    this.db
      .prepare(
        `INSERT INTO records
      SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM suppressed WHERE item=?)
      ON CONFLICT(id) DO UPDATE SET meta=json_set(records.meta,'$.localOnly',json('true'))
      WHERE excluded.meta->>'localOnly'=1 AND records.meta->>'localOnly' IS NOT 1`,
      )
      .run(
        id,
        item,
        ts,
        now,
        JSON.stringify(meta),
        encoded ?? null,
        encoded ? hash(body) : null,
        expires ?? null,
        item,
      );
    return this.db.prepare("SELECT 1 FROM records WHERE id=?").get(id) !== undefined;
  }

  resolve(page: string) {
    const matches = this.db
      .prepare(
        `SELECT item,max(meta->>'localOnly') AS restricted FROM records
      WHERE json_extract(meta,'$.page')=? AND meta->>'source'<>'screen'
      GROUP BY item LIMIT 2`,
      )
      .all(page);
    if (matches.length === 1) return { ref: String(matches[0]!.item), restricted: !!matches[0]!.restricted };
  }

  expire(now: number) {
    if (now < this.nextExpiry) return;
    this.db
      .prepare(
        `UPDATE records SET body=NULL,digest=NULL,expires=NULL
      WHERE expires<=? AND meta->>'source'='screen'`,
      )
      .run(now);
    this.db.prepare("DELETE FROM records WHERE expires<=?").run(now);
    this.nextExpiry = Number(
      this.db.prepare("SELECT min(expires) AS ts FROM records WHERE expires IS NOT NULL").get()?.ts ??
        Infinity,
    );
  }

  has(id: string) {
    return !!this.db.prepare("SELECT 1 FROM records WHERE id=?").get(id);
  }
  // Restore merges a known export into the current database, never overwriting
  // the live denial ledger with an older one. Unknown snapshots fail closed.
  snapshot() {
    const data = JSON.stringify(
      this.db
        .prepare(
          "SELECT id,item,ts,ingested,meta,body,expires FROM records WHERE id NOT IN excluded ORDER BY rowid",
        )
        .all(),
    );
    this.db.prepare("INSERT OR IGNORE INTO snapshots VALUES(?)").run(hash(data));
    return data;
  }
  restore(data: string, now: number, policy: Policy) {
    if (!this.db.prepare("SELECT 1 FROM snapshots WHERE digest=?").get(hash(data)))
      throw Error("Unverified restore");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const row of JSON.parse(data)) {
        const meta = JSON.parse(row.meta);
        if (meta.source === "learned") continue;
        meta.mode = "history";
        const surfaces = [meta, { ...meta, app: meta.source }];
        if (surfaces.some((s) => blocked(s, policy))) continue;
        if (surfaces.some((s) => localOnly(s, policy))) meta.localOnly = true;
        if (row.expires !== null && row.expires <= now) {
          if (meta.source !== "screen") continue;
          row.body = null;
          row.expires = null;
        }
        this.put(
          row.id,
          row.item,
          row.ts,
          row.ingested,
          meta,
          JSON.parse(row.body) ?? undefined,
          row.expires ?? undefined,
        );
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  ownerRows() {
    return this.db
      .prepare("SELECT id FROM records WHERE meta->>'source'='owner' ORDER BY ts,rowid")
      .all()
      .map((row) => this.evidence(String(row.id))!);
  }
  purgePending() {
    return !!this.db.prepare("SELECT 1 FROM notebook_state WHERE purge=1").get();
  }
  purged() {
    this.db.exec("UPDATE notebook_state SET purge=0");
  }
  evidence(id: string): Evidence | undefined {
    const row = this.db
      .prepare(
        "SELECT id,item,ts,expires,meta,body->>'text' AS text FROM records WHERE id=? AND id NOT IN excluded",
      )
      .get(id);
    if (!row) return;
    const meta = JSON.parse(String(row.meta));
    return {
      ...meta,
      id: row.id,
      item: row.item,
      ts: row.ts,
      expires: row.expires,
      text: row.text ?? "",
      untrusted: meta.source !== "owner",
    };
  }

  dreamBatch(external = false) {
    return this.db
      .prepare(
        `SELECT id FROM records r WHERE expires IS NULL AND body IS NOT NULL AND id NOT IN excluded
    AND meta->>'source' NOT IN ('screen','learned') AND (meta->>'source'<>'owner' OR meta->>'pageName'='journal')
    AND (?=0 OR meta->>'localOnly' IS NOT 1)
    AND id NOT IN reviewed AND rowid=(SELECT rowid FROM records WHERE item=r.item ORDER BY ts DESC,rowid DESC LIMIT 1)
    ORDER BY ingested DESC,rowid DESC LIMIT 8`,
      )
      .all(Number(external))
      .map((row) => this.evidence(String(row.id))!);
  }
  publishDream(batch: Evidence[], write: () => number) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const d of batch) {
        if (!this.attention.current(d.id) || hash(d) !== hash(this.evidence(d.id)))
          throw Error("Review sources changed");
        this.db.prepare("INSERT INTO reviewed VALUES(?)").run(d.id);
      }
      const result = write();
      this.db.exec("COMMIT");
      return result;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  scheduled() {
    return this.db
      .prepare(
        `SELECT id FROM records r WHERE meta->>'when' IS NOT NULL AND id NOT IN excluded
      AND rowid=(SELECT rowid FROM records WHERE item=r.item ORDER BY ts DESC,rowid DESC LIMIT 1)
      ORDER BY meta->'when'->>'start'`,
      )
      .all()
      .map((row) => this.evidence(String(row.id))!);
  }

  latest(source?: string) {
    return this.db
      .prepare(
        `SELECT id FROM records r WHERE id NOT IN excluded AND (? IS NULL OR meta->>'source'=?)
      AND rowid=(SELECT rowid FROM records WHERE item=r.item ORDER BY ts DESC,rowid DESC LIMIT 1)
      ORDER BY ts DESC,rowid DESC`,
      )
      .all(source ?? null, source ?? null)
      .map((row) => String(row.id));
  }

  lexical(tokens: string[]) {
    if (!tokens.length) return [];
    return this.db
      .prepare(
        `SELECT records.id FROM words JOIN records ON words.rowid=records.rowid
      WHERE words MATCH ? AND records.id NOT IN excluded ORDER BY bm25(words,1,3,1,1),records.ts DESC LIMIT 200`,
      )
      .all(tokens.map((t) => '"' + t.replaceAll('"', '""') + '"').join(" OR "))
      .map((row) => String(row.id));
  }
  vectors(model: string) {
    const result = new Map<string, Float32Array>();
    for (const row of this.db.prepare("SELECT id,data FROM vectors WHERE model=?").iterate(model)) {
      const bytes = row.data as Uint8Array;
      result.set(String(row.id), new Float32Array(bytes.slice().buffer));
    }
    return result;
  }
  index(id: string, model: string, vector: Float32Array) {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO vectors SELECT id,?,? FROM records
      WHERE id=? AND meta->>'localOnly' IS NOT 1 AND body IS NOT NULL`,
      )
      .run(model, new Uint8Array(vector.buffer), id);
  }
  pin(id?: string) {
    if (id) this.db.prepare("INSERT OR REPLACE INTO handoff VALUES(1,?)").run(id);
    else this.db.exec("DELETE FROM handoff");
  }

  pinned() {
    return this.db
      .prepare(
        "SELECT id,ts,meta,body,item FROM records JOIN handoff USING(id) WHERE records.id NOT IN excluded",
      )
      .get();
  }

  suppressed(item: string) {
    return !!this.db.prepare("SELECT 1 FROM suppressed WHERE item=?").get(item);
  }
  withdraw(item: string) {
    this.db.prepare("DELETE FROM records WHERE item=?").run(item);
  }
  forget(id: string) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db
        .prepare(
          "UPDATE notebook_state SET purge=1 WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND meta->>'source' IN ('owner','learned'))",
        )
        .run(id);
      this.db
        .prepare(
          `INSERT OR IGNORE INTO suppressed
        SELECT item FROM records WHERE id=? OR meta->>'ref'=(SELECT item FROM records WHERE id=?)`,
        )
        .run(id, id);
      this.db.exec(`DELETE FROM records WHERE meta->>'source'='learned' AND EXISTS(
        SELECT 1 FROM json_each(records.meta,'$.dependencies') dep JOIN records d ON d.id=dep.value WHERE d.item IN suppressed);
        DELETE FROM records WHERE item IN (SELECT item FROM suppressed)`);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  search(query: string) {
    const phrase = '"' + query.replaceAll('"', '""') + '"';
    return this.db
      .prepare(
        `SELECT records.id,records.ts,records.ingested,records.expires,
      words.app,words.title,words.origin,records.meta,records.item,records.digest,
      snippet(words,3,'','',' … ',22) AS excerpt
      FROM words JOIN records ON records.rowid=words.rowid
      WHERE words MATCH ? AND records.id NOT IN excluded ORDER BY records.ts DESC,records.rowid DESC LIMIT 100`,
      )
      .all(phrase)
      .map(({ meta, ...row }) => ({ ...row, ...JSON.parse(String(meta)), untrusted: true }));
  }
  close() {
    this.db.close();
  }
}
