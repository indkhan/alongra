(() => {
  let editing,
    server,
    tools = [],
    busy = false;
  let memory = [];
  function renderNotes() {
    const term = get("findNotes").value.toLowerCase().trim();
    const matches = memory.filter((d) => [d.page, d.title, d.excerpt].join(" ").toLowerCase().includes(term));
    get("entries").replaceChildren(...matches.map((d) => card(d, true)));
  }
  get("findNotes").oninput = renderNotes;
  function feedback(text) {
    get("progress").hidden = !text && !busy;
    get("feedback").textContent = text;
  }
  function button(label, click) {
    const b = element("button", label);
    b.onclick = click;
    return b;
  }
  function card(d, owner = false) {
    const article = element("article", ""),
      detail = element("details", ""),
      head = element("summary", "");
    const label = element("small", owner ? d.page : d.app);
    label.className = "label";
    const view = element("b", "View");
    detail.ontoggle = () => {
      view.textContent = detail.open ? "Close" : "View";
    };
    head.append(
      label,
      element("span", d.title || d.app),
      element("small", new Date(d.when?.start ?? d.ts).toLocaleDateString()),
      view,
    );
    detail.append(head, element("p", d.excerpt), element("small", new Date(d.ts).toLocaleString()));
    if (d.learned) {
      detail.append(element("p", "Based on these local sources"), ...d.learned.map((s) => card(s)));
    } else if (owner) {
      const edit = button("Edit", () => {
        editing = d.id;
        get("scope").value = d.scope;
        get("page").value = d.page;
        get("page").onchange();
        if (d.when)
          for (const [field, t] of [
            ["starts", d.when.start],
            ["ends", d.when.end],
          ])
            get(field).value = new Date(t - new Date(t).getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
        get("note").value = d.excerpt;
        get("save").textContent = "Save correction";
        get("discard").hidden = false;
        get("note").focus();
      });
      edit.className = "edit";
      detail.append(edit);
    }
    detail.append(
      button("Forget", () => {
        if (confirm("Forget this item and all its revisions, including its notebook history?")) {
          if (d.id === editing) discard();
          send("forget", { id: d.id });
        }
      }),
    );
    article.append(detail);
    return article;
  }
  function discard() {
    editing = undefined;
    get("starts").value = get("ends").value = "";
    get("note").value = get("scope").value = "";
    get("save").textContent = "Remember";
    get("discard").hidden = true;
  }
  function sheet(id) {
    for (const node of document.querySelectorAll(".sheet")) node.hidden = node.id !== id;
    if (id) {
      disclose("info", "guide", false);
      if (id !== "models") send("overview");
      get(id).scrollIntoView({ block: "nearest" });
    } else get("query").focus();
  }
  for (const b of document.querySelectorAll(".dismiss")) b.onclick = () => sheet();
  get("dream").onclick = () => send("dream");
  get("notes").onclick = () => sheet("notebook");
  get("settings").onclick = () => {
    sheet("models");
    send("models", { op: "read" });
  };
  get("accounts").onclick = () => sheet("connections");
  get("discard").onclick = discard;
  get("page").onchange = () => {
    get("times").hidden = get("page").value !== "dates";
    get("scope").placeholder = get("page").value === "lessons" ? "Exact project or topic" : "Scope or topic";
  };
  get("save").onclick = () => {
    const scope = get("scope").value.trim(),
      text = get("note").value.trim();
    if (!scope || !text) return feedback("Enter a topic and a note.");
    const when =
      get("page").value === "dates"
        ? { start: Date.parse(get("starts").value), end: Date.parse(get("ends").value) }
        : undefined;
    if (when && !(when.end > when.start)) return feedback("Choose a start and a later end.");
    send("remember", { note: { when, page: get("page").value, scope, text, replaces: editing } });
  };
  get("cancel").onclick = () => send("cancel");
  get("service").onchange = get("filter").oninput = () => {
    get("more").hidden = true;
    get("filter").disabled = get("service").value === "Notifications";
  };
  for (const id of ["sync", "more"])
    get(id).onclick = () =>
      send("sync", { source: get("service").value, query: get("filter").value, more: id === "more" });
  function json(id, fallback, fn) {
    try {
      fn(JSON.parse(get(id).value || fallback));
    } catch {
      feedback("Enter valid JSON.");
    }
  }
  get("add").onclick = () => {
    const endpoint = get("endpoint").value.trim(),
      name = get("alias").value.trim();
    if (!name || !endpoint) return feedback("Enter a server name and address.");
    json("args", "[]", (args) =>
      send("server", {
        name,
        config: /^https?:/i.test(endpoint)
          ? { kind: "http", url: endpoint }
          : { kind: "stdio", command: endpoint, args },
      }),
    );
  };
  get("tool").onchange = () => {
    const t = tools[get("tool").selectedIndex];
    get("params").value = "";
    get("schema").textContent = t ? [t.description, JSON.stringify(t.inputSchema, null, 2)].join("\n") : "";
  };
  get("runRead").onclick = () =>
    json("params", "{}", (args) => send("read", { name: server, tool: get("tool").value, args }));
  window.alongra.listen((m) => {
    if ("busy" in m) {
      busy = m.busy;
      if (!busy && get("answer").hidden) get("results").hidden = false;
      get("cancel").hidden = !busy;
      for (const id of ["dream", "sync", "more", "runRead", "add", "service", "filter"])
        get(id).disabled = busy;
      get("filter").disabled = busy || get("service").value === "Notifications";
    }
    if ("statusLine" in m) feedback(m.statusLine);
    if ("answer" in m) {
      const a = m.answer,
        root = get("answer");
      root.replaceChildren();
      root.hidden = !a;
      get("results").hidden = !!a;
      if (a) {
        root.append(
          element("p", a.text),
          element("small", a.model + " · " + (a.semantic ? "Hybrid search" : "Keyword search")),
        );
        if (a.canKeep) root.append(button("Save to Journal", () => send("keep")));
        for (const d of a.sources) root.append(card(d));
        get("content").scrollTop = 0;
        get("query").select();
      }
    }
    if (m.saved) {
      discard();
      get("findNotes").value = "";
      renderNotes();
    }
    if (m.memory) {
      if (editing && !m.memory.some((d) => d.id === editing)) discard();
      memory = m.memory;
      get("findNotes").hidden = memory.length < 4 && !get("findNotes").value;
      renderNotes();
    }
    if ("more" in m) get("more").hidden = !m.more;
    if (m.servers) {
      get("servers").replaceChildren(
        ...m.servers.map((name) => {
          const line = element("div", "");
          line.className = "line";
          line.append(
            element("strong", name),
            button("Browse tools", () => {
              if (busy) return;
              server = name;
              get("tools").hidden = true;
              send("tools", { name });
            }),
            button("Disconnect", () => send("server", { name, config: null })),
          );
          return line;
        }),
      );
      if (!m.servers.includes(server)) get("tools").hidden = true;
    }
    if (m.tools) {
      tools = m.tools;
      get("tools").hidden = !tools.length;
      get("tool").replaceChildren(...tools.map((t) => element("option", t.name)));
      get("tool").onchange();
    }
  });
})();
