const get = (id) => document.getElementById(id);
const send = (action, fields = {}) => window.alongra.send({ action, ...fields });
const describe = (f) => [f.app.replace(/\.exe$/i, ""), f.url].filter(Boolean).join(" · ");
const mode = { uia: "Window text", ocr: "Local OCR", metadata: "Title only" };
let running = false,
  ready = false,
  wide = false,
  rows = [],
  pinId,
  compact = false;
const collapse = () => send("size");
get("size").onclick = get("escape").onclick = collapse;
get("expand").onclick = () => (compact ? collapse() : get("query").focus());
get("calls").onclick = () => send("calls", { enable: get("calls").dataset.on !== "yes" });
get("toggle").onclick = () => send(running ? "pause" : "start");
for (const id of ["quit", "unpin"]) get(id).onclick = () => send(id);
function disclose(control, target, open) {
  get(control).setAttribute("aria-expanded", String(open));
  get(target).hidden = !open;
}
get("info").onclick = () => disclose("info", "guide", get("guide").hidden);
get("inspect").onclick = () => disclose("inspect", "previewBox", get("previewBox").hidden);
function search() {
  wide = false;
  get("answer").hidden = true;
  get("results").hidden = false;
  if (!get("query").value.trim()) send("reset");
  else if (!get("cancel").hidden) send("cancel");
  get("widen").disabled = !get("query").value.trim();
  send("search", { query: get("query").value });
}
get("query").oninput = search;
get("search").onsubmit = (e) => {
  e.preventDefault();
  get("answer").hidden = true;
  get("results").hidden = true;
  const picker = get("activeModel");
  send("ask", { query: get("query").value, model: picker.value || undefined });
  picker.value = "";
};
get("all").onclick = () => {
  wide = true;
  render();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const close = document.querySelector(".sheet:not([hidden]) .dismiss");
    if (close) {
      close.click();
      return;
    }
    if (get("query").value) {
      e.preventDefault();
      get("query").value = "";
      search();
    } else if (!compact) collapse();
  }
});
function element(type, text) {
  const node = document.createElement(type);
  node.textContent = text;
  return node;
}
function render() {
  const root = get("results");
  get("all").hidden = wide || rows.length < 2;
  root.replaceChildren();
  if (!rows.length && get("query").value.trim()) root.append(element("p", "No matches in local history"));
  const seen = new Set();
  for (const hit of rows) {
    if (!wide && seen.has(hit.item)) continue;
    seen.add(hit.item);
    const article = element("article", ""),
      details = element("details", ""),
      summary = element("summary", "");
    const app = element("small", hit.app.replace(/\.exe$/i, ""));
    app.className = "label";
    const view = element("b", "View");
    details.ontoggle = () => {
      view.textContent = details.open ? "Close" : "View";
    };
    const date = new Date(hit.ts);
    summary.append(
      app,
      element("span", hit.title || hit.origin || hit.app),
      element(
        "small",
        wide
          ? date.toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          : date.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      ),
      view,
    );
    const forget = element("button", "Forget item");
    forget.onclick = () => {
      if (confirm("Remove this item and all its revisions from local history and block reimport?"))
        send("forget", { id: hit.id });
    };
    details.append(
      summary,
      element("p", hit.excerpt || hit.origin || hit.title),
      element("small", date.toLocaleString()),
      forget,
    );
    article.append(details);
    root.append(article);
    if (!wide && seen.size === 3) break;
  }
}
function layout() {
  if (compact) return;
  const content = get("content");
  const overflow = content.scrollHeight - content.clientHeight;
  send("height", { height: document.querySelector("main").scrollHeight + overflow + 28 });
}
new ResizeObserver(layout).observe(get("content"));
window.alongra.listen(({ state, results, notice, small, shortcut }) => {
  if (small !== undefined) {
    compact = small;
    document.body.classList.toggle("compact", small);
    if (!small) {
      layout();
      get("query").focus({ preventScroll: true });
    }
  }
  if (notice) {
    get("notice").hidden = notice === "Source pinned";
    get("notice").textContent = notice;
    get("content").scrollTop = 0;
  }
  if (state) {
    const { now, pinned, status } = state;
    if (running !== state.running || !ready) {
      get("notice").hidden = true;
      disclose("info", "guide", !state.running);
    }
    running = state.running;
    get("calls").disabled = !running;
    get("calls").dataset.on = state.calls ? "yes" : "no";
    get("calls").textContent = state.calls ? "Stop call backup" : "Enable call backup while watching";
    get("status").style.color = state.recording ? "#e45243" : "";
    document.body.classList.toggle("watching", running);
    document.body.classList.toggle("pinned", !!pinned);
    get("status").textContent = status;
    get("toggle").disabled = false;
    const label = running ? "Pause" : "Start watching";
    get("toggleText").textContent = label;
    get("toggle").title = label;
    get("toggle").setAttribute("aria-label", label);
    get("toggleIcon").setAttribute("d", running ? "M5 4h3v12H5zM12 4h3v12h-3z" : "M6 4l10 6-10 6z");
    get("shortcut").textContent = running
      ? shortcut
        ? shortcut + " to pin"
        : "Shortcut unavailable"
      : "Watching is off";
    get("expand").title = running && shortcut ? shortcut + " to pin" : "Open Alongra";
    get("nowLine").hidden = !now || !!pinned;
    get("now").textContent = now?.focus.title || now?.focus.app || "";
    get("detail").textContent = now
      ? [mode[now.via], now.dwellS + "s", now.localOnly ? "Local only" : ""].filter(Boolean).join(" · ")
      : "";
    get("pin").hidden = !pinned;
    if (pinId !== pinned?.id) {
      pinId = pinned?.id;
      disclose("inspect", "previewBox", !!pinned?.selection);
    }
    get("source").textContent = pinned?.focus.title || pinned?.focus.app || "";
    get("pinPolicy").textContent = pinned?.localOnly ? "· local only" : "";
    get("kind").textContent = pinned?.selection ? "Selection pinned" : "Source pinned";
    get("origin").textContent = pinned ? describe(pinned.focus) + " · " + mode[pinned.via] : "";
    const preview =
      pinned?.selection || pinned?.text || (pinned ? "Only the window details are available." : "");
    if (get("preview").textContent !== preview) get("preview").textContent = preview;
    if (!ready) {
      ready = true;
      layout();
      send("ready");
      get("query").focus();
    }
  }
  if (results && JSON.stringify(rows) !== JSON.stringify(results)) {
    rows = results;
    render();
  } else if (results && !results.length) render();
});
