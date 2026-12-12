import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export const lifetime = 14 * 86400000;
export const hash = (...values: unknown[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex");

export class History {
  private db: DatabaseSync;
  private nextExpiry = 0;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA secure_delete=ON;
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS records(
        id TEXT PRIMARY KEY, item TEXT NOT NULL, ts INTEGER NOT NULL, ingested INTEGER NOT NULL,
        meta TEXT NOT NULL, body TEXT, digest TEXT, expires INTEGER
      );
      CREATE INDEX IF NOT EXISTS expiry ON records(expires) WHERE expires IS NOT NULL;
      CREATE INDEX IF NOT EXISTS items ON records(item,ts);
      CREATE INDEX IF NOT EXISTS pages ON records(json_extract(meta,'$.page'))
        WHERE json_extract(meta,'$.page') IS NOT NULL;
      CREATE TABLE IF NOT EXISTS suppressed(item TEXT PRIMARY KEY);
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

  put(
    id: string,
    item: string,
    ts: number,
    now: number,
    meta: object,
    body: object | undefined,
    expires?: number,
  ) {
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
  pin(id?: string) {
    if (id) this.db.prepare("INSERT OR REPLACE INTO handoff VALUES(1,?)").run(id);
    else this.db.exec("DELETE FROM handoff");
  }

  pinned() {
    return this.db.prepare("SELECT id,ts,meta,body,item FROM records JOIN handoff USING(id)").get();
  }

  forget(id: string) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db
        .prepare(
          `INSERT OR IGNORE INTO suppressed
        SELECT item FROM records WHERE id=? OR meta->>'ref'=(SELECT item FROM records WHERE id=?)`,
        )
        .run(id, id);
      this.db.exec("DELETE FROM records WHERE item IN (SELECT item FROM suppressed)");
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
      WHERE words MATCH ? ORDER BY records.ts DESC,records.rowid DESC LIMIT 100`,
      )
      .all(phrase)
      .map(({ meta, ...row }) => ({ ...row, ...JSON.parse(String(meta)), untrusted: true }));
  }
  close() {
    this.db.close();
  }
}
