import type { Api } from "./model-routes.js";
// Windows Credential Manager vault (generic credentials) via advapi32, no native build step.
// Target: alongra:browser:<origin>. UserName = login name. Blob = JSON {password, totp?} in UTF-8.
// Nothing here ever logs a secret; callers get a Secret object whose toString/JSON is redacted.
import koffi from "koffi";

const advapi = koffi.load("advapi32.dll");
const FILETIME = koffi.struct("FILETIME", { lo: "uint32_t", hi: "uint32_t" });
const CREDENTIALW = koffi.struct("CREDENTIALW", {
  Flags: "uint32_t",
  Type: "uint32_t",
  TargetName: "str16",
  Comment: "str16",
  LastWritten: FILETIME,
  CredentialBlobSize: "uint32_t",
  CredentialBlob: "void *",
  Persist: "uint32_t",
  AttributeCount: "uint32_t",
  Attributes: "void *",
  TargetAlias: "str16",
  UserName: "str16",
});
const CredWriteW = advapi.func("bool __stdcall CredWriteW(CREDENTIALW *cred, uint32_t flags)");
const CredReadW = advapi.func(
  "bool __stdcall CredReadW(str16 target, uint32_t type, uint32_t flags, _Out_ void **cred)",
);
const CredDeleteW = advapi.func("bool __stdcall CredDeleteW(str16 target, uint32_t type, uint32_t flags)");

const CredFree = advapi.func("void __stdcall CredFree(void *buf)");
const kernel = koffi.load("kernel32.dll");
const GetLastError = kernel.func("uint32_t __stdcall GetLastError()");

const CRED_TYPE_GENERIC = 1;
const CRED_PERSIST_LOCAL_MACHINE = 2; // survives logoff, not roamed

export const PREFIX = "alongra:browser:";

/** A secret that refuses to be printed. Only login() reads .reveal(). */
export class Secret {
  #v: string;
  constructor(v: string) {
    this.#v = v;
  }
  reveal(): string {
    return this.#v;
  }
  toString() {
    return "[secret]";
  }
  toJSON() {
    return "[secret]";
  }
  [Symbol.for("nodejs.util.inspect.custom")]() {
    return "[secret]";
  }
}

export interface Entry {
  origin: string;
  username: string;
  password: Secret;
  totp?: Secret;
  note?: string;
}

export function originOf(url: string): string {
  return new URL(url).origin;
}

export function put(e: {
  origin: string;
  username: string;
  password: string;
  totp?: string;
  note?: string;
}): void {
  writeCredential(PREFIX + originOf(e.origin), e);
}

function writeCredential(
  target: string,
  e: { username: string; password: string; totp?: string; note?: string },
) {
  const blob = Buffer.from(JSON.stringify({ password: e.password, totp: e.totp }), "utf8");
  if (blob.length > 5 * 512) throw new Error("credential blob too large");
  const ok = CredWriteW(
    {
      Flags: 0,
      Type: CRED_TYPE_GENERIC,
      TargetName: target,
      Comment: e.note ?? null,
      LastWritten: { lo: 0, hi: 0 },
      CredentialBlobSize: blob.length,
      CredentialBlob: blob,
      Persist: CRED_PERSIST_LOCAL_MACHINE,
      AttributeCount: 0,
      Attributes: null,
      TargetAlias: null,
      UserName: e.username,
    },
    0,
  );
  blob.fill(0);
  if (!ok) throw new Error(`CredWriteW failed (${GetLastError()})`);
}

function decodeCred(p: any): Entry {
  const c = koffi.decode(p, CREDENTIALW);
  const raw = Buffer.from(koffi.view(c.CredentialBlob, c.CredentialBlobSize)); // copy before CredFree
  const j = JSON.parse(raw.toString("utf8"));
  raw.fill(0);
  return {
    origin: String(c.TargetName).slice(PREFIX.length),
    username: c.UserName ?? "",
    password: new Secret(j.password),
    totp: j.totp ? new Secret(j.totp) : undefined,
    note: c.Comment ?? undefined,
  };
}

export function get(originOrUrl: string): Entry | null {
  return readCredential(PREFIX + originOf(originOrUrl));
}
function readCredential(target: string) {
  const out = [null];
  if (!CredReadW(target, CRED_TYPE_GENERIC, 0, out)) return null;
  try {
    return decodeCred(out[0]);
  } finally {
    CredFree(out[0]);
  }
}

export function remove(originOrUrl: string): boolean {
  return CredDeleteW(PREFIX + originOf(originOrUrl), CRED_TYPE_GENERIC, 0);
}

export function apiKey(provider: Api) {
  return readCredential("alongra:models:" + provider)?.password;
}
export function changeApiKey(provider: Api, key: string | null) {
  const apiTarget = "alongra:models:" + provider;
  if (key === null) {
    if (!CredDeleteW(apiTarget, CRED_TYPE_GENERIC, 0) && apiKey(provider))
      throw Error("Could not remove key");
  } else writeCredential(apiTarget, { username: provider, password: key });
}
