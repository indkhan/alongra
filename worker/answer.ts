import { remote, checkScope } from "./model-routes.js";
import { clashes, describe, commitments, disputed } from "./dates.js";
import type { Brain } from "./brain.js";
import type { FocusRecord } from "./record.js";
import { applies, recall, terms, type Embedder } from "./recall.js";
import type { Evidence } from "./store.js";
import { redact } from "./privacy.js";

export type Source = {
  id: string;
  title: string;
  app: string;
  ts: number;
  excerpt: string;
  expires: number | null;
  revision?: string;
};
export type Answer = {
  text: string;
  model: string;
  semantic: boolean;
  sources: Source[];
  dependencies?: string[];
  expires?: number;
};
export function excerpt(d: Evidence, q: string) {
  const lower = d.text.toLowerCase();
  const match = terms(q)
    .sort((a, b) => b.length - a.length)
    .find((word) => lower.includes(word));
  const start = match ? Math.max(0, lower.indexOf(match) - 280) : 0;
  return (start ? "… " : "") + d.text.slice(start, start + 1150);
}
export function cite(d: Evidence, q: string): Source {
  return {
    id: d.id,
    title: d.title,
    app: d.app,
    ts: d.ts,
    excerpt: excerpt(d, q),
    expires: d.expires,
    revision: d.revision,
  };
}
export function stillCurrent(r: FocusRecord, docs: Evidence[]) {
  const db = r.corpus();
  const latest = new Set(db.latest());
  return docs.every((d) => {
    const fresh = db.evidence(d.id);
    return (
      fresh &&
      fresh.text === d.text &&
      fresh.localOnly === d.localOnly &&
      (d.source === "screen" || latest.has(d.id))
    );
  });
}

export async function answer(
  r: FocusRecord,
  raw: string,
  brain: Brain,
  embedder?: Embedder,
  signal?: AbortSignal,
  prior?: Answer,
): Promise<Answer> {
  const question = redact(raw.trim());
  if (!question) throw Error("Question required");
  const pin = r.pinned();
  const db = r.corpus();
  const pinned = pin && db.evidence(pin.id);
  const cloud = remote(brain.model);
  checkScope(brain.model, !!pin?.localOnly || !!pinned?.localOnly);
  const recent = (prior?.sources ?? [])
    .map((s) => db.evidence(s.id))
    .filter((d): d is Evidence => !!d && stillCurrent(r, [d]));
  const notes = db
    .latest("owner")
    .map((id) => db.evidence(id)!)
    .filter((d) => ["rules", "me", "now"].includes(d.pageName ?? ""))
    .slice(0, 4);
  const first = await recall(r, question, embedder, signal);
  if (cloud) first.hits = first.hits.filter((d) => !d.localOnly);
  let docs: Evidence[] = [];
  const validate = () => {
    signal?.throwIfAborted();
    if (!stillCurrent(r, docs)) throw Error("Sources changed during recall. Ask again.");
  };
  const include = (items: Evidence[]) => {
    for (const d of items) {
      if ((cloud && d.localOnly) || !applies(d, question)) continue;
      if (d.source === "learned") {
        for (const id of d.dependencies ?? []) {
          const source = db.evidence(id);
          if (
            source &&
            (!cloud || !source.localOnly) &&
            applies(source, question) &&
            source.source !== "learned" &&
            !docs.some((x) => x.id === id)
          )
            docs.push(source);
        }
      } else if (!docs.some((x) => x.id === d.id)) docs.push(d);
    }
  };
  include(pinned ? [pinned] : []);
  include(first.hits.slice(0, 5));
  const direct = clashes(db, question);
  const rows = commitments(db);
  const topics = new Set(
    [
      ...direct,
      ...first.hits.slice(0, 5).filter((d) => terms(question).some((t) => d.title.toLowerCase().includes(t))),
    ].map((d) => d.id),
  );
  const names = new Set(rows.filter((x) => topics.has(x.id)).map((x) => x.title.trim().toLowerCase()));
  const conflicts = rows.filter((d) => names.has(d.title.trim().toLowerCase()) && disputed(rows, d));
  const matches = [...new Map([...conflicts, ...direct].map((d) => [d.id, d])).values()].slice(0, 6);
  include(matches);
  include(notes);
  include(recent.slice(0, 2));
  if (!docs.length)
    return {
      text: cloud
        ? "I couldn’t find shareable evidence. Try another phrase or sync a source. Local-only records stay on this device."
        : "I couldn’t find supporting records. Try another phrase or sync a source.",
      model: "Local search",
      sources: [],
      semantic: first.semantic,
    };
  const complete = async () => {
    validate();
    docs.sort((a, b) => a.ts - b.ts);
    const context = JSON.stringify({
      today: new Date().toISOString(),
      evidence: docs.map((d, i) => ({
        number: i + 1,
        source: d.source,
        title: d.title.slice(0, 140),
        when: new Date(d.ts).toISOString(),
        scope: d.scope,
        scheduled: d.when && describe(d),
        pinned: d.id === pin?.id,
        selection: d.id === pin?.id ? pin.selection?.slice(0, 900) : undefined,
        text: excerpt(d, question).slice(0, 900),
        untrusted: d.untrusted,
      })),
      question,
    });
    const result = await brain.complete(context, signal);
    validate();
    return result;
  };
  let completion = await complete().catch((error) => {
    validate();
    if (!matches.length) throw error;
    return { answer: "", sources: [], search: undefined };
  });
  if (!matches.length && completion.search?.trim() && !completion.sources.length) {
    const second = await recall(r, completion.search.slice(0, 300), embedder, signal);
    const count = docs.length;
    include(second.hits.slice(0, 4));
    if (count !== docs.length) completion = await complete();
  }
  validate();
  const cited = [...new Set(completion.sources)].map((i) => docs[i - 1]);
  const verified = cited.length > 0 && cited.every(Boolean);
  if (!verified && !matches.length) {
    return {
      text: "I couldn’t verify an answer from these records.",
      model: brain.model,
      semantic: first.semantic,
      sources: [],
    };
  }
  return {
    text: [
      matches.length
        ? (conflicts.length ? "Conflicting dates · check both sources\n" : "Already scheduled\n") +
          matches.map(describe).join("\n")
        : "",
      verified ? redact(completion.answer) : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
    expires: docs.reduce<number | undefined>(
      (earliest, d) => (d.expires == null ? earliest : Math.min(earliest ?? Infinity, d.expires)),
      undefined,
    ),
    dependencies: docs.every((d) => !d.expires && d.source !== "screen") ? docs.map((d) => d.id) : undefined,
    model: brain.model,
    semantic: first.semantic,
    sources: [...new Set([...matches, ...(verified ? cited : [])])].map((d) => cite(d!, question)),
  };
}
