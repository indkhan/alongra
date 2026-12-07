"""Decode a Gmail web view token (#inbox/FMfcg...) to the Gmail API hex id.

Scheme (reverse-engineered by Arsenal Recon 2019, reused by Unfurl, Orca, gogcli):
the token is a base64 string re-written as a base-40 number in a consonant-only
alphabet. Convert base-40 -> base-64 digits, base64-decode, read "thread-f:<dec>"
or "msg-f:<dec>", and print <dec> as hex. "thread-a:" tokens (self-sent mail) and
compose tokens carry no API id.

Run: python gmail_token.py            -> self-test on Arsenal's 10 published pairs
     python gmail_token.py <token>    -> decode one token
"""
import base64, sys, time

REDUCED = "BCDFGHJKLMNPQRSTVWXZbcdfghjklmnpqrstvwxz"
FULL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

def _transform(token: str, cin: str, cout: str) -> str:
    # Plain big-endian base conversion: base-40 digits -> one integer -> base-64 digits.
    n = 0
    for ch in token:
        n = n * len(cin) + cin.index(ch)
    out = []
    while n:
        n, r = divmod(n, len(cout))
        out.append(cout[r])
    return "".join(reversed(out))

def decode(token: str) -> dict:
    b64 = _transform(token, REDUCED, FULL)
    raw = base64.b64decode(b64 + "=" * (-len(b64) % 4)).decode("ascii", "replace")
    out = {"token": token, "decoded": raw, "kind": None, "api_id_hex": None}
    for part in raw.split("+"):
        kind, _, val = part.partition(":")
        if kind in ("thread-f", "f", "msg-f") and val.isdigit():
            out["kind"] = "message" if kind.startswith("msg") else "thread"
            out["api_id_hex"] = format(int(val), "x")
            break
        if kind in ("thread-a", "msg-a"):
            out["kind"] = "self-sent (no API id)"
    return out

# Arsenal Recon's published pairs: legacy hex id -> view token
PAIRS = [
    ("16426a350b26c62c", "FMfcgxvwzcMvCVqtTprDSvtNVBhnMBzq"),
    ("16426a314de05db3", "FMfcgxvwzcMvCVqtRdXPzwXBsWzvKhJC"),
    ("163be85d78c6008b", "FMfcgxvwzRXLNMWwJgdjMFzrQGrPLLSF"),
    ("163bb9faac3baab8", "FMfcgxvwzRWCxJJrmmrjnGxqpXXDqrpn"),
    ("163bb010791228bf", "FMfcgxvwzRWCnmszhDdjSTmnTZMLHQrP"),
    ("163b569b52f1edb4", "FMfcgxvwzJHWbzrDlQjhhrMnmRdjFjnD"),
    ("1632035405b7682f", "FMfcgxmZVXvrgkcmfQNccpTZsGhxCSGZ"),
    ("1631f9c3a74cd345", "FMfcgxmZVXvrWPNgNTwdRlPCnJbFddNt"),
    ("1631b6d1d5505143", "FMfcgxmZVXtjnTSSxQfqCDnVNdcgKSnF"),
    ("12f356c653c78c4c", "FMfcgxRvprtNNfKFPzvXTwHcmpvzKwZB"),
]

if __name__ == "__main__":
    if len(sys.argv) > 1:
        print(decode(sys.argv[1]))
        sys.exit()
    ok = 0
    t0 = time.perf_counter()
    for hexid, tok in PAIRS:
        d = decode(tok)
        hit = d["api_id_hex"] == hexid
        ok += hit
        print(f"{'OK ' if hit else 'BAD'} {tok} -> {d['decoded']!r} -> {d['api_id_hex']} (expected {hexid})")
    dt = (time.perf_counter() - t0) / len(PAIRS) * 1e6
    print(f"\n{ok}/{len(PAIRS)} decode exactly; {dt:.0f} us per token")
