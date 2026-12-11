import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const OUT = resolve(import.meta.dirname, "..", "out");

export function save(name: string, data: unknown): void {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, `${name}.json`), JSON.stringify(data, null, 2));
  console.log(name, JSON.stringify(data, null, 2));
}
