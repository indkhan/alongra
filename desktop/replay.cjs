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
    if (!second) {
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
      $("widen").click();
      await wait(() => !$("answer").hidden, "ask");
      if (!/silver/i.test($("answer").textContent) || !document.querySelector("#answer summary"))
        throw Error("Grounding");
      document.querySelector("#answer summary").click();
      if (!document.querySelector("#answer details").open) throw Error("Citation");
      return;
    }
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
    fill("query", "Rehearsal");
    await wait(() => !document.querySelector("#results article"), "remove matches");
    if ($("toggleText").textContent !== "Start watching") throw Error("Watching enabled");
  };
  const run = (second) => win.webContents.executeJavaScript("(" + check.toString() + ")(" + second + ")");
  await run(false);
  await new Promise((resolve) => setTimeout(resolve, 450));
  await run(true);
  console.log("Desktop passed: paused, accounts, notebook, search, answer, citation, correction, Forget");
};
