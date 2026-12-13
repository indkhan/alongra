import type { FocusRecord } from "./record.js";
import type { History, Evidence } from "./store.js";
import { redact } from "./privacy.js";

export function lessons(db: History, scope: string) {
  const key = scope.trim().normalize("NFC").toLowerCase();
  if (!key) return [];
  return db
    .latest("owner")
    .map((id) => db.evidence(id)!)
    .filter((d) => d.pageName === "lessons" && d.scope?.normalize("NFC").toLowerCase() === key);
}
export function applies(d: Evidence, q: string) {
  if (d.pageName === "dreams") return false;
  if (d.pageName !== "lessons") return true;
  const words = (s: string) => " " + s.normalize("NFC").toLowerCase().replace(/\s+/gu, " ").trim() + " ";
  return !!d.scope && words(q).includes(words(d.scope));
}
export interface Embedder {
  model: string;
  embed(texts: string[], signal?: AbortSignal): Promise<number[][]>;
}

export const terms = (s: string) =>
  [
    ...new Set(
      s
        .toLowerCase()
        .normalize("NFKC")
        .match(/[\p{L}\p{N}]+/gu) ?? [],
    ),
  ].slice(0, 40);

function unit(values: number[]) {
  const scale = Math.sqrt(values.reduce((sum, n) => sum + n * n, 0));
  if (!scale || !Number.isFinite(scale)) throw Error("Invalid embedding");
  return Float32Array.from(values, (n) => n / scale);
}

export async function recall(record: FocusRecord, query: string, embedder?: Embedder, signal?: AbortSignal) {
  const db = record.corpus();
  const tokens = terms(redact(query));
  const latest = new Set(db.latest());
  const lexical = db.lexical(tokens).filter((id) => latest.has(id));
  const candidates = new Set(lexical);
  const similarities = new Map<string, number>();
  let semantic = false;
  if (embedder && tokens.length) {
    try {
      const vectors = db.vectors(embedder.model);
      const pending = [...new Set([...lexical, ...latest])].filter((id) => !vectors.has(id));
      // Backfill in small batches. Keep lexical results available on a cold model.
      let remaining = 96;
      for (let i = 0; i < pending.length && remaining > 0; i += 16) {
        const docs = pending
          .slice(i, i + 16)
          .map((id) => record.corpus().evidence(id))
          .filter((d): d is Evidence => !!d && !d.localOnly && !!d.text);
        if (!docs.length) continue;
        const batch = await embedder.embed(
          docs.map((d) => d.title + "\n" + d.text.slice(0, 3000)),
          signal,
        );
        for (const [j, d] of docs.entries()) {
          const vector = unit(batch[j]!);
          const fresh = record.corpus().evidence(d.id);
          if (!fresh || fresh.localOnly || fresh.text !== d.text) continue;
          db.index(d.id, embedder.model, vector);
          vectors.set(d.id, vector);
          remaining--;
        }
      }
      const q = unit((await embedder.embed([redact(query)], signal))[0]!);
      for (const [id, v] of vectors) {
        if (!latest.has(id) || v.length !== q.length) continue;
        similarities.set(
          id,
          v.reduce((sum, n, j) => sum + n * q[j]!, 0),
        );
      }
      [...similarities]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .forEach(([id]) => candidates.add(id));
      semantic = true;
    } catch {
      signal?.throwIfAborted();
    }
  }
  // Rerank after fusion. Lexical-only documents can win without a vector.
  const ranked = [];
  for (const id of candidates) {
    const d = record.corpus().evidence(id);
    if (!d || !applies(d, query)) continue;
    const haystack = (d.title + " " + d.text).toLowerCase();
    const matches = tokens.filter((t) => haystack.includes(t)).length;
    const rank = lexical.indexOf(id);
    const score =
      matches / Math.max(1, tokens.length) +
      (rank < 0 ? 0 : 1 / (rank + 4)) +
      (d.localOnly ? 0 : (similarities.get(id) ?? 0)) +
      (haystack.includes(query.toLowerCase()) ? 0.35 : 0);
    ranked.push({ d, score });
  }
  ranked.sort((a, b) => b.score - a.score || b.d.ts - a.d.ts);
  return { semantic, hits: ranked.slice(0, 12).map((x) => x.d) };
}
