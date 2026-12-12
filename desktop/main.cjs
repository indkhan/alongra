const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require("electron");
const { join } = require("node:path");
const { readFileSync, writeFileSync } = require("node:fs");
const WebSocket = require("ws");
const { ALONGRA_PORT: port, ALONGRA_TOKEN: token, ALONGRA_SMOKE: check } = process.env;
delete process.env.ALONGRA_TOKEN;
const smoke = check === "1";
app.setName("Alongra");
app.setPath("userData", join(app.getPath("appData"), smoke ? "Alongra Test" : "Alongra"));
if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(async () => {
  const position = join(app.getPath("userData"), "pill-position.json");
  const area = screen.getPrimaryDisplay().workArea;
  let spot = { x: area.x + area.width - 270, y: area.y + area.height - 102 };
  try {
    const saved = JSON.parse(readFileSync(position, "utf8"));
    if (
      screen
        .getAllDisplays()
        .some(
          ({ workArea: r }) =>
            saved.x >= r.x &&
            saved.x + 246 <= r.x + r.width &&
            saved.y >= r.y &&
            saved.y + 56 <= r.y + r.height,
        )
    )
      spot = saved;
  } catch {}
  const win = new BrowserWindow({
    width: 540,
    height: 590,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    backgroundColor: "#faf9f5",
    title: "Alongra",
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  // Sensing needs a working, visible Pause control.
  win.webContents.on("render-process-gone", () => app.quit());
  win.on("unresponsive", () => app.quit());
  let small = false,
    shortcut = "",
    attempted = false;
  const post = (data) => win.webContents.send("view", data);
  function resize(compact) {
    if (small === compact) return;
    if (compact) win.setBounds({ ...spot, width: 246, height: 56 });
    else {
      const [x, y] = win.getPosition();
      spot = { x, y };
      const r = screen.getDisplayNearestPoint(spot).workArea;
      win.setBounds({
        width: 540,
        height: 590,
        x: Math.max(r.x, Math.min(x, r.x + r.width - 540)),
        y: Math.max(r.y, Math.min(y, r.y + r.height - 590)),
      });
    }
    small = compact;
    post({ small });
  }
  win.on("moved", () => {
    if (small && !smoke) {
      const [x, y] = win.getPosition();
      writeFileSync(position, JSON.stringify({ x, y }));
    }
  });
  await win.loadFile(join(__dirname, "index.html"));
  const ws = new WebSocket("ws://127.0.0.1:" + port, { headers: { Authorization: "Bearer " + token } });
  const send = (message) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
  };
  const setWatching = (running) => {
    if (running && !attempted) {
      attempted = true;
      for (const key of ["Alt+Space", "Ctrl+Shift+Space"]) {
        if (globalShortcut.register(key, () => send({ action: "handoff" }))) {
          shortcut = key;
          break;
        }
      }
    } else if (!running) {
      if (shortcut) globalShortcut.unregister(shortcut);
      shortcut = "";
      attempted = false;
    }
  };
  ws.on("error", () => app.exit(1));
  ws.on("close", () => app.quit());
  ws.on("message", (raw) => {
    const data = JSON.parse(raw.toString());
    if (data.state) {
      setWatching(data.state.running);
      data.shortcut = shortcut;
    }
    if (data.notice && !smoke) {
      resize(false);
      if (!win.isVisible()) win.showInactive();
    }
    post(data);
  });
  ipcMain.on("action", (event, message) => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
    if (message.action === "ready" && smoke) {
      console.log("Desktop received paused worker state");
      setWatching(true);
      const key = shortcut;
      if (!key || !globalShortcut.isRegistered(key)) return app.exit(1);
      setWatching(false);
      if (globalShortcut.isRegistered(key)) return app.exit(1);
      console.log(key, "registered and released on pause");
      app.quit();
    } else if (message.action === "size") resize(!small);
    else if (message.action === "quit") app.quit();
    else send(message);
  });
  if (smoke) setTimeout(() => app.exit(1), 8000).unref();
  else {
    win.show();
    win.setAlwaysOnTop(true, "floating");
  }
});
app.on("window-all-closed", () => app.quit());
