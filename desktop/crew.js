(() => {
  const $ = get,
    call = (op, fields = {}) => send("crew", { op, ...fields });
  let data = { members: [], procedures: [], sources: [] },
    jobs = [],
    selected,
    editing,
    approved,
    prior;
  const btn = (title, fn, cls = "") => {
    const b = element("button", title);
    b.type = "button";
    b.className = cls;
    b.onclick = fn;
    return b;
  };
  const note = (text) => {
    $("crewStatus").textContent = text;
    $("crewStatus").hidden = !text;
  };
  const line = (...children) => {
    const l = element("div", "");
    l.className = "line";
    l.append(...children);
    return l;
  };
  const stamp = (n) => new Date(n).toLocaleString();
  const current = () => data.members.find((m) => m.id === selected);
  function open() {
    for (const n of document.querySelectorAll(".sheet")) n.hidden = n.id !== "crew";
    disclose("info", "guide", false);
    $("crew").scrollIntoView({ block: "start" });
    call("list");
  }
  function show(id, job) {
    selected = id;
    prior = job;
    editing = undefined;
    $("crewEdit").hidden = true;
    note("");
    render();
  }
  window.crewPage = (id, job) => {
    open();
    show(id, job);
  };
  window.crewExample = (id) => {
    open();
    note("Learning from the verified steps…");
    call("example", { id });
  };
  window.crewName = (id) => data.members.find((m) => m.id === id)?.name;
  $("crewOpen").onclick = () => {
    open();
    show(selected ?? data.members[0]?.id);
  };
  $("search").addEventListener(
    "submit",
    (e) => {
      const q = $("query").value.trim();
      if (!q.startsWith("@")) return;
      const m = [...data.members]
        .sort((a, b) => b.name.length - a.name.length)
        .find(
          (x) => x.state === "active" && (q.toLowerCase() + " ").startsWith("@" + x.name.toLowerCase() + " "),
        );
      if (!m) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.crewPage(m.id);
      const text = q.slice(m.name.length + 1).trim();
      if (text) $("directTask").value = text;
      $("directTask").focus();
    },
    true,
  );
  function render() {
    const m = current();
    const wall = $("members");
    wall.replaceChildren();
    for (const x of data.members) {
      const b = btn("", () => show(x.id), x.id === selected ? "chosen" : "");
      b.append(
        element("b", x.name[0].toUpperCase()),
        element("span", x.name),
        element(
          "small",
          x.state === "active" ? (x.reports === "quiet" ? "Quiet" : x.next ? "Scheduled" : "Ready") : x.state,
        ),
      );
      wall.append(b);
    }
    $("skills").replaceChildren();
    for (const p of data.procedures) {
      const card = element("article", "");
      card.append(
        element("strong", p.description),
        element("p", p.steps.join(" → ")),
        element("small", p.pitfalls),
        line(
          btn("Use in Crew", () => edit(null, p)),
          btn("Forget", () => call("forgetSkill", { id: p.id })),
        ),
      );
      $("skills").append(card);
    }
    $("procedures").hidden = !data.procedures.length;
    const root = $("member");
    if (!$("crewEdit").hidden) return;
    const draft = $("directTask")?.dataset.owner === selected ? $("directTask").value : "";
    const previousTrial = $("trial");
    root.replaceChildren();
    if (!m) {
      root.append(
        element(
          "p",
          "Give a recurring job a name. Start with a request, set a schedule or rehearse a trigger.",
        ),
      );
      return;
    }
    const args = { id: m.id, version: m.version };
    const act = (op, extra = {}) => call(op, { ...args, ...extra });
    const controls = line(element("strong", m.name));
    if (m.state !== "retired")
      controls.append(
        btn("Edit", () => edit(m)),
        btn(m.state === "active" ? "Pause" : "Resume", () =>
          act("state", { state: m.state === "active" ? "paused" : "active" }),
        ),
        btn("Retire", () => {
          if (confirm("Stop active work and retire " + m.name + "? Receipts will stay available."))
            act("state", { state: "retired" });
        }),
      );
    root.append(
      controls,
      element("p", m.instruction),
      element(
        "small",
        [
          m.source || "No records",
          m.trust === "ask" ? "Ask first" : "Local files only",
          m.reports === "quiet" || m.trust === "silent" ? "Quiet" : "Bring updates",
          m.next ? "Next " + stamp(m.next.at) : "",
          m.wake ? "Follow up " + stamp(m.wake.at) : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    if (m.lessons.length) {
      const group = element("details", "");
      group.append(element("summary", "Standing lessons · " + m.lessons.length));
      for (const lesson of m.lessons) {
        const targets = data.members.filter(
          (x) => x.id !== m.id && x.state === "active" && !x.lessons.includes(lesson),
        );
        const l = line(element("span", lesson));
        if (targets.length) {
          const dest = element("select", "");
          dest.setAttribute("aria-label", "Copy lesson to");
          dest.append(...targets.map((x) => new Option(x.name, x.id)));
          l.append(
            dest,
            btn("Copy lesson", () => {
              const target = targets.find((x) => x.id === dest.value);
              edit(target);
              $("crewOptions").open = true;
              $("crewLessons").value = [...target.lessons, lesson].join("\n");
              $("crewLessons").focus();
            }),
          );
        }
        group.append(l);
      }
      root.append(group);
    }
    if (m.trigger) {
      const l = line(element("small", m.trigger));
      if (m.state === "active")
        l.append(
          m.armed
            ? element("small", "Live")
            : btn("Rehearse", () => {
                note("Checking recent examples without acting…");
                act("rehearse");
              }),
        );
      root.append(l);
    }
    const trialKey = m.id + "/" + m.version;
    const trial = previousTrial?.dataset.key === trialKey ? previousTrial : element("div", "");
    trial.dataset.key = trialKey;
    trial.id = "trial";
    root.append(trial);
    if (m.state === "active") {
      const text = element("textarea", "");
      text.id = "directTask";
      text.dataset.owner = selected;
      text.rows = 2;
      text.placeholder = prior ? "What should change this time?" : "Ask " + m.name + "…";
      text.value = draft;
      const go = btn(
        prior ? "Update plan" : "Plan it",
        () => {
          if (!text.value.trim()) return;
          note("Preparing a plan…");
          act("direct", { text: text.value, prior });
          go.disabled = true;
        },
        "primary",
      );
      const actions = line(
        go,
        btn("Save as a lesson", () => {
          if (!text.value.trim()) return;
          edit(m);
          $("crewOptions").open = true;
          $("crewLessons").value = [...m.lessons, text.value.trim()].join("\n");
          $("crewLessons").focus();
        }),
      );
      root.append(text, actions);
      const wake = element("details", ""),
        at = element("input", ""),
        reason = element("input", "");
      at.type = "datetime-local";
      reason.placeholder = "Reason to check back";
      wake.append(
        element("summary", "Check back later"),
        line(
          at,
          reason,
          btn("Set", () => act("wake", { at: Date.parse(at.value), reason: reason.value })),
        ),
      );
      root.append(wake);
    }
    for (const j of jobs.filter((j) => j.crew?.id === m.id).slice(0, 12)) {
      const l = line(
        element("small", j.state),
        btn(j.summary, () => {
          $("work").click();
          document.getElementById("job-" + j.id)?.scrollIntoView();
        }),
      );
      if (j.state === "pending")
        l.append(
          btn("Correct", () => {
            show(m.id, j.id);
            $("directTask").focus();
          }),
        );
      root.append(l);
    }
    for (const run of m.runs.filter((x) => !x.job))
      root.append(element("p", stamp(run.at) + " · " + run.state));
  }
  const options = (id, items) =>
    $(id).replaceChildren(...items.map(([name, value]) => new Option(name, value)));
  let revision = 0;
  function changed() {
    revision++;
    approved = undefined;
    $("crewPreview").hidden = true;
    $("reviewCrew").textContent = "Review";
  }
  $("suggestSetup").onclick = () => {
    if (!$("mission").value.trim()) return note("Describe the job first.");
    changed();
    note("Drafting settings…");
    call("suggest", { text: $("mission").value, revision });
  };
  $("crewEdit").oninput = changed;
  $("cadence").onchange = () => {
    $("timing").hidden = $("cadence").value === "manual";
    $("weekday").hidden = $("cadence").value !== "weekly";
  };
  function edit(m, skill) {
    editing = m;
    changed();
    note("");
    $("crewEdit").reset();
    $("suggestSetup").hidden = !!m;
    $("member").replaceChildren();
    $("crewEdit").hidden = false;
    const s = m?.schedule;
    options("crewConnector", [
      ["No read connector", ""],
      ...(data.connectors ?? []).map((name) => [name, name]),
    ]);
    options("crewSource", [
      ["No records", ""],
      ...[...new Set([...data.sources, m?.source].filter(Boolean))].map((x) => [x, x]),
    ]);
    options("skill", [["No procedure", ""], ...data.procedures.map((p) => [p.description, p.id])]);
    const values = {
      memberName: m?.name,
      mission: m?.instruction ?? skill?.description,
      reporting: m?.reports ?? "bring",
      crewSource: m?.source,
      crewConnector: m?.connector,
      cadence: !s ? "manual" : s.days.length === 1 ? "weekly" : s.days.length === 5 ? "weekday" : "daily",
      weekday: s?.days[0] ?? 1,
      atTime: s?.time ?? "09:00",
      zone: s?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      missed: s?.missed ?? "latest",
      windowMinutes: s?.windowMinutes ?? 180,
      eventRule: m?.trigger,
      trust: m?.trust ?? "ask",
      skill: skill?.id ?? m?.procedure,
      crewLessons: m?.lessons.join("\n"),
      crewModel: m?.model,
      exception: m?.condition,
    };
    for (const [key, value] of Object.entries(values)) $(key).value = value ?? "";
    $("heartbeat").checked = !!m?.heartbeat;
    $("crewTools").replaceChildren();
    for (const tool of ["file", "report", "terminal", "computer", "site", "click", "fill"]) {
      const l = element("label", ""),
        box = element("input", "");
      box.type = "checkbox";
      box.value = tool;
      box.checked = (m?.tools ?? ["file", "report"]).includes(tool);
      l.append(box, tool);
      $("crewTools").append(l);
    }
    $("cadence").onchange();
    $("memberName").focus();
  }

  $("newMember").onclick = () => edit(null);
  $("cancelCrew").onclick = () => show(selected);
  $("crewEdit").onsubmit = (e) => {
    e.preventDefault();
    if (approved) {
      call("save", { definition: approved, id: editing?.id, version: editing?.version });
      return;
    }
    const val = (id) => $(id).value.trim(),
      cadence = val("cadence");
    const schedule =
      cadence === "manual"
        ? undefined
        : {
            zone: val("zone"),
            days:
              cadence === "weekly"
                ? [Number(val("weekday"))]
                : cadence === "weekday"
                  ? [1, 2, 3, 4, 5]
                  : [1, 2, 3, 4, 5, 6, 7],
            time: val("atTime"),
            missed: val("missed"),
            windowMinutes: Number(val("windowMinutes")),
          };
    call("preview", {
      revision,
      definition: {
        name: val("memberName"),
        instruction: val("mission"),
        schedule,
        trigger: val("eventRule"),
        source: val("crewSource"),
        connector: val("crewConnector") || undefined,
        trust: val("trust"),
        reports: val("reporting"),
        condition: val("exception"),
        procedure: val("skill") || undefined,
        model: val("crewModel") || undefined,
        lessons: val("crewLessons").split("\n").filter(Boolean),
        heartbeat: $("heartbeat").checked,
        tools: [...$("crewTools").querySelectorAll(":checked")]
          .map((x) => x.value)
          .concat(val("crewConnector") ? ["mcp"] : []),
      },
    });
  };
  window.alongra.listen((msg) => {
    if (msg.jobs) {
      jobs = msg.jobs;
      if (!$("crew").hidden) render();
    }
    if (msg.crew) {
      data = msg.crew;
      if (!selected) selected = data.members[0]?.id;
      render();
    }
    if (msg.showCrew) {
      if ($("directTask")) $("directTask").value = "";
      open();
      show(msg.showCrew, msg.prior);
      if (msg.followUp && $("directTask")) $("directTask").value = msg.followUp;
    }
    if (msg.draftCrew)
      edit(
        null,
        data.procedures.find((x) => x.id === msg.draftCrew),
      );
    if (msg.crewStatus) {
      note(msg.crewStatus);
      if ($("directTask")) render();
    }
    if (msg.suggestion && revision === msg.revision && !$("crewEdit").hidden) {
      const d = msg.suggestion;
      if (!$("memberName").value) $("memberName").value = d.name;
      $("cadence").value = d.cadence;
      $("cadence").onchange();
      if (d.cadence !== "manual") {
        $("weekday").value = d.day;
        $("atTime").value = d.time;
      }
      $("crewSource").value = d.source;
      $("eventRule").value = d.trigger;
      if (d.quiet) $("reporting").value = "quiet";
      changed();
      note("Check the suggested settings before saving.");
    }
    if (msg.crewPreview && msg.crewPreview.revision === revision && !$("crewEdit").hidden) {
      const { definition: d, next } = msg.crewPreview;
      approved = d;
      const card = $("crewPreview");
      card.hidden = false;
      card.replaceChildren(
        element("strong", d.name),
        element("p", d.instruction),
        element(
          "p",
          next
            ? "Next " +
                stamp(next.at) +
                " · " +
                d.schedule.zone +
                " · " +
                (d.schedule.missed === "skip" ? "Skip missed runs" : "Catch up once") +
                " within " +
                d.schedule.windowMinutes +
                " min"
            : "Starts on request",
        ),
        element(
          "p",
          [
            d.source || "No records",
            d.connector,
            d.tools.join(", "),
            d.procedure && data.procedures.find((p) => p.id === d.procedure)?.workspaceOnly !== false
              ? "Private procedure limits this plan to workspace files and reports"
              : "",
            d.reports === "quiet" || d.trust === "silent" ? "Quiet reporting" : "Bring updates",
            d.trust === "ask" ? "Wait for approval" : "Only workspace files run automatically",
            d.trigger ? "Event trigger stays off until rehearsal" : "",
            editing ? "Replaces current instructions and stops unfinished plans" : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      $("reviewCrew").textContent = "Save instructions";
      card.scrollIntoView({ block: "nearest" });
    }
    const m = current();
    if (msg.rewrite && m?.id === msg.rewrite.id && m.version === msg.rewrite.version) {
      edit(m);
      $("eventRule").value = msg.rewrite.trigger;
    }
    if (msg.trial && m?.id === msg.trial.id && m.version === msg.trial.version && $("trial")) {
      const a = msg.trial,
        root = $("trial");
      root.replaceChildren();
      note(
        a.ready
          ? "Check the matches and near misses."
          : "Direct requests only until a match and a near miss are available.",
      );
      for (const x of a.results)
        root.append(
          element(
            "p",
            (x.act ? "Would act" : "Skip") + " · " + x.title + " · " + stamp(x.ts) + " — " + x.reason,
          ),
        );
      const args = { id: m.id, version: m.version },
        input = element("input", "");
      input.placeholder = "Correct the rule…";
      root.append(
        line(
          input,
          btn("Rewrite", () => call("rewrite", { ...args, text: input.value })),
        ),
      );
      if (a.ready) root.append(btn("Enable this trigger", () => call("arm", args), "primary"));
    }
  });
})();
