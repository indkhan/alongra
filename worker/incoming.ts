import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, isAbsolute, resolve, extname } from "node:path";
import { hash } from "./store.js";
import { blocked, localOnly } from "./privacy.js";
import type { FocusRecord } from "./record.js";
import { listen } from "./listening.js";

export function follow(root: string, signal: AbortSignal, offline: () => void) {
  const exe = process.env.ALONGRA_WACLI || resolve("spikes/04-wacli/bin/wacli.exe");
  if (!existsSync(join(root, "session.db")) || !isAbsolute(exe)) throw Error("Link wacli first");
  const child = spawn(
    exe,
    [
      "--store",
      root,
      "sync",
      "--follow",
      "--presence-mode",
      "quiet",
      "--download-media",
      "--max-db-size",
      "2GB",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  const stop = () => child.kill();
  signal.addEventListener("abort", stop, { once: true });
  if (signal.aborted) stop();
  child.on("error", () => {});
  child.once("close", () => {
    signal.removeEventListener("abort", stop);
    if (!signal.aborted) offline();
  });
  return child;
}
function read(path: string, sql: string, ...args: number[]) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db.prepare(sql).all(...args);
  } finally {
    db.close();
  }
}
export function mediaFile(root: string, path: string) {
  const dir = realpathSync(join(root, "media"));
  const target = realpathSync(path);
  const rel = relative(dir, target);
  if (
    rel.startsWith("..") ||
    isAbsolute(rel) ||
    !statSync(target).isFile() ||
    statSync(target).size > 128 * 1024 * 1024
  )
    throw Error("Unavailable media");
  return target;
}
const fields =
  "rowid,chat_jid,chat_name,msg_id,sender_name,ts,from_me,text,media_type,media_caption,local_path,downloaded_at,revoked,deleted_for_me,deleted_at,edited_ts,payload_purged_at";
const change =
  "max(coalesce(edited_ts,0),coalesce(downloaded_at,0),coalesce(deleted_at,0),coalesce(payload_purged_at,0))";
function messageBody(m: Record<string, unknown>) {
  return [m.from_me ? "Owner" : String(m.sender_name || "Participant"), m.text, m.media_caption, m.media_type]
    .filter(Boolean)
    .join("\n");
}
function mediaExtension(path: string) {
  const ext = extname(path).toLowerCase();
  return /^\.[a-z0-9]{1,12}$/.test(ext) ? ext : ".bin";
}
// Resolve the original from the linked store at dispatch. Never accept a path from a model.
export function originalMedia(r: FocusRecord, root: string, id: string) {
  const ref = r.corpus().media(id);
  if (!ref) throw Error("Attachment no longer available");
  const m = read(join(root, "wacli.db"), `SELECT ${fields} FROM messages WHERE rowid=?`, ref.message)[0];
  if (!m?.local_path || m.revoked || m.deleted_for_me || m.payload_purged_at || m.deleted_at)
    throw Error("Attachment withdrawn");
  const surface = { app: "WhatsApp", title: String(m.chat_name || "WhatsApp") };
  if (blocked(surface, r.policy) || localOnly(surface, r.policy)) throw Error("Attachment restricted");
  const key = hash("WhatsApp", ref.account, hash(hash(ref.account, m.chat_jid), m.msg_id));
  const ts = 1000 * Math.max(Number(m.ts), Number(m.edited_ts || 0));
  const path = mediaFile(root, String(m.local_path));
  const bytes = readFileSync(path);
  const digest = createHash("sha256").update(bytes).digest("hex");
  if (
    digest !== ref.digest ||
    mediaExtension(path) !== ref.extension ||
    hash(key, hash(messageBody(m), digest, ts)) !== id
  )
    throw Error("Attachment changed");
  return { bytes, extension: ref.extension, digest };
}
export class WhatsApp {
  private started = Date.now();
  private catchup = true;
  private tail = 0;
  private scanned = 0;
  constructor(
    private r: FocusRecord,
    private root: string,
    private account: string,
    private transcribe = listen,
  ) {}
  recent(signal: AbortSignal) {
    return this.scan(signal, 100, false, true);
  }
  async scan(signal: AbortSignal, limit = 100, older = false, mediaOnly = false) {
    const db = join(this.root, "wacli.db"),
      a = this.r.corpus().attention;
    const prefix = "wa:" + hash(this.account);
    const cursor = Number(a.setting(prefix) || 0);
    const last = Number(a.setting(prefix + ":changed") || 0);
    const before = Number(a.setting(prefix + ":before") || Number.MAX_SAFE_INTEGER);
    const now = Math.floor(Date.now() / 1000);
    if (!this.tail) this.tail = Number(read(db, "SELECT max(rowid) AS last FROM messages")[0]?.last || 0);
    const rows = mediaOnly
      ? read(
          db,
          `SELECT ${fields} FROM messages WHERE local_path IS NOT NULL AND local_path!='' ORDER BY ts DESC, rowid DESC LIMIT ?`,
          limit,
        ).reverse()
      : older || !cursor
        ? read(
            db,
            `SELECT ${fields} FROM messages WHERE rowid<? ORDER BY rowid DESC LIMIT ?`,
            before,
            limit,
          ).reverse()
        : read(db, `SELECT ${fields} FROM messages WHERE rowid>? ORDER BY rowid LIMIT ?`, cursor, limit);
    const shouldCheckChanges = !mediaOnly && !older && !!last && this.scanned + 30000 < Date.now();
    const changes = shouldCheckChanges
      ? read(db, `SELECT ${fields} FROM messages WHERE rowid<=? AND ${change}>=?`, cursor, last - 2)
      : [];
    let added = 0,
      removed = 0,
      unavailable = 0;
    for (const m of [...rows, ...changes]) {
      signal.throwIfAborted();
      const thread = hash(this.account, m.chat_jid),
        item = hash(thread, m.msg_id),
        key = hash("WhatsApp", this.account, item);
      if (m.revoked || m.deleted_for_me || m.payload_purged_at || m.deleted_at) {
        this.r.corpus().withdraw(key);
        removed++;
        continue;
      }
      const title = String(m.chat_name || "WhatsApp");
      if (blocked({ app: "WhatsApp", title }, this.r.policy)) continue;
      const ts = 1000 * Math.max(Number(m.ts), Number(m.edited_ts || 0));
      const history = mediaOnly || older || !cursor;
      const mode = history
        ? "history"
        : (this.catchup && Number(m.rowid) <= this.tail) || ts < this.started - 60000
          ? "reconnect"
          : "live";
      const body = messageBody(m);
      let digest = "",
        transcript = "";
      if (m.local_path) {
        try {
          const path = mediaFile(this.root, String(m.local_path));
          digest = createHash("sha256").update(readFileSync(path)).digest("hex");
          const existing = hash(key, hash(body, digest, ts));
          if (this.r.corpus().has(existing)) {
            this.r.corpus().linkMedia(existing, Number(m.rowid), digest, mediaExtension(path));
            continue;
          }
          if (m.media_type === "audio" && !history && !this.r.corpus().suppressed(key)) {
            transcript = await this.transcribe(path, signal);
          }
        } catch {
          signal.throwIfAborted();
          unavailable++;
          // Transcription failure does not invalidate a successfully hashed original.
        }
      }
      signal.throwIfAborted();
      if (m.local_path && m.media_type === "audio" && !history) {
        const fresh = read(db, `SELECT ${fields} FROM messages WHERE rowid=?`, Number(m.rowid))[0];
        if (!fresh || fresh.revoked || fresh.deleted_for_me || fresh.payload_purged_at || fresh.deleted_at) {
          this.r.corpus().withdraw(key);
          removed++;
          continue;
        }
        if (hash(fresh) !== hash(m)) throw Error("Source changed during transcription");
      }
      const revision = hash(body, digest, ts);
      const id = hash(key, revision);
      if (this.r.corpus().has(id)) continue;
      this.r.ingest({
        t: "revision",
        ts: Math.min(Date.now(), ts),
        source: "WhatsApp",
        account: this.account,
        item,
        thread,
        title,
        mode,
        revision,
        text: [body, digest && "Media SHA256 " + digest, transcript]
          .filter(Boolean)
          .join("\n")
          .slice(0, 131072),
      });
      if (this.r.corpus().has(id)) {
        if (digest)
          this.r.corpus().linkMedia(id, Number(m.rowid), digest, mediaExtension(String(m.local_path)));
        added++;
      }
    }
    if (!mediaOnly && rows.length) {
      if (older || !cursor) a.setting(prefix + ":before", String(rows[0]!.rowid));
      if (!older) a.setting(prefix, String(rows.at(-1)!.rowid));
    }
    if (!mediaOnly && !older) {
      if (!last || shouldCheckChanges) {
        a.setting(prefix + ":changed", String(now));
        this.scanned = Date.now();
      }
      if (!rows.length || Number(rows.at(-1)?.rowid) >= this.tail) this.catchup = false;
    }
    return { added, removed, unavailable, scanned: rows.length };
  }
}
export function segments(raw: string, speakers = "{}") {
  const map = JSON.parse(speakers) || {};
  const lines: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const e = JSON.parse(line);
    if (!e?.text || e.marker || e.entryKind === "marker") continue;
    const legacy =
      typeof e.speaker === "string" ? /^(Local|Remote|Speaker) (\d+)$/.exec(e.speaker) : undefined;
    const source =
      e.speaker?.source ??
      (legacy?.[1] === "Local" ? "mic" : legacy?.[1] === "Remote" ? "system" : "refined");
    const a = map.assignments?.[e.speaker?.id ?? legacy?.[2]];
    const person =
      map.people?.[typeof a === "string" ? a : a?.user || a?.dom || a?.mic || a?.llm || a?.consensus];
    const who =
      source === "mic"
        ? "Owner"
        : source === "system"
          ? "Participant"
          : person?.origin === "self"
            ? "Owner"
            : person?.name || e.speaker?.name || "Unknown";
    lines.push("[" + Number(e.startRecordingMs ?? 0) / 1000 + "s] " + who + " · " + e.text);
  }
  return lines.join("\n");
}
export async function wispr(
  r: FocusRecord,
  root: string,
  since: number,
  transcript?: (id: string) => Promise<string>,
  signal?: AbortSignal,
) {
  const meetings = read(
    join(root, "flow.sqlite"),
    "SELECT id,title,modifiedAt,endedAt,isDeleted,finalized,transcriptReady,summaryReady,refineStatus,historyLocked,contentWithheld,summary,calendarEventExternalId,speakerMap FROM Meetings",
  );
  let added = 0,
    missing = 0;
  for (const m of meetings) {
    const item = String(m.id),
      title = String(m.title || "Meeting");
    if (!/^[a-zA-Z0-9_-]+$/.test(item)) continue;
    const key = hash("Wispr", "local", item);
    if (m.isDeleted || m.historyLocked || m.contentWithheld) {
      r.corpus().withdraw(key);
      r.corpus().attention.setting("wispr:" + hash(item), "");
      continue;
    }
    if (
      !m.finalized ||
      !m.transcriptReady ||
      m.summaryReady !== 1 ||
      m.refineStatus !== "complete" ||
      blocked({ app: "Wispr", title }, r.policy) ||
      r.corpus().suppressed(key)
    )
      continue;
    let body = "";
    const folder = join(root, "meetings", item);
    const signature = "wispr:" + hash(item);
    const version = hash(
      m.modifiedAt,
      m.summary,
      m.speakerMap,
      ["refined.ndjson", "live.ndjson", "upload.ogg", "upload.wav"].map((name) => {
        const file = statSync(join(folder, name), { throwIfNoEntry: false });
        return file && [file.size, file.mtimeMs];
      }),
    );
    const a = r.corpus().attention;
    if (a.setting(signature) === version) continue;
    for (const name of ["refined.ndjson", "live.ndjson"]) {
      const path = join(folder, name);
      if (existsSync(path)) body = segments(readFileSync(path, "utf8"), String(m.speakerMap || "{}"));
      if (body) break;
    }
    const asyncRead = !body;
    if (!body && transcript) body = await transcript(item);
    signal?.throwIfAborted();
    if (!body && signal && Number(m.endedAt) >= since) {
      const audio = ["upload.ogg", "upload.wav"].map((x) => join(folder, x)).find((x) => existsSync(x));
      const tag = "listened:" + hash(item, m.modifiedAt);
      if (audio && !r.corpus().attention.setting(tag)) {
        body = await listen(audio, signal, true);
        signal.throwIfAborted();
        if (!body) r.corpus().attention.setting(tag, "silent");
      }
    }
    if (asyncRead) {
      const current = read(
        join(root, "flow.sqlite"),
        "SELECT id,modifiedAt,isDeleted,contentWithheld,historyLocked,finalized,summaryReady,transcriptReady,refineStatus FROM Meetings",
      ).find((row) => row.id === item);
      if (!current || current.isDeleted || current.contentWithheld || current.historyLocked) {
        r.corpus().withdraw(key);
        continue;
      }
      if (
        !current.finalized ||
        !current.summaryReady ||
        !current.transcriptReady ||
        current.refineStatus !== "complete" ||
        current.modifiedAt !== m.modifiedAt
      )
        continue;
    }
    if (!body) missing++;
    const text = [m.summary, body].filter(Boolean).join("\n").slice(0, 131072);
    if (!text) continue;
    const ts = Number(m.endedAt),
      revision = hash(m.modifiedAt, title, text);
    if (r.corpus().has(hash(key, revision))) {
      if (body) a.setting(signature, version);
      continue;
    }
    r.ingest({
      t: "revision",
      source: "Wispr",
      account: "local",
      item,
      thread: String(m.calendarEventExternalId || item),
      revision,
      title,
      text,
      ts: Math.min(ts, Date.now()),
      mode: ts >= since ? "live" : "history",
    });
    if (r.corpus().has(hash(key, revision))) {
      if (body) a.setting(signature, version);
      added++;
    }
  }
  return { added, missing };
}
