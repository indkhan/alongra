(() => {
  const names = {
    codex: "ChatGPT · Codex",
    claude: "Claude Code",
    antigravity: "Antigravity",
    opencode: "OpenCode",
    openai: "OpenAI API",
    anthropic: "Anthropic API",
    console: "OpenCode API",
    ollama: "Ollama",
    whisper: "Whisper",
  };
  const hints = {
    codex: "Uses your ChatGPT sign-in through Codex. Refresh to see the account catalog.",
    claude: "Uses Claude Code. Choose a model alias or enter an exact model ID.",
    antigravity: "Uses Google's agy CLI. Sign in with Google, then refresh.",
    opencode: "Uses OpenCode 2 and its configured providers. Choose a provider/model pair.",
    anthropic: "Use an Anthropic API key, billed separately from Claude Code.",
    console: "Use an OpenCode Console key for Responses models. Free models have usage limits.",
    openai: "Billed separately from ChatGPT. Keys stay in Windows Credential Manager.",
    ollama: "Refresh to list installed models. Select an embedding model for Search.",
  };
  const interactive = Object.keys(hints);
  const nonInteractive = ["ollama", "openai", "anthropic", "console"];
  const roles = [
    ["orchestrator", "Orchestrator", "Default and routing", interactive, "Choose provider"],
    ["answers", "Ask", "Answers and checks", interactive, "Use default"],
    ["planning", "Tasks", "Plans and reports", interactive, "Use default"],
    ["crew", "Crew", "Runs and triggers", interactive, "On request only"],
    ["quick", "Quick", "High-volume triage", interactive, "Off"],
    ["deep", "Deep", "Review and learning", interactive, "Off"],
    ["search", "Search", "Embeddings", ["ollama"], "Keywords"],
    ["listening", "Listening", "Offline transcription", ["whisper"], "Use default"],
  ];
  const provider = get("provider"),
    status = get("modelStatus"),
    save = get("saveModels");
  const choices = {
    claude: ["sonnet", "opus", "haiku"],
    whisper: ["tiny", "base", "small", "medium", "large-v3", "large-v3-turbo"],
  };
  let saved,
    whisper,
    draft,
    initialized = false,
    testing = false;
  const selecting = new Set();
  const results = new Map(),
    pending = new Set();
  const request = (op, fields = {}) => send("models", { op, ...fields });
  function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle("error", error);
  }
  function split(value = "") {
    return value.includes("::") ? value.split("::") : ["ollama", value];
  }
  function encode(p, id) {
    return p === "ollama" || p === "whisper" ? id : p + "::" + id;
  }
  function effective(role) {
    if (role === "listening") return draft.listening || whisper;
    if (draft[role] !== undefined) return draft[role];
    if (["quick", "deep", "crew", "search"].includes(role)) return "";
    return draft.orchestrator || "";
  }
  const pickers = [
    [get("activeModel"), "answers", "This question only"],
    [get("taskModel"), "planning", "This task only"],
  ];
  for (const [picker] of pickers)
    picker.onchange = () => {
      if (picker.value !== "!") return;
      picker.value = "";
      get("settings").click();
    };
  function updateChoices(reset = false) {
    if (!saved) return;
    const label = (id) => id.replace("::", " · ");
    const ids = new Set(
      ["orchestrator", "answers", "planning", "quick", "deep", "crew"].map((r) => saved[r]),
    );
    for (const id of saved.implementers || []) ids.add(id);
    for (const [p, models] of Object.entries(choices)) {
      if (p === "whisper" || p === "ollama" || !results.has(p)) continue;
      for (const id of models) ids.add(encode(p, id));
    }
    for (const [picker, role, title] of pickers) {
      const current = reset ? "" : picker.value;
      const auto = role === "planning" && saved.implementers?.length;
      const fallback = auto ? "" : saved[role] || saved.orchestrator;
      picker.replaceChildren(
        new Option(
          auto ? "Automatic · approved models" : fallback ? label(fallback) + " (default)" : "Choose model",
          "",
        ),
      );
      const once = document.createElement("optgroup");
      once.label = title;
      for (const id of ids) if (id && id !== fallback) once.append(new Option(label(id), id));
      if (once.children.length) picker.append(once);
      picker.add(new Option("Model settings…", "!"));
      if (current && ids.has(current) && current !== fallback) picker.value = current;
    }
  }
  function showProvider() {
    const p = provider.value;
    get("apiControls").hidden = !nonInteractive.includes(p) || p === "ollama";
    get("apiKey").placeholder = names[p] + " key";
    get("connectModel").hidden = nonInteractive.includes(p);
    get("refreshModels").disabled = pending.has(p);
    get("providerHint").textContent = results.get(p) || hints[p];
  }
  function refresh(p) {
    if (pending.has(p) || p === "whisper") return;
    pending.add(p);
    results.set(p, "Checking " + names[p] + "…");
    showProvider();
    request("catalog", { provider: p });
  }
  function dirty() {
    save.disabled = false;
    message("Unsaved changes");
  }
  function render() {
    const root = get("modelRows");
    root.replaceChildren();
    for (const [role, title, detail, allowed, inherit] of roles) {
      if (role === "crew") {
        root.append(
          element("h3", "Background activity"),
          element(
            "p",
            "Quick and Deep can send screen and inbox records and use plan quota. Choose both for suggestions. Crew uses the orchestrator on request. Scheduling requires a Crew model or member override.",
          ),
        );
      }
      if (role === "search") root.append(element("h3", "On this device"));
      const row = element("div", "");
      row.className = "modelRow";
      const label = element("label", title),
        select = element("select", "");
      select.id = "route-" + role;
      label.htmlFor = select.id;
      label.append(element("small", detail));
      const inherited = draft[role] === undefined || (draft[role] === "" && !selecting.has(role));
      const [p, id] = role === "listening" ? ["whisper", effective(role)] : split(effective(role));
      if (inherit) select.add(new Option(inherit, ""));
      for (const key of allowed) select.add(new Option(names[key], key));
      select.value = inherited ? "" : p;
      select.disabled = select.options.length === 1;
      select.onchange = () => {
        if (!select.value) {
          selecting.delete(role);
          delete draft[role];
        } else {
          selecting.add(role);
          const key = select.value;
          draft[role] = encode(key, choices[key]?.length === 1 ? choices[key][0] : "");
          if (key !== "whisper") {
            get("apiKey").value = "";
            provider.value = key;
            showProvider();
            if (!results.has(key)) refresh(key);
          }
        }
        dirty();
        render();
      };
      const field = element("select", "");
      field.id = "model-" + role;
      field.setAttribute("aria-label", title + " model");
      const ids = [...new Set([...(id ? [id] : []), ...(choices[p] || [])])];
      if (!id)
        field.add(
          new Option(
            inherited && ["crew", "quick", "deep", "search"].includes(role) ? "—" : "Choose a model",
            "",
          ),
        );
      for (const option of ids) field.add(new Option(option, option));
      field.add(new Option("Enter model ID…", "!"));
      field.value = id;
      field.title = names[p] + " · " + id;
      field.disabled = inherited;
      field.onfocus = () => {
        if (!inherited && !results.has(p) && p !== "whisper" && !choices[p]) refresh(p);
      };
      field.onchange = () => {
        dirty();
        if (field.value === "!") {
          const input = element("input", "");
          input.id = field.id;
          input.placeholder = p === "opencode" ? "provider/model" : "Model ID";
          input.setAttribute("aria-label", title + " model ID");
          input.oninput = () => {
            draft[role] = encode(p, input.value.trim());
            test.disabled = testing || !input.value.trim();
            dirty();
          };
          draft[role] = encode(p, "");
          field.replaceWith(input);
          input.focus();
        } else {
          draft[role] = encode(p, field.value);
          render();
        }
      };
      const test = element("button", "Test");
      test.disabled = testing || !effective(role);
      test.onclick = () => {
        const value = effective(role);
        if (!value || value.endsWith("::")) return message("Choose a model first.", true);
        testing = true;
        for (const b of root.querySelectorAll("button")) b.disabled = true;
        message("Testing " + value + "…");
        request("test", { value, embedding: role === "search" });
      };
      row.append(label, select, field);
      if (role !== "listening") row.append(test);
      root.append(row);
    }
    const options = new Set([
      ...Object.values(saved).flat(),
      ...interactive.flatMap((p) => (choices[p] || []).map((id) => encode(p, id))),
    ]);
    options.delete(saved.listening);
    options.delete(saved.search);
    options.delete("");
    const pool = new Set(draft.implementers || []);
    root.append(
      element("h3", "Automatic task delegation"),
      element(
        "p",
        "Add approved planners below. The orchestrator can send your task to one of them. Leave the list empty to use Tasks. A one-time choice always wins.",
      ),
    );
    const poolRow = element("div", "");
    poolRow.className = "line";
    const candidate = element("select", "");
    candidate.id = "implementer";
    candidate.setAttribute("aria-label", "Approved planner");
    for (const id of options) if (!pool.has(id)) candidate.add(new Option(id.replace("::", " · "), id));
    const add = element("button", "Add planner");
    add.id = "addPlanner";
    add.disabled = !candidate.options.length;
    const setPool = () => {
      if (pool.size) draft.implementers = [...pool];
      else delete draft.implementers;
      dirty();
      render();
    };
    add.onclick = () => {
      if (candidate.value) {
        pool.add(candidate.value);
        setPool();
      }
    };
    poolRow.append(candidate, add);
    root.append(poolRow);
    for (const id of pool) {
      const row = element("div", "");
      row.className = "line";
      const remove = element("button", "Remove");
      remove.onclick = () => {
        pool.delete(id);
        setPool();
      };
      row.append(element("span", id.replace("::", " · ")), remove);
      root.append(row);
    }
    get("crewChoices").replaceChildren(...Array.from(options, (id) => new Option(id, id)));
  }
  for (const key of interactive) provider.add(new Option(names[key], key));
  provider.onchange = () => {
    get("apiKey").value = "";
    showProvider();
  };
  get("refreshModels").onclick = () => refresh(provider.value);
  get("connectModel").onclick = () => request("connect", { provider: provider.value });
  get("storeKey").onclick = () => {
    request("key", { provider: provider.value, key: get("apiKey").value });
    get("apiKey").value = "";
  };
  get("removeKey").onclick = () => {
    if (confirm("Remove this provider’s API key from Alongra?"))
      request("key", { provider: provider.value, key: null });
  };
  save.onclick = () => {
    if (
      !draft.orchestrator ||
      Object.values(draft)
        .flat()
        .some((v) => v.endsWith("::")) ||
      [...selecting].some((r) => !draft[r])
    )
      return message("Choose a model for each enabled provider.", true);
    save.disabled = true;
    request("save", { models: draft });
  };
  window.alongra.listen(({ state, modelSettings: m }) => {
    if (state && !initialized) {
      initialized = true;
      request("read");
    }
    if (!m) return;
    if (m.op === "catalog") {
      const p = m.provider;
      pending.delete(p);
      if (m.ids) choices[p] = m.ids;
      results.set(p, m.error || names[p] + " · " + m.ids.length + " choices. Test a model to verify access.");
      showProvider();
      updateChoices();
      if (draft && !get("modelRows").contains(document.activeElement?.closest("input"))) render();
      return;
    }
    if (m.op === "test") {
      testing = false;
      render();
    }
    if (m.error) {
      if (m.op === "save") save.disabled = false;
      return message(m.error, true);
    }
    if (m.models) {
      selecting.clear();
      saved = m.models;
      draft = { ...saved };
      whisper = m.whisper;
      updateChoices(m.op === "save");
      save.disabled = true;
      get("apiKey").value = "";
      provider.value = saved.orchestrator ? split(saved.orchestrator)[0] : "codex";
      showProvider();
      render();
      message(m.op === "save" ? "Saved for new requests." : "");
    } else if (m.message) message(m.message);
  });
})();
