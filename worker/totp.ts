// RFC 6238 TOTP (and RFC 4226 HOTP) with node:crypto. Seeds are base32 as sites show them.
import { createHmac } from "node:crypto";

export function base32Decode(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = s.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0,
    val = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = A.indexOf(ch);
    if (i < 0) throw new Error("bad base32");
    val = (val << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function hotp(key: Buffer, counter: bigint, digits = 6, algo = "sha1"): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(counter);
  const h = createHmac(algo, key).update(msg).digest();
  const o = h[h.length - 1]! & 15;
  const bin = ((h[o]! & 127) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!;
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export function totp(seedBase32: string, atMs = Date.now(), step = 30, digits = 6, algo = "sha1"): string {
  return hotp(base32Decode(seedBase32), BigInt(Math.floor(atMs / 1000 / step)), digits, algo);
}

/** Seconds left in the current window; login() waits for a fresh code if fewer than 5 remain. */
export const secondsLeft = (atMs = Date.now(), step = 30) => step - (Math.floor(atMs / 1000) % step);
