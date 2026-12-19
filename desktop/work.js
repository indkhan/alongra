(() => {
  const call = (op, fields = {}) => send("work", { op, ...fields });
  let jobs = [],
    current,
    borrowing,
    repo,
    project,
    prior;
  const names = {
    file: "Create",
    report: "Write report",
    mcp: "Read from",
    site: "Check",
    takeover: "Open",
    login: "Fill saved login",
    click: "Press",
    fill: "Fill",
    terminal: "Run in agent PowerShell",
    "host-terminal": "Run on your laptop",
    computer: "Open on agent desktop",
    "host-screen": "Borrow your screen",
    t3: "Delegate to T3",
  };
  const btn = (name, action, cls = "") => {
    const b = element("button", name);
    b.className = cls;
    b.onclick = action;
    return b;
  };
  function show() {
    for (const sheet of document.querySelectorAll(".sheet")) sheet.hidden = sheet.id !== "board";
    disclose("info", "guide", false);
    get("goal").focus();
    get("board").scrollIntoView({ block: "start" });
    call("list");
  }
  get("work").onclick = () => {
    if (!get("goal").value) get("goal").value = get("query").value;
    show();
  };
  get("addProject").onclick = () => call("projects", { path: get("projectPath").value.trim() });
  get("recentMedia").onclick = () => call("recentMedia");
  get("prepare").onclick = () => {
    if (!get("goal").value.trim()) return;
    call("plan", {
      model: get("taskModel").value || undefined,
      attachment: get("original").value || undefined,
      request: get("goal").value,
      lessonScope: get("lessonScope").value.trim(),
      pin: get("attachPin").checked,
      host: get("hostGrant").checked,
      prior,
    });
    get("taskModel").value = "";
    get("original").value = "";
    get("lessonScope").value = "";
    get("hostGrant").checked = false;
    prior = undefined;
  };
  get("stopPlan").onclick = () => call("stopPlan");
  get("discover").onclick = () => call("discover", { server: get("workServer").value });
  get("toolKind").onchange = () => {
    const k = get("toolKind").value;
    get("destination").placeholder =
      {
        file: "Filename",
        computer: "Executable",
        t3: "Absolute Git repository path",
        "host-screen": "PID|app.exe|window title",
      }[k] || "HTTPS address";
    get("destination").hidden = k.includes("terminal");
    get("payload").placeholder =
      k === "file"
        ? "Contents"
        : k === "t3"
          ? "Coding brief"
          : k === "host-screen"
            ? "Exact button label"
            : k === "computer"
              ? "Arguments"
              : "PowerShell script";
    get("payload").hidden = ["site", "login", "takeover"].includes(k);
    get("expect").hidden = ["file", "takeover", "login"].includes(k);
    get("repoFiles").hidden = get("repoOutput").hidden = k !== "t3";
    get("findProject").hidden = k !== "t3";
    get("projectCheck").hidden = get("thread").hidden = true;
  };
  get("toolKind").onchange();
  get("destination").oninput = () => {
    project = undefined;
    get("projectCheck").hidden = get("thread").hidden = true;
  };
  get("findProject").onclick = () => call("projects", { path: get("destination").value });
  get("draft").onclick = () => {
    const k = get("toolKind").value,
      target = get("destination").hidden ? "Task workspace" : get("destination").value.trim();
    let value = get("payload").hidden ? "" : get("payload").value,
      check = get("expect").hidden ? "" : get("expect").value;
    let steps = [{ kind: k, target, value, check }];
    if (k === "takeover") steps = [{ kind: "site", target, value: "takeover", check: "" }];
    if (k === "login")
      steps = [
        { kind: "site", target, value: "", check: "" },
        { ...steps[0], value: "takeover" },
      ];
    if (k === "t3") {
      if (!project || repo !== target) {
        get("workStatus").textContent = "Find the project first.";
        return;
      }
      steps[0].value = JSON.stringify({
        project,
        thread: get("thread").value || undefined,
        test: get("projectCheck").value || undefined,
        original: get("original").value ? 1 : undefined,
        brief: value,
        files: get("repoFiles")
          .value.split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        output: get("repoOutput").value.trim() || undefined,
      });
    }
    const summary = names[k] + " " + target;
    call("plan", {
      request: summary,
      attachment: k === "t3" ? get("original").value || undefined : undefined,
      host: k.startsWith("host-"),
      direct: { summary, steps },
    });
  };
  const tile = (id) => {
    current = id;
    get("tile").hidden = !id;
    get("stream").removeAttribute("src");
    call("view", { id });
    if (id) get("tile").scrollIntoView({ block: "nearest" });
  };
  get("back").onclick = () => {
    call("resume", { id: current });
    tile();
  };
  get("hideTile").onclick = () => tile();
  get("stopBorrow").onclick = () => call("stop", { id: borrowing });
  const image = get("stream");
  const input = (value) => call("input", { id: current, input: value });
  image.onclick = (e) => {
    image.focus();
    input({ type: "click", x: e.offsetX / image.clientWidth, y: e.offsetY / image.clientHeight });
  };
  image.onwheel = (e) => {
    e.preventDefault();
    input({ type: "wheel", delta: e.deltaY });
  };
  image.onkeydown = (e) => {
    if (e.key === "Escape") return;
    e.preventDefault();
    input({ type: e.key.length === 1 ? "text" : "key", value: e.key });
  };
  setInterval(() => {
    if (current && !document.hidden && !compact && !get("board").hidden && !get("tile").hidden)
      call("frame", { id: current });
  }, 180);
  for (const id of ["saveLogin", "removeLogin"])
    get(id).onclick = () => {
      const site = get("loginSite").value,
        remove = id === "removeLogin";
      if (remove && !confirm("Remove the saved login for " + site + "?")) return;
      call("vault", {
        site,
        remove,
        username: get("loginName").value,
        password: get("loginPassword").value,
        totp: get("loginCode").value,
      });
      get("loginPassword").value = get("loginCode").value = "";
    };
  function renderJobs() {
    const root = get("tasks");
    const active = jobs.filter((j) =>
      ["executing", "scheduled", "pending", "paused"].includes(j.state),
    ).length;
    get("work").textContent = "Tasks" + (active ? " · " + active : "");
    const opened = new Set([...root.querySelectorAll("details[open]")].map((d) => d.dataset.id));
    const dates = new Map(
      [...root.querySelectorAll("input:not([hidden])")].map((d) => [d.dataset.id, d.value]),
    );
    root.replaceChildren();
    for (const j of jobs) {
      const id = j.id,
        article = element("article", ""),
        line = element("div", ""),
        actions = element("div", "");
      article.id = "job-" + j.id;
      article.className = "job " + j.state;
      line.className = actions.className = "line";
      const last = j.receipts.at(-1);
      const tracking = j.state === "unconfirmed" && last?.pending;
      const status = element(
        "small",
        tracking
          ? last.needsInput
            ? "T3 needs your input"
            : "T3 is working"
          : j.state === "pending"
            ? "I can get this done"
            : j.state === "done"
              ? "Verified"
              : j.state,
      );
      status.className = "label";
      line.append(
        status,
        element(
          "small",
          j.receipts.length + " / " + j.steps.length + (j.steps.length === 1 ? " step" : " steps"),
        ),
      );
      if (j.crew) line.append(btn(window.crewName(j.crew.id) || "Crew", () => window.crewPage(j.crew.id)));
      article.append(line, element("p", j.summary));
      if (j.overlaps?.length) {
        const warning = element(
          "p",
          "Possible calendar clash · " +
            j.overlaps.map((d) => d.title + " (" + new Date(d.start).toLocaleString() + ")").join(", "),
        );
        warning.className = "late";
        article.append(warning);
      }
      const details = element("details", "");
      details.dataset.id = id;
      details.open = opened.has(id);
      if (["done", "failed", "unconfirmed"].includes(j.state) || (j.crew && j.state === "pending")) {
        details.ontoggle = () => {
          if (details.open && !compact && !get("board").hidden && details.isConnected)
            send("follow", { op: "viewed", id, version: j.version });
        };
      }
      if (j.delegation)
        article.append(element("small", j.delegation.by + " chose " + j.model + " · " + j.delegation.reason));
      details.append(element("summary", j.receipts.length ? "Steps and receipts" : "Exact steps"));
      j.steps.forEach((s, i) => {
        const text = names[s.kind] + " · " + s.target;
        if (j.state === "pending") article.append(element("div", text));
        details.append(
          element("b", text),
          element("pre", [s.value, s.check ? "Check · " + s.check : ""].filter(Boolean).join("\n")),
        );
        if (s.kind === "t3" && j.state === "pending") {
          const h = JSON.parse(s.value);
          if (h.media)
            article.append(
              element(
                "p",
                "Send WhatsApp original · " +
                  (Array.from(get("original").options).find((o) => o.value === h.media)?.text || h.media),
              ),
            );
          if (h.test) article.append(element("p", "Run on this laptop · " + h.test.name));
        }
        const proof = j.receipts[i];
        if (s.kind === "t3" && proof?.t3Link)
          actions.append(btn("Open in T3 Code", () => call("openT3", { id, index: i })));
        if (proof)
          details.append(
            element(
              "pre",
              [new Date(proof.at).toLocaleString(), proof.evidence, proof.ref].filter(Boolean).join("\n"),
            ),
          );
        if (j.state === "done" && proof?.undo && proof.ref)
          actions.append(btn("Show file", () => call("reveal", { id, index: i })));
      });
      details.append(element("small", j.model + " · " + new Date(j.created).toLocaleString()));
      article.append(details);
      if (j.note) article.append(element("p", j.note));
      if (j.state === "pending") {
        const date = element("input", "");
        date.type = "datetime-local";
        date.dataset.id = id;
        date.value = dates.get(id) || "";
        date.title = "Run at this local date and time";
        date.setAttribute("aria-label", date.title);
        date.hidden = !dates.has(id);
        date.required = !date.hidden;
        if (
          j.grants.includes("host-terminal") ||
          j.grants.includes("t3") ||
          j.grants.includes("host-screen") ||
          j.grants.includes("terminal") ||
          j.steps.some((s) => ["click", "fill"].includes(s.kind))
        )
          details.open = true;
        const business = element("input", "");
        if (j.crew && j.steps.some((s) => s.kind === "click")) {
          business.placeholder = "Destination and unique item ID";
          business.required = true;
          article.append(business);
        }
        const run = btn(
          date.hidden ? "Go ahead" : "Schedule task",
          () => {
            if (date.reportValidity() && business.reportValidity())
              call("approve", {
                id,
                version: j.version,
                business: business.value,
                due: date.value ? new Date(date.value).getTime() : 0,
              });
          },
          "primary",
        );
        actions.append(run);
        if (!j.grants.includes("host-screen")) {
          const schedule = btn(date.hidden ? "Schedule" : "Run now instead", () => {
            date.hidden = !date.hidden;
            date.required = !date.hidden;
            schedule.textContent = date.hidden ? "Schedule" : "Run now instead";
            run.textContent = date.hidden ? "Go ahead" : "Schedule task";
            if (date.hidden) date.value = "";
            else date.focus();
          });
          actions.append(date, schedule);
        }
        actions.append(
          btn("Change", () => {
            if (j.crew) return window.crewPage(j.crew.id, id);
            get("goal").value = j.request;
            get("goal").focus();
            call("stop", { id });
          }),
        );
      }
      if (j.state === "scheduled" && j.due)
        article.append(element("p", "Scheduled for " + new Date(j.due).toLocaleString()));
      if (["executing", "scheduled"].includes(j.state))
        actions.append(btn("Pause", () => call("pause", { id })));
      if (j.state === "paused") actions.append(btn("Resume", () => call("resume", { id })));
      if (
        ["executing", "paused"].includes(j.state) &&
        j.grants.some((g) => ["computer", "browser"].includes(g))
      )
        actions.append(
          btn("Watch", () => tile(id)),
          btn("Take over", () => {
            call("pause", { id });
            tile(id);
          }),
        );
      if (["pending", "scheduled", "executing", "paused"].includes(j.state))
        actions.append(btn(j.state === "pending" ? "Not now" : "Stop", () => call("stop", { id }), "stop"));
      if (j.state === "done" && j.receipts.every((p) => p.undo))
        actions.append(btn("Undo", () => call("undo", { id })));
      if (j.state === "unconfirmed") actions.append(btn("Check again", () => call("review", { id })));
      if (tracking) actions.append(btn("Stop tracking", () => call("stop", { id }), "stop"));
      if (j.state === "done") actions.append(btn("Handle this next time", () => window.crewExample(id)));
      if (j.receipts.length && !j.intent && !j.crew && !tracking)
        actions.append(
          btn("Continue", () => {
            prior = id;
            get("goal").value = j.request;
            get("goal").focus();
          }),
        );
      if (j.state === "executing") {
        const pre = element("pre", "");
        pre.id = "log-" + id;
        article.append(pre);
      }
      article.append(actions);
      root.append(article);
    }
  }
  window.alongra.listen((m) => {
    if (m.workServers || m.servers) {
      const names = m.workServers ?? m.servers;
      get("workServer").replaceChildren(...names.map((name) => new Option(name, name)));
      get("discovery").hidden = !names.length;
    }
    if (m.state) {
      get("attach").hidden = !m.state.pinned;
      if (!m.state.pinned) get("attachPin").checked = false;
    }
    if (m.lessonScopes) {
      const select = get("lessonScope"),
        selected = select.value;
      select.replaceChildren(
        new Option("No standing lesson", ""),
        ...m.lessonScopes.map((name) => new Option(name + " · local work only", name)),
      );
      select.hidden = !m.lessonScopes.length;
      if (m.lessonScopes.includes(selected)) select.value = selected;
    }
    if (m.media) {
      const field = get("original"),
        previous = field.value;
      field.replaceChildren(
        new Option("No attachment", ""),
        ...m.media.map(
          (d) =>
            new Option(
              d.title +
                " · " +
                new Date(d.ts).toLocaleString() +
                " · " +
                d.extension +
                " · " +
                d.id.slice(0, 8),
              d.id,
            ),
        ),
      );
      if (m.media.some((d) => d.id === previous)) field.value = previous;
    }
    if (m.projectRoots) {
      get("projectRoots").replaceChildren(
        ...m.projectRoots.map((path) => {
          const row = element("div", "");
          row.className = "line";
          row.append(
            element("span", path),
            btn("Use", () => {
              get("toolKind").value = "t3";
              get("toolKind").onchange();
              get("manual").open = true;
              call("projects", { path });
            }),
            btn("Remove", () => call("removeProject", { path })),
          );
          return row;
        }),
      );
    }
    if (m.jobs) {
      jobs = m.jobs;
      if (current && !jobs.some((j) => j.id === current && ["executing", "paused"].includes(j.state))) tile();
      renderJobs();
    }
    if ("planning" in m) {
      get("prepare").disabled = m.planning;
      get("stopPlan").hidden = !m.planning;
    }
    if ("workStatus" in m) {
      get("workStatus").textContent = m.workStatus;
      get("loginStatus").textContent = m.workStatus;
    }
    if ("borrowing" in m) {
      borrowing = m.borrowing;
      get("borrow").hidden = !borrowing;
    }
    if (m.terminal && get("log-" + m.id)) get("log-" + m.id).textContent = m.terminal;
    if (m.takeover) {
      show();
      tile(m.takeover);
    }
    if (m.frameData && current === m.id) image.src = "data:image/jpeg;base64," + m.frameData;
    if (m.threads) {
      repo = m.repo;
      project = m.project;
      if (get("toolKind").value !== "t3") return;
      get("destination").value = repo;
      get("projectCheck").hidden = false;
      get("projectCheck").replaceChildren(
        new Option("File check only", ""),
        ...m.checks.map((name) => new Option(name, name)),
      );
      get("thread").hidden = false;
      get("thread").replaceChildren(
        new Option("New thread", ""),
        ...m.threads.map((d) => new Option(d.title, d.id)),
      );
    }
  });
})();
