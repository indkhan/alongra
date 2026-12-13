import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { FocusRecord } from "./record.js";
import { interval } from "./events.js";
import { agenda } from "./dates.js";
import { hash } from "./store.js";
import { redact } from "./privacy.js";
import type { Answer } from "./answer.js";

export const note = z.object({
  page: z.enum(["me", "rules", "now", "journal", "people", "projects", "dates", "lessons"]),
  scope: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(4000),
  when: interval.optional(),
  replaces: z.string().optional(),
});
const marker = ".alongra-managed";
export class Notebook {
  constructor(
    private record: FocusRecord,
    private path: string,
  ) {
    mkdirSync(path, { recursive: true });
    if (lstatSync(path).isSymbolicLink()) throw Error("Notebook path cannot be a link");
    if (!existsSync(join(path, marker))) {
      if (readdirSync(path).length) throw Error("Existing notebook requires review");
      writeFileSync(join(path, marker), "Generated from Alongra owner turns. Edit in Alongra.\n");
    }
    this.refresh();
  }
  remember(input: unknown) {
    const n = note.parse(input);
    if ((n.page === "dates") !== !!n.when) throw Error("Choose a start and end");
    const db = this.record.corpus();
    const previous = n.replaces ? db.evidence(n.replaces) : undefined;
    if (n.replaces && (!previous || previous.source !== "owner" || !db.latest("owner").includes(n.replaces)))
      throw Error("Stale correction");
    const ts = Math.max(Date.now(), previous?.ts ?? 0);
    const item = previous?.item ?? hash("owner", randomUUID());
    const id = hash(item, randomUUID());
    const scope = redact(n.scope);
    if (
      !db.put(
        id,
        item,
        ts,
        ts,
        {
          app: "Notebook",
          source: "owner",
          pageName: n.page,
          when: n.when && { start: n.when.start, end: n.when.end },
          scope,
          title: scope,
          revision: id,
          localOnly: true,
          supersedes: n.replaces,
        },
        { text: redact(n.text) },
      )
    )
      throw Error("Suppressed note");
    this.refresh();
    return id;
  }
  keep(a: Answer) {
    const db = this.record.corpus(),
      latest = new Set(db.latest());
    const dependencies = a.dependencies;
    if (
      !dependencies?.length ||
      !a.sources.length ||
      a.sources.some((s) => !dependencies.includes(s.id)) ||
      dependencies.some((id) => {
        const d = db.evidence(id);
        return !d || !latest.has(id) || d.expires != null || ["learned", "screen"].includes(d.source);
      })
    )
      throw Error("Answer needs current, durable evidence");
    const text = redact(a.text),
      ts = Date.now(),
      id = hash("learned", dependencies, text);
    if (
      !db.put(
        id,
        id,
        ts,
        ts,
        {
          app: "Notebook",
          source: "learned",
          pageName: "journal",
          title: a.sources[0]!.title,
          localOnly: true,
          dependencies,
          scope: a.model,
          revision: id,
        },
        { text },
      )
    )
      throw Error("Forgotten answer");
    this.refresh();
    return id;
  }
  refresh() {
    const db = this.record.corpus();
    const git = (...args: string[]) =>
      execFileSync(
        "git",
        [
          "-c",
          "user.name=Alongra",
          "-c",
          "user.email=local@alongra.invalid",
          "-c",
          "core.hooksPath=NUL",
          "-c",
          "commit.gpgsign=false",
          ...args,
        ],
        { cwd: this.path, windowsHide: true, stdio: "pipe", encoding: "utf8" },
      );
    const repo = join(this.path, ".git");
    if (existsSync(repo) && (!lstatSync(repo).isDirectory() || lstatSync(repo).isSymbolicLink()))
      throw Error("Unexpected notebook repository");
    const pages = ["me", "rules", "now", "journal", "people", "projects", "dates", "lessons", "dreams"];
    const current = new Set(db.latest("owner"));
    const rows = db.ownerRows().filter((d) => current.has(d.id));
    rows.push(...db.latest("learned").map((id) => db.evidence(id)!));
    const files = [...pages, "index"].map((p) => p + ".md");
    // This repository is a projection. No user repository or remote is touched.
    if (db.purgePending() && existsSync(repo)) rmSync(repo, { recursive: true });
    if (!existsSync(repo)) git("init", "-q");
    for (const page of [...pages, "index"]) {
      const body =
        page === "index"
          ? pages.map((p) => "- [" + p + "](" + p + ".md)")
          : rows
              .filter((d) => d.pageName === page)
              .map(
                (d) =>
                  "- " +
                  d.scope?.replaceAll("\n", " ") +
                  " · " +
                  (d.when ? new Date(d.when.start).toLocaleString() + " · " : "") +
                  d.text.replaceAll("\n", " ") +
                  (d.dependencies
                    ? d.dependencies.map((id) => " [src:" + id + "]").join("")
                    : " [you:" + d.id + "]"),
              );
      if (page === "now") body.push(...agenda(db, Date.now()));
      const path = join(this.path, page + ".md");
      if (existsSync(path) && !lstatSync(path).isFile()) throw Error("Unexpected notebook file");
      const content = "# " + page + "\n\n" + body.join("\n") + "\n";
      if (!existsSync(path) || readFileSync(path, "utf8") !== content) writeFileSync(path, content);
    }
    git("add", "--", ...files, marker);
    if (git("diff", "--cached", "--name-only").trim())
      git("commit", "-qm", "Update sourced notes", "--", ...files, marker);
    db.purged();
  }
}
