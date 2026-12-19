// Exercise the real isolated renderer, preload, worker, SQLite and local model.
module.exports = async function replay(win) {
  const check = async (second) => {
    const $ = (id) => document.getElementById(id);
    const wait = async (test, label) => {
      for (let i = 0; i < 2400; i++) {
        if (test()) return;
        await new Promise((resolve) => setTimeout(resolve, 125));
      }
      throw Error(label + " " + $("feedback").textContent);
    };
    const fill = (id, value) => {
      $(id).value = value;
      $(id).dispatchEvent(new Event("input", { bubbles: true }));
    };
    if (second === 6) {
      await wait(() => $("job-waiting"), "T3 cards");
      for (const [id, label] of [
        ["working", "T3 is working"],
        ["waiting", "T3 needs your input"],
        ["verified", "Verified"],
      ]) {
        const card = $("job-" + id);
        const buttons = [...card.querySelectorAll("button")].map((b) => b.textContent);
        if (card.querySelector(".label").textContent !== label || !buttons.includes("Open in T3 Code"))
          throw Error("T3 status or navigation missing");
        if (buttons.includes("Stop tracking") !== (id !== "verified"))
          throw Error("Tracking controls on the wrong task");
      }
      if (
        !$("job-review").textContent.includes("Sample audio") ||
        !$("job-review").textContent.includes("node --test")
      )
        throw Error("Missing original or project check in approval");
      return;
    }
    if (second === 4) {
      $("crewOpen").click();
      $("newMember").click();
      fill("memberName", "Studio");
      fill("mission", "Write a plain text workshop label.");
      $("cadence").value = "weekday";
      $("cadence").onchange();
      $("reporting").value = "quiet";
      $("reviewCrew").click();
      await wait(() => !$("crewPreview").hidden, "timing preview");
      if (!$("crewPreview").textContent.includes("Catch up")) throw Error("missing policy");
      $("reviewCrew").click();
      await wait(() => $("directTask"), "save member");
      fill("query", "@Studio Create a file stamp.txt containing only vermilion");
      $("search").requestSubmit();
      await wait(() => $("directTask")?.value.includes("vermilion"), "direct routing");
      [...$("member").querySelectorAll("button")].find((b) => b.textContent === "Plan it").click();
      await wait(
        () =>
          document.querySelector(".job.pending")?.textContent.includes("stamp.txt") ||
          $("crewStatus").textContent.includes("Could not"),
        "direct plan",
      );
      if (!document.querySelector(".job.pending")?.textContent.includes("stamp.txt"))
        throw Error("crew plan failed");
      return;
    }
    if (second === 5) {
      const action = (label) =>
        [...$("member").querySelectorAll("button")].find((b) => b.textContent === label).click();
      action("Correct");
      fill("directTask", "Use cobalt instead");
      action("Update plan");
      await wait(
        () => document.querySelector(".job.pending")?.textContent.includes("cobalt"),
        "Crew correction",
      );
      if (document.querySelectorAll(".job.pending").length !== 1) throw Error("Duplicate corrected plan");
      action("Pause");
      await wait(
        () => $("member").textContent.includes("Resume") && !document.querySelector(".job.pending"),
        "pause",
      );
      window.confirm = () => true;
      action("Retire");
      await wait(() => $("members").textContent.includes("retired"), "retire");
      return;
    }
    if (second === 3) {
      document.querySelector(".followCard.watch button").click();
      await wait(() => !document.querySelector(".followCard.watch"), "cancel reminder");
      $("enableFollow").click();
      await wait(() => $("readers").children.length === 7, "start triage");
      $("enableFollow").click();
      await wait(() => !$("readers").children.length, "pause triage");
      document.querySelector(".followCard.offer .primary").click();
      await wait(
        () => document.querySelector(".job.done")?.textContent.includes("draft.txt"),
        "accept draft",
      );
      $("follow").click();
      await wait(() => !document.querySelector(".followCard.offer"), "one acceptance");
      return;
    }
    if (!second) {
      const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change", { bubbles: true }));
      };
      await wait(() => $("activeModel").querySelector('[value="!"]'), "Ask picker");
      choose("activeModel", "!");
      await wait(() => $("route-answers"), "model settings");
      if ($("models").hidden || !$("route-quick").querySelector('[value="codex"]') || $("route-quick").value)
        throw Error("Model roles");
      // Exercise persistence without provider logins or sending a prompt.
      choose("implementer", "qwen3:4b");
      $("addPlanner").click();
      choose("route-listening", "whisper");
      choose("model-listening", "small");
      $("saveModels").click();
      await wait(() => $("modelStatus").textContent.startsWith("Saved"), "save models");
      document.querySelector("#models .dismiss").click();
      $("settings").click();
      await wait(
        () => $("modelStatus").textContent === "" && $("model-listening").value === "small",
        "model reload",
      );
      if ($("models").scrollWidth > $("models").clientWidth + 1) throw Error("Settings too wide");
      document.querySelector("#models .dismiss").click();
      $("accounts").click();
      if ($("connections").hidden || $("service").options.length !== 6) throw Error("Connections");
      $("notes").click();
      fill("scope", "Rehearsal");
      fill("note", "Rehearsal is in the silver room.");
      $("save").click();
      await wait(() => $("entries").children.length === 1, "save");
      document.querySelector("#notebook .dismiss").click();
      fill("query", "Rehearsal");
      await wait(() => document.querySelector("#results article"), "search");
      fill("query", "Which room is rehearsal in?");
      choose("activeModel", "qwen3:4b");
      $("widen").click();
      await wait(() => !$("answer").hidden, "ask");
      if ($("activeModel").value || !$("activeModel").options[0].text.includes("fixture"))
        throw Error("Ask override did not reset");
      if (!/silver/i.test($("answer").textContent) || !document.querySelector("#answer summary"))
        throw Error("Grounding");
      document.querySelector("#answer summary").click();
      if (!document.querySelector("#answer details").open) throw Error("Citation");
      return;
    }
    if (second === 1) {
      document.querySelector("#answer > button").click();
      $("notes").click();
      await wait(() => $("entries").children.length === 2, "journal");
      document.querySelector("#entries summary").click();
      document.querySelector("#entries .edit").click();
      fill("note", "Rehearsal is in the violet room.");
      $("save").click();
      await wait(
        () =>
          $("entries").textContent.includes("violet") &&
          $("answer").hidden &&
          $("entries").children.length === 1,
        "correction",
      );
      window.confirm = () => true;
      document.querySelector("#entries details button:last-child").click();
      await wait(() => !$("entries").children.length, "forget");
      if (!$("calls").disabled) throw Error("Call backup enabled without watching");
      for (const page of ["dates", "lessons"]) {
        $("page").value = page;
        $("page").dispatchEvent(new Event("change"));
        fill("scope", "Tide");
        fill("note", "Dock seven");
        if (page === "dates") {
          fill("starts", "2032-05-01T10:00");
          fill("ends", "2032-05-01T11:00");
        }
        $("save").click();
        await wait(() => $("entries").textContent.includes("Tide"), "save " + page);
        if (page === "lessons") {
          $("work").click();
          await wait(
            () => !$("lessonScope").hidden && $("lessonScope").options[1]?.value === "Tide",
            "select saved scope",
          );
          $("notes").click();
        }
        document.querySelector("#entries button.edit").click();
        if (
          $("note").value !== "Dock seven" ||
          (page === "dates" && $("starts").value !== "2032-05-01T10:00")
        )
          throw Error("Reload " + page);
        document.querySelector("#entries details button:last-child").click();
        await wait(() => !$("entries").children.length, "forget " + page);
      }
      fill("query", "Rehearsal");
      await wait(() => !document.querySelector("#results article"), "remove matches");
      if ($("toggleText").textContent !== "Start watching") throw Error("Watching enabled");
      $("work").click();
      await wait(() => $("lessonScope").hidden, "clear forgotten scope");
      fill("goal", "Create a file called north.txt containing exactly cobalt");
      $("taskModel").value = "qwen3:4b";
      if (!$("taskModel").value) throw Error("Task model missing");
      $("prepare").click();
      if ($("taskModel").value || !$("taskModel").options[0].text.includes("Automatic"))
        throw Error("Task model override did not reset");
      await wait(
        () => document.querySelector(".job.pending") || $("workStatus").textContent.includes("Could not"),
        "plan",
      );
      return;
    }
    const pending = document.querySelector(".job.pending");
    if (
      !pending ||
      !pending.textContent.includes("qwen3:4b") ||
      !pending.textContent.includes("north.txt") ||
      !pending.textContent.includes("cobalt") ||
      !pending.textContent.includes("Create ·")
    )
      throw Error("Unexpected file plan");
    pending.querySelector(".primary").click();
    await wait(() => document.querySelector(".job.done,.job.unconfirmed"), "verified file");
    const done = document.querySelector(".job.done");
    if (!done?.textContent.includes("Read back 6 bytes")) throw Error("File did not verify");
    [...done.querySelectorAll("button")].find((b) => b.textContent === "Undo").click();
    await wait(() => document.querySelector(".job.undone"), "undo");
    fill("destination", "later.txt");
    fill("payload", "test");
    $("draft").click();
    await wait(() => document.querySelector(".job.pending"), "manual");
    const scheduled = document.querySelector(".job.pending");
    const schedule = [...scheduled.querySelectorAll("button")].find((b) => b.textContent === "Schedule");
    schedule.click();
    if (scheduled.querySelector("input").checkValidity()) throw Error("Missing date accepted");
    scheduled.querySelector("input").value = "2099-12-01T10:00";
    scheduled.querySelector(".primary").click();
    await wait(() => document.querySelector(".job.scheduled"), "scheduled");
    document.querySelector(".job.scheduled .stop").click();
    await wait(() => document.querySelector(".job.cancelled"), "cancel");
    $("follow").click();
    $("newWatch").click();
    fill("watchTitle", "Check the ceramic samples with Lena");
    fill("watchDate", "2099-12-01T10:00");
    $("watchForm").requestSubmit();
    await wait(() => document.querySelector(".followCard.watch"), "save reminder");
    $("followSettings").open = true;
    $("attention").scrollIntoView();
  };
  const run = (second) => win.webContents.executeJavaScript("(" + check.toString() + ")(" + second + ")");
  await run(false);
  await new Promise((resolve) => setTimeout(resolve, 450));
  await run(1);
  await new Promise((resolve) => setTimeout(resolve, 450));
  require("node:fs").writeFileSync("dist/task-plan.png", (await win.webContents.capturePage()).toPNG());
  await run(2);
  await new Promise((resolve) => setTimeout(resolve, 600));
  require("node:fs").writeFileSync("dist/followups.png", (await win.webContents.capturePage()).toPNG());
  await run(3);
  await run(4);
  await new Promise((resolve) => setTimeout(resolve, 550));
  require("node:fs").writeFileSync("dist/crew.png", (await win.webContents.capturePage()).toPNG());
  await run(5);
  // Renderer-only receipts. Never dispatch a live T3 task in desktop replay.
  win.webContents.send("view", {
    media: [{ id: "fixture", title: "Sample audio", ts: Date.now(), extension: ".wav" }],
    jobs: ["review", "working", "waiting", "verified"].map((id) => ({
      id,
      version: 1,
      created: Date.now(),
      model: "fixture",
      summary: "Check the recording",
      state: id === "review" ? "pending" : id === "verified" ? "done" : "unconfirmed",
      grants: ["t3"],
      steps: [
        {
          kind: "t3",
          target: "project",
          value: JSON.stringify({ media: "fixture", test: { name: "node --test" } }),
          check: "checked",
        },
      ],
      receipts:
        id === "review"
          ? []
          : [
              {
                at: Date.now(),
                pending: id !== "verified",
                needsInput: id === "waiting",
                verified: id === "verified",
                evidence: "fixture",
                t3Link: "https://app.t3.codes/threads/local/fixture",
              },
            ],
    })),
  });
  await run(6);
  console.log(
    "Desktop passed: paused, calls off, accounts, dates, lessons, notebook, search, answer, citation, correction, Forget, plan, file, undo, schedule, cancel, reminder, suggestions, accepted draft, Crew schedule preview, @routing, shared plan, correction, pause, retire, WhatsApp approval and T3 tracking controls",
  );
};
