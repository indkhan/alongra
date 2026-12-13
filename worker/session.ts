import { z } from "zod";
import { join } from "node:path";
import { answer, cite, type Answer } from "./answer.js";
import { assistant, embedding } from "./brain.js";
import { learnProcedure, projectCrew } from "./procedures.js";
import { dream } from "./dream.js";
import { Notebook } from "./notebook.js";
import { changeServer, configuration, home, name } from "./settings.js";
import { hash } from "./store.js";
import type { FocusRecord } from "./record.js";
import { apps, connect } from "./mcp.js";
import { notifications, save, sources, sync } from "./accounts.js";

export class Session {
  private notebook?: Notebook;
  private task?: AbortController;
  private previous?: Answer;
  private cursors = new Map<string, string>();
  private timer?: NodeJS.Timeout;
  constructor(
    private r: FocusRecord,
    private send: (msg: object) => void,
    private root = home,
  ) {}
  private nightly?: NodeJS.Timeout;
  private background?: AbortController;
  startLearning() {
    this.nightly = setInterval(async () => {
      if (this.task || this.background) return;
      const db = this.r.corpus(),
        today = new Date().toDateString();
      if (db.purgePending()) {
        try {
          this.notes().refresh();
        } catch {
          return;
        }
      }
      if (!this.r.idleForReview || (db.attention.setting("review-day") === today && !db.dreamBatch().length))
        return;
      const controller = (this.background = new AbortController());
      try {
        await dream(this.r, this.notes(), controller.signal);
        await learnProcedure(this.r, controller.signal);
        projectCrew(this.r, this.root);
        db.attention.setting("review-day", today);
        this.overview();
      } catch {
        if (!controller.signal.aborted)
          this.send({ statusLine: "Local review paused. Retry from Notebook." });
      } finally {
        this.background = undefined;
      }
    }, 300000);
  }
  private notes() {
    return (this.notebook ??= new Notebook(this.r, join(this.root, "memory")));
  }
  cancel(clear = false) {
    this.task?.abort();
    this.task = undefined;
    this.send({ busy: false });
    if (clear) {
      clearTimeout(this.timer);
      this.previous = undefined;
      this.send({ answer: null, statusLine: "" });
    }
  }
  close() {
    clearInterval(this.nightly);
    this.background?.abort();
    this.cancel(true);
    this.cursors.clear();
  }
  private overview() {
    const db = this.r.corpus();
    this.send({
      memory: [...db.latest("owner"), ...db.latest("learned")].map((id) => {
        const d = db.evidence(id)!;
        return {
          ...cite(d, ""),
          page: d.pageName,
          scope: d.scope,
          when: d.when,
          excerpt: d.text,
          learned: d.dependencies?.map((key) => cite(db.evidence(key)!, "")),
        };
      }),
      servers: Object.keys(configuration().servers),
    });
  }
  forget(id: string) {
    this.cancel(true);
    this.r.forget(id);
    projectCrew(this.r, this.root);
    if (this.r.corpus().purgePending()) this.notes().refresh();
    this.overview();
  }
  async handle(raw: unknown) {
    const m = z.record(z.string(), z.unknown()).parse(raw);
    if (m.action === "cancel") {
      this.cancel();
      this.send({ statusLine: "Stopped." });
      return;
    }
    if (m.action === "reset") {
      this.cancel(true);
      return;
    }
    if (m.action === "overview") {
      this.overview();
      return;
    }
    if (m.action === "keep" && this.previous) {
      this.notes().keep(this.previous);
      this.overview();
      this.send({ statusLine: "Saved in Journal with source links." });
      return;
    }
    if (m.action === "server") {
      this.cancel(true);
      this.send({ servers: changeServer(m.name, m.config) });
      return;
    }
    if (m.action === "remember") {
      this.cancel(true);
      this.notes().remember(m.note);
      this.overview();
      this.send({ saved: true, statusLine: "Saved in your local notebook." });
      return;
    }
    if (!["dream", "ask", "sync", "tools", "read"].includes(String(m.action))) return;
    this.background?.abort();
    this.cancel(m.action !== "ask");
    const controller = (this.task = new AbortController());
    const signal = controller.signal;
    this.send({
      busy: true,
      statusLine:
        m.action === "dream"
          ? "Reviewing local records…"
          : m.action === "ask"
            ? "Checking local sources…"
            : "Reading connected sources…",
    });
    try {
      const cfg = configuration();
      if (m.action === "dream") {
        const count = await dream(this.r, this.notes(), signal);
        await learnProcedure(this.r, signal);
        projectCrew(this.r, this.root);
        this.overview();
        this.send({ statusLine: "Local review complete · " + count + " new notes" });
      } else if (m.action === "ask") {
        const query = z.string().trim().min(1).max(2048).parse(m.query);
        const result = await answer(
          this.r,
          query,
          assistant(cfg.models.orchestrator),
          embedding(cfg.models.search),
          signal,
          this.previous,
        );
        signal.throwIfAborted();
        this.previous = result;
        clearTimeout(this.timer);
        const expiry = result.expires ?? Infinity;
        if (Number.isFinite(expiry))
          this.timer = setTimeout(
            () => this.cancel(true),
            Math.min(2147483647, Math.max(0, expiry - Date.now())),
          );
        this.send({
          answer: { ...result, dependencies: undefined, canKeep: !!result.dependencies },
          statusLine: "",
        });
      } else if (m.action === "sync") {
        const query = z
          .string()
          .trim()
          .max(512)
          .parse(m.query ?? "");
        const selected = z
          .enum(["Gmail", "Sent", "Calendar", "Notion", "GitHub", "Notifications"])
          .parse(m.source);
        const key = hash(selected, query);
        const cursor = m.more ? this.cursors.get(key) : undefined;
        const result = await (async () => {
          if (selected === "Notifications") return notifications(this.r, signal);
          const reader = await apps(signal);
          try {
            return await sync(
              this.r,
              reader,
              sources.parse(selected === "Sent" ? "Gmail" : selected),
              signal,
              { query, cursor, sent: selected === "Sent", count: 10 },
            );
          } finally {
            reader.close();
          }
        })();
        signal.throwIfAborted();
        const next = "next" in result ? result.next : undefined;
        if (selected === "Calendar") this.notes().refresh();
        if (typeof next === "string") this.cursors.set(key, next);
        else this.cursors.delete(key);
        this.send({
          more: !!next,
          statusLine:
            selected +
            " · " +
            result.scanned +
            " read · " +
            result.added +
            " new · " +
            result.failed +
            " failed",
        });
      } else {
        const id = name.parse(m.name);
        const server = cfg.servers[id];
        if (!server) throw Error();
        const reader = await connect(server, signal);
        try {
          if (m.action === "tools") {
            this.send({ tools: reader.tools, statusLine: reader.tools.length + " declared read-only tools" });
          } else {
            const tool = name.parse(m.tool);
            const args = z.record(z.string(), z.unknown()).parse(m.args);
            const value = await reader.read(tool, args);
            signal.throwIfAborted();
            const added = save(this.r, {
              source: "MCP/" + id,
              account: hash(server),
              title: id + " · " + tool,
              item: hash(tool, args),
              text: typeof value === "string" ? value : JSON.stringify(value),
            });
            this.send({ statusLine: added ? "Read saved to local history." : "No new record." });
          }
        } finally {
          reader.close();
        }
      }
    } catch {
      if (!signal.aborted)
        this.send({
          statusLine:
            m.action === "ask"
              ? "Answer unavailable. Check Ollama and your local models."
              : "Read failed. Check sign-in, permissions and the request. Partial results may be searchable.",
        });
    } finally {
      if (this.task === controller) {
        this.task = undefined;
        this.send({ busy: false });
        if (this.r.corpus().purgePending()) {
          this.notes().refresh();
          this.overview();
        }
      }
    }
  }
}
