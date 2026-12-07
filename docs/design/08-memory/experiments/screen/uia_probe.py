"""Read-only UI Automation probe. For each visible top-level window it times:
  title (Win32), element-from-handle, address-bar URL, document URL (Chromium exposes the
  page URL as the Document's Value), a full cached subtree snapshot (one cross-process call),
  and the Document TextPattern. Runs each step twice (first touch, then warm).
Nothing is clicked, focused or typed. Sensitive windows (bank, password manager, private)
are skipped. Output is masked (lengths, counts, hosts only) unless --raw; the repo is public.
Usage: python uia_probe.py [--raw] [--out file.json]
"""
import comtypes, comtypes.client, ctypes, hashlib, json, sys, time
from urllib.parse import urlsplit
comtypes.client.GetModule("UIAutomationCore.dll")
from comtypes.gen import UIAutomationClient as U
from windows_list import windows

uia = comtypes.client.CreateObject(U.CUIAutomation8, interface=U.IUIAutomation)

P = dict(name=30005, ctype=30003, value=30045, offscreen=30022, rect=30001, cls=30012, aid=30011)
CT_EDIT, CT_DOC, CT_TEXT = 50004, 50030, 50020

def ms(t0):
    return round((time.perf_counter() - t0) * 1000, 2)

def mask(s):
    return f"<{len(s)}c>" if s else ""

def host(url):
    if not url:
        return None
    u = url if "://" in url else "https://" + url
    sp = urlsplit(u)
    frag = sp.fragment
    # keep host + shape of path/fragment only (e.g. '#inbox/<32c>')
    keep = {"mail", "u", "inbox", "c", "r", "watch", "calendar", "eventedit", "event", "search", "sent", "app",
            "week", "month", "day", "document", "d", "edit", "file", "drive", "chat", "pdf", ""}
    shape = lambda x: "/".join(p if p in keep else f"<{len(p)}c>" for p in x.split("/"))
    return f"{sp.scheme}://{sp.hostname}{shape(sp.path)}" + (f"#{shape(frag)}" if frag else "")

def cond_ct(ct):
    return uia.CreatePropertyCondition(P["ctype"], ct)

def first_value(root, ct):
    el = root.FindFirst(U.TreeScope_Descendants, cond_ct(ct))
    if not el:
        return None
    try:
        vp = el.GetCurrentPattern(10002).QueryInterface(U.IUIAutomationValuePattern)  # ValuePattern
        return vp.CurrentValue
    except Exception:
        return el.CurrentName

def snapshot(hwnd, view):
    cr = uia.CreateCacheRequest()
    for pid in P.values():
        cr.AddProperty(pid)
    cr.TreeScope = U.TreeScope_Subtree
    cr.TreeFilter = uia.ControlViewCondition if view == "control" else uia.RawViewCondition
    t0 = time.perf_counter()
    root = uia.ElementFromHandleBuildCache(hwnd, cr)
    fetch = ms(t0)
    nodes, chars, vis_chars, texts = 0, 0, 0, []
    t1 = time.perf_counter()
    stack = [root]
    while stack:
        e = stack.pop()
        nodes += 1
        name = e.GetCachedPropertyValue(P["name"]) or ""
        val = e.GetCachedPropertyValue(P["value"]) or ""
        off = e.GetCachedPropertyValue(P["offscreen"])
        s = name + (" " + val if isinstance(val, str) and val and val != name else "")
        chars += len(s)
        if not off:
            vis_chars += len(s)
            if s.strip():
                texts.append(s.strip())
        kids = e.GetCachedChildren()
        if kids:
            for i in range(kids.Length):
                stack.append(kids.GetElement(i))
    walk = ms(t1)
    return dict(fetch_ms=fetch, walk_ms=walk, nodes=nodes, chars=chars, visible_chars=vis_chars), texts

def textpattern(root):
    t0 = time.perf_counter()
    doc = root.FindFirst(U.TreeScope_Descendants, cond_ct(CT_DOC))
    if not doc:
        return dict(ms=ms(t0), chars=None), ""
    try:
        tp = doc.GetCurrentPattern(10014).QueryInterface(U.IUIAutomationTextPattern)
        txt = tp.DocumentRange.GetText(-1)
        return dict(ms=ms(t0), chars=len(txt)), txt
    except Exception as ex:
        return dict(ms=ms(t0), chars=None, err=type(ex).__name__), ""

def webview_children(hwnd):
    """WinUI/WPF hosts (e.g. WhatsApp for Windows) put WebView2 in a child HWND whose
    content is not reachable from the top-level UIA root. Query those children directly."""
    import win32gui
    kids = []
    win32gui.EnumChildWindows(hwnd, lambda h, _: kids.append(h) or True, None)
    return [h for h in kids if win32gui.GetClassName(h).startswith(("Chrome_WidgetWin_", "Chrome_RenderWidgetHostHWND"))]

def probe(w, raw):
    h = w["hwnd"]
    r = dict(proc=w["proc"], cls=w["cls"], monitor=w["monitor"], z=w["z"], foreground=w["foreground"],
             minimized=w["minimized"], runs=[])
    t0 = time.perf_counter(); import win32gui; title = win32gui.GetWindowText(h); r["title_us"] = round((time.perf_counter()-t0)*1e6, 1)
    r["title"] = title if raw else mask(title)
    full_texts = None
    for run in ("first", "warm"):
        x = {"run": run}
        t0 = time.perf_counter(); root = uia.ElementFromHandle(h); x["from_handle_ms"] = ms(t0)
        t0 = time.perf_counter(); addr = first_value(root, CT_EDIT); x["first_edit_ms"] = ms(t0)
        t0 = time.perf_counter(); doc_url = first_value(root, CT_DOC); x["doc_value_ms"] = ms(t0)
        x["first_edit_value"] = addr if raw else (host(addr) if addr and ("." in addr and " " not in addr) else mask(addr or ""))
        x["doc_value"] = doc_url if raw else (host(doc_url) if doc_url and "://" in doc_url else mask(doc_url or ""))
        snap, texts = snapshot(h, "control"); x["control_snapshot"] = snap
        rsnap, _ = snapshot(h, "raw"); x["raw_snapshot"] = rsnap
        tp, txt = textpattern(root); x["textpattern"] = tp
        r["runs"].append(x)
        full_texts = (texts, txt)
    if r["runs"][-1]["control_snapshot"]["visible_chars"] < 300:
        for ch in webview_children(h):
            t0 = time.perf_counter()
            try:
                croot = uia.ElementFromHandle(ch)
                durl = first_value(croot, CT_DOC)
                snap, texts = snapshot(ch, "control")
                r["webview_child"] = dict(snapshot=snap, doc_value=(durl if raw else host(durl) if durl and "://" in durl else None),
                                          total_ms=ms(t0))
                full_texts = (texts, "")
                break
            except Exception as ex:
                r["webview_child"] = dict(error=repr(ex)[:80])
    return r, full_texts

if __name__ == "__main__":
    raw = "--raw" in sys.argv
    out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else None
    ws = [w for w in windows() if not w["cloaked"]]
    import win32gui
    fg = win32gui.GetForegroundWindow()
    for i, w in enumerate(ws):
        w["z"] = i; w["foreground"] = w["hwnd"] == fg
    results, dumps = [], {}
    for w in ws:
        if w["sensitive"]:
            results.append(dict(proc=w["proc"], skipped="sensitive")); continue
        try:
            r, (texts, txt) = probe(w, raw)
        except Exception as ex:
            r, texts, txt = dict(proc=w["proc"], minimized=w["minimized"], top_level_error=repr(ex)[:80]), [], ""
            for ch in webview_children(w["hwnd"]):
                try:
                    t0 = time.perf_counter()
                    durl = first_value(uia.ElementFromHandle(ch), CT_DOC)
                    snap, texts = snapshot(ch, "control")
                    r["webview_child"] = dict(snapshot=snap, doc_value=(durl if raw else host(durl) if durl and "://" in durl else None), total_ms=ms(t0))
                    break
                except Exception as ex2:
                    r["webview_child"] = dict(error=repr(ex2)[:80])
        results.append(r)
        dumps[f"{w['proc']}_{w['hwnd']}"] = dict(visible_texts=texts, textpattern=txt)
        print(json.dumps(r), flush=True)
    if out:
        json.dump(results, open(out, "w"), indent=1)
    if "--dump" in sys.argv:
        p = sys.argv[sys.argv.index("--dump") + 1]
        json.dump(dumps, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
