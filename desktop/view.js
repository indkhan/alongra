const get = (id) => document.getElementById(id);
const send = (action, fields = {}) => window.alongra.send({ action, ...fields });
let running = false,
  ready = false;
get("toggle").onclick = () => send(running ? "pause" : "start");
for (const id of ["quit", "unpin", "size"]) get(id).onclick = () => send(id);
get("query").oninput = () => send("search", { query: get("query").value });
const describe = (focus) => [focus.app, focus.url].filter(Boolean).join(" · ");
const mode = { uia: "Window text", ocr: "Local OCR", metadata: "Title only" };
window.alongra.listen(({ state, results, notice, small, shortcut }) => {
  if (small !== undefined) document.body.classList.toggle("compact", small);
  if (notice) get("notice").textContent = notice;
  if (shortcut !== undefined) {
    get("shortcut").textContent = shortcut
      ? "Press " + shortcut + " to pin the active window."
      : "Alt+Space and Ctrl+Shift+Space are both in use. Pause and resume to retry.";
  }
  if (state) {
    const { now, pinned, status } = state;
    if (running !== state.running) get("notice").textContent = "";
    running = state.running;
    get("status").textContent = status;
    get("toggle").disabled = false;
    get("toggle").textContent = running ? "Pause" : "Start watching";
    get("now").textContent =
      now?.focus.title || (running ? "Waiting for an eligible window" : "Watching is off");
    get("detail").textContent = now
      ? [describe(now.focus), mode[now.via], now.dwellS + "s", now.localOnly ? "Local only" : ""]
          .filter(Boolean)
          .join(" · ")
      : "";
    get("guide").hidden = running;
    get("shortcut").hidden = !running;
    get("pin").hidden = !pinned;
    get("source").textContent = pinned?.focus.title ?? "";
    get("origin").textContent = pinned ? describe(pinned.focus) + " · " + mode[pinned.via] : "";
    get("preview").textContent = pinned?.selection || pinned?.text || "";
    if (!ready && !running) {
      ready = true;
      send("ready");
    }
  }
  if (results) {
    const root = get("results");
    root.replaceChildren();
    if (!results.length && get("query").value.trim()) root.textContent = "No matches";
    for (const hit of results) {
      const row = document.createElement("article");
      const title = document.createElement("p"),
        meta = document.createElement("small");
      title.textContent = hit.title;
      meta.textContent = describe(hit) + " · " + new Date(hit.ts).toLocaleString();
      const excerpt = document.createElement("p");
      excerpt.textContent = hit.excerpt;
      const forget = document.createElement("button");
      forget.textContent = "Forget item";
      forget.onclick = () => {
        if (confirm("Remove this item and all its revisions from local history and block reimport?"))
          send("forget", { id: hit.id });
      };
      row.append(meta, title, excerpt, forget);
      root.append(row);
    }
  }
});
