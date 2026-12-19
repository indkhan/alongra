(() => {
  let view,
    watchPending = false;
  const call = (op, fields = {}) => send("follow", { op, ...fields });
  const button = (label, action, cls = "") => {
    const b = element("button", label);
    b.type = "button";
    b.className = cls;
    b.onclick = action;
    return b;
  };
  const labels = {
    mine: "You promised",
    theirs: "Waiting on someone",
    date: "Agreed date",
    offer: "I can help",
    result: "Update",
    watch: "Reminder",
  };
  const moment = (ts) =>
    new Date(ts).toLocaleString(undefined, {
      month: "short",
      year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const open = () => {
    for (const node of document.querySelectorAll(".sheet")) node.hidden = node.id !== "attention";
    disclose("info", "guide", false);
    get("attention").scrollIntoView({ block: "start" });
  };
  get("follow").onclick = open;
  get("glance").onclick = () => {
    open();
    document.getElementById("cue-" + view.cue)?.scrollIntoView({ block: "nearest" });
  };
  get("enableFollow").onclick = () => call("toggle", { on: !view.enabled });
  get("recentHistory").onclick = () => call("history");
  get("newWatch").onclick = () => {
    get("watchForm").hidden = false;
    get("watchTitle").focus();
  };
  get("cancelWatch").onclick = () => {
    get("watchForm").hidden = true;
  };
  get("siteWatch").onchange = () => {
    const on = get("siteWatch").checked;
    get("siteFields").hidden = !on;
    get("watchUrl").required = get("watchText").required = on;
    get("watchUrl").disabled = get("watchText").disabled = !on;
    get("watchForm").querySelector("button[type=submit]").textContent = on
      ? "Start site watch"
      : "Save reminder";
  };
  get("siteWatch").onchange();
  get("watchForm").onsubmit = (e) => {
    e.preventDefault();
    const site = get("siteWatch").checked;
    watchPending = true;
    call("watch", {
      title: get("watchTitle").value,
      due: new Date(get("watchDate").value).getTime(),
      url: site ? get("watchUrl").value : "",
      expected: site ? get("watchText").value : "",
    });
  };
  function render(c) {
    const article = element("article", "");
    article.id = "cue-" + c.id;
    article.className = "followCard " + c.type;
    const keyed = { id: c.id, updated: c.updated };
    const act = (op, more = {}) => call(op, { ...keyed, ...more });
    const head = element("div", "");
    head.className = "line";
    const label = element("span", c.url && c.type === "watch" ? "Site watch" : labels[c.type]);
    label.className = "label";
    const overdue = c.due && c.due <= Date.now() && !c.url;
    const time = element("small", c.due ? (overdue ? "Overdue · " : "") + moment(c.due) : moment(c.updated));
    if (overdue) time.className = "late";
    head.append(label, time);
    article.append(head, element("h3", c.title));
    if (c.sourceName || c.quote || c.url) {
      const details = element("details", "");
      details.append(element("summary", c.sourceName || c.url || "Evidence"));
      if (c.quote || c.expected) details.append(element("pre", c.quote || c.expected));
      if (c.checked) details.append(element("small", "Checked " + moment(c.checked)));
      article.append(details);
    }
    if (c.problem) article.append(element("p", c.problem));
    const actions = element("div", "");
    actions.className = "line";
    if (c.type === "offer") {
      const edit = element("textarea", "");
      edit.value = c.title;
      edit.hidden = true;
      if (c.draft) {
        article.append(element("pre", c.draft));
        actions.append(
          button(
            "Keep draft",
            () => {
              act("keep");
              get("work").click();
            },
            "primary",
          ),
        );
      }
      article.append(edit);
      actions.append(
        button(
          "Plan this",
          () => {
            get("goal").value = edit.value;
            get("work").click();
            act("prepare", { request: edit.value });
          },
          c.draft ? "" : "primary",
        ),
        button("Edit", () => {
          edit.hidden = false;
          edit.focus();
        }),
        button("Not now", () => act("dismissed")),
      );
      const prefs = element("details", "");
      prefs.append(element("summary", "More · " + c.kind));
      const select = element("select", "");
      select.setAttribute("aria-label", "Where to offer this kind");
      for (const [key, name] of [
        ["source_only", "At the source"],
        ["tap_ok", "Also elsewhere when confident"],
        ["silent", "Only in Follow-ups"],
      ])
        select.append(new Option(name, key));
      select.value = c.mode;
      select.onchange = () => act("mode", { mode: select.value });
      prefs.append(
        select,
        button("Did it myself", () => act("did_it_myself")),
        button("Never for this", () => act("never")),
      );
      article.append(actions, prefs);
    } else {
      if (c.job)
        actions.append(
          button("Review task", () => {
            get("work").click();
            document
              .querySelector('#tasks details[data-id="' + c.job + '"]')
              ?.scrollIntoView({ block: "center" });
            act("close");
          }),
        );
      actions.append(
        button(c.type === "watch" ? "Stop" : c.type === "result" ? "Dismiss" : "Mark done", () =>
          act("close"),
        ),
      );
      article.append(actions);
    }
    return article;
  }
  function paint() {
    const cue = view.cards.find((c) => c.id === view.cue);
    const glance = get("glance");
    glance.hidden = !cue;
    glance.textContent = cue ? cue.title : "";
    document.body.classList.toggle("hasCue", !!cue);
    get("follow").textContent = "Follow-ups" + (view.cards.length ? " · " + view.cards.length : "");
    const list = get("followList");
    const old = new Map([...list.children].map((c) => [c.id, c]));
    const nodes = view.cards.map((c) => {
      const before = old.get("cue-" + c.id);
      const key = JSON.stringify({ ...c, shown: undefined, placement: undefined, left: undefined });
      if (before?.dataset.key === key) return before;
      const next = render(c);
      next.dataset.key = key;
      return next;
    });
    if (!nodes.length)
      nodes.push(
        element(
          "p",
          view.enabled
            ? "Nothing needs your attention."
            : "Add a reminder or turn on suggestions from your sources.",
        ),
      );
    if (nodes.length !== list.children.length || nodes.some((n, i) => n !== list.children[i]))
      list.replaceChildren(...nodes);
    get("enableFollow").textContent = view.enabled ? "Pause suggestions" : "Enable suggestions";
    get("recentHistory").hidden = !view.enabled || view.paused;
    const readers = get("readers");
    readers.replaceChildren();
    if (view.enabled && !view.paused)
      for (const source of view.sources) {
        const row = element("div", "");
        row.className = "line";
        row.append(element("strong", source.name), element("small", source.status || ""));
        if (source.on && source.name === "WhatsApp") row.append(button("Load older", () => call("older")));
        row.append(
          button(source.on ? "Disconnect" : "Connect", () =>
            call("connect", { name: source.name, on: !source.on }),
          ),
        );
        readers.append(row);
      }
    get("followStats").textContent = view.paused
      ? "Background reads paused. Start watching to resume."
      : view.needsModels
        ? "Suggestions paused. Choose Quick and Deep models in Settings."
        : view.stats
            .map(
              (s) =>
                s.count +
                " " +
                s.stage +
                (s.stage === "offer" && s.ms ? " · " + (s.ms / 1000).toFixed(1) + "s average" : ""),
            )
            .join("   ·   ");
    layout();
  }
  window.alongra.listen((m) => {
    if (m.notice) watchPending = false;
    if (!m.followups) return;
    if (
      watchPending &&
      m.followups.cards.some((c) => c.type === "watch" && !view?.cards.some((v) => v.id === c.id))
    ) {
      watchPending = false;
      get("watchForm").reset();
      get("siteWatch").onchange();
      get("watchForm").hidden = true;
    }
    view = m.followups;
    paint();
  });
  setInterval(() => {
    if (!view?.cue || compact || document.hidden) return;
    const box = get("glance").getBoundingClientRect();
    if (box.height && box.top >= 0 && box.bottom <= innerHeight) call("visible", { id: view.cue });
  }, 1000);
})();
