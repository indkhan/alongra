import { z } from "zod";

const patterns = z.array(z.string().trim().min(1).max(256)).max(256).default([]);
export const rules = z.strictObject({
  apps: patterns,
  titles: patterns,
  urls: patterns,
  all: patterns,
});
export const settings = z.strictObject({
  never: rules.prefault({}),
  local: rules.prefault({}),
  agentPids: z.array(z.number().int().positive()).default([]),
});
export type Policy = z.infer<typeof settings>;
export type Surface = { app: string; title: string; url?: string; pid?: number };

function matches(value: string, patterns: string[]) {
  // Literal substrings and * wildcards, without running user-supplied regex.
  return patterns.some((pattern) => {
    let pos = 0;
    for (const part of pattern.toLowerCase().split("*")) {
      const start = value.indexOf(part, pos);
      if (start < 0) return false;
      pos = start + part.length;
    }
    return true;
  });
}
function hit(surface: Surface, list: Policy["never"]) {
  const app = surface.app.toLowerCase(),
    title = surface.title.toLowerCase();
  const url = surface.url?.toLowerCase() ?? "";
  return (
    matches(app, list.apps) ||
    matches(title, list.titles) ||
    matches(url, list.urls) ||
    matches([app, title, url].join("\n"), list.all)
  );
}
const privateWindow =
  /incognito|inprivate|inkognito|private (?:browsing|window)|privates fenster|1password|bitwarden|keepass|lastpass|dashlane|proton pass|password manager|passwortmanager|banking|\bbank\b|sparkasse|deutschebank|commerzbank/i;
export function blocked(s: Surface, policy: Policy) {
  return (
    policy.agentPids.includes(s.pid ?? 0) ||
    privateWindow.test([s.app, s.title, s.url].join("\n")) ||
    hit(s, policy.never)
  );
}
export function localOnly(s: Surface, policy: Policy) {
  return hit(s, policy.local);
}

export function redact(text: string) {
  return text
    .replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/gi, "[redacted]")
    .replace(/\bhttps?:\/\/[^\s<>"']+/gi, (raw) => URL.parse(raw)?.origin ?? "[redacted]")
    .replace(
      /\b(?:password|passwort|passwd|secret|api[ _-]?key|(?:access[_ -]?|refresh[_ -]?)token|authorization(?!\s+(?:for|from|to|before|after|of)\s)|otp|verification code|one.time (?:password|code))["']?[\s:=]*(?:is\s+)?(?:bearer\s+|basic\s+)?(?:"[^"]*"|'[^']*'|\S+)/gi,
      "[redacted]",
    )
    .replace(
      /\b(?:bearer\s+\S+|sk-[\w-]{10,}|gh[pousr]_\w+|github_pat_\w+|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+|xox[baprs]-[\w-]+)/gi,
      "[redacted]",
    )
    .replace(/\b(?:\d[ -]?){12,18}\d\b|\b\d{6,8}\b/g, "[redacted]");
}
