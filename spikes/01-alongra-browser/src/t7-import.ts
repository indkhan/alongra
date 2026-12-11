// 7. Import Chrome's password export (CSV: name,url,username,password,note) into the vault.
// Uses a fake CSV made here and deleted afterwards.
import { writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as vault from "./vault.ts";
import { OUT, save } from "./out.ts";

/** RFC 4180 CSV parser (quotes, doubled quotes, commas and newlines inside quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let f = ""; let q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(f); f = ""; if (row.some((x) => x !== "")) rows.push(row); row = [];
    } else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows;
}

export interface ImportReport { rows: number; imported: number; skippedNonWeb: number; duplicatesSameOrigin: { origin: string; usernames: number }[]; badUrl: number }

export function importChromeCsv(path: string, opts: { dryRun?: boolean } = {}): ImportReport {
  const [header, ...rows] = parseCsv(readFileSync(path, "utf8"));
  const col = (n: string) => header.indexOf(n);
  for (const n of ["name", "url", "username", "password"]) if (col(n) < 0) throw new Error(`not a Chrome password export (no ${n} column)`);
  const byOrigin = new Map<string, { username: string; password: string; note: string }[]>();
  const rep: ImportReport = { rows: rows.length, imported: 0, skippedNonWeb: 0, duplicatesSameOrigin: [], badUrl: 0 };
  for (const r of rows) {
    let origin: string;
    try {
      const u = new URL(r[col("url")]);
      if (u.protocol !== "https:" && u.protocol !== "http:") { rep.skippedNonWeb++; continue; } // android://, etc.
      origin = u.origin;
    } catch { rep.badUrl++; continue; }
    const list = byOrigin.get(origin) ?? [];
    list.push({ username: r[col("username")], password: r[col("password")], note: col("note") >= 0 ? r[col("note")] : "" });
    byOrigin.set(origin, list);
  }
  for (const [origin, list] of byOrigin) {
    if (list.length > 1) rep.duplicatesSameOrigin.push({ origin, usernames: list.length });
    // One credential per origin in this spike: keep the first. (Real Passwords page: one entry per origin + username.)
    const e = list[0];
    if (!opts.dryRun) vault.put({ origin, username: e.username, password: e.password, note: e.note || undefined });
    rep.imported++;
  }
  return rep;
}

// Fake export in Chrome's exact format (Chrome writes CRLF? It writes LF; test both by mixing).
const csvPath = resolve(OUT, "fake-chrome-passwords.csv");
const fake = [
  "name,url,username,password,note",
  "example.org,https://example.org/login,alice@example.org,fake-pass-1,",
  `uni.example,https://portal.uni.example/sso/login?x=1,student42,"fake,with,commas ""and quotes""","multi\nline note"`,
  "uni.example,https://portal.uni.example/other,second-account,fake-pass-3,",
  "app,android://abc123@com.example.app/,bob,fake-pass-4,",
  "bad,not a url,carol,fake-pass-5,",
  "shop.example,http://shop.example:8080/,dave,fake-pass-6,note here\r",
].join("\n") + "\n";
writeFileSync(csvPath, fake);
const rep = importChromeCsv(csvPath);
const check = vault.get("https://portal.uni.example")!;
const result = {
  report: rep,
  quotedPasswordRoundTrip: check.password.reveal() === 'fake,with,commas "and quotes"',
  noteKept: check.note === "multi\nline note",
  inVault: vault.list().map((e) => `${e.origin} (${e.username})`),
};
// Clean up: delete the CSV and the imported test credentials.
rmSync(csvPath);
for (const e of vault.list()) vault.remove(e.origin);
save("t7-import", { ...result, csvDeleted: !existsSync(csvPath), alongraCredsLeft: vault.list().length });
