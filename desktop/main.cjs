const { app, BrowserWindow, globalShortcut, ipcMain, screen, nativeTheme } = require("electron");
const { join } = require("node:path");
const { readFileSync, writeFileSync } = require("node:fs");
const WebSocket = require("ws");
const { ALONGRA_PORT: port, ALONGRA_TOKEN: token, ALONGRA_SMOKE: check } = process.env;
delete process.env.ALONGRA_TOKEN;
const smoke = check === "1";
if (process.env.ALONGRA_REPLAY === "1")
  process.on("uncaughtException", (error) => {
    console.error(error);
    process.exit(1);
  });
app.setName("Alongra");
app.setPath(
  "userData",
  join(
    process.env.ALONGRA_REPLAY === "1" ? process.env.APPDATA : app.getPath("appData"),
    smoke ? "Alongra Test" : "Alongra",
  ),
);
if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(async () => {
  const position = join(app.getPath("userData"), "pill-position.json");
  const area = screen.getPrimaryDisplay().workArea;
  const pill = { width: 180, height: 62 };
  let spot = { x: area.x + area.width - pill.width - 12, y: area.y + area.height - pill.height - 10 };
  try {
    const saved = JSON.parse(readFileSync(position, "utf8"));
    if (
      screen
        .getAllDisplays()
        .some(
          ({ workArea: r }) =>
            saved.x >= r.x &&
            saved.x + pill.width <= r.x + r.width &&
            saved.y >= r.y &&
            saved.y + pill.height <= r.y + r.height,
        )
    )
      spot = saved;
  } catch {}
  const win = new BrowserWindow({
    width: 650,
    height: 240,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    title: "Alongra",
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      backgroundThrottling: process.env.ALONGRA_REPLAY !== "1",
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
  let height = 240;
  function bounds(point) {
    const r = screen.getDisplayNearestPoint(point).workArea;
    const width = Math.min(650, r.width);
    const h = Math.min(height, r.height);
    return {
      width,
      height: h,
      x: Math.max(r.x, Math.min(point.x, r.x + r.width - width)),
      y: Math.max(r.y, Math.min(point.y, r.y + r.height - h)),
    };
  }
  let motion,
    outline,
    moving = false;
  function frameSource(rect) {
    if (outline && !outline.isDestroyed()) outline.destroy();
    const border = (outline = new BrowserWindow({
      x: rect.x - 4,
      y: rect.y - 4,
      width: rect.width + 8,
      height: rect.height + 8,
      show: false,
      transparent: true,
      frame: false,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      alwaysOnTop: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    }));
    border.setIgnoreMouseEvents(true);
    border.once("ready-to-show", () => {
      if (border.isDestroyed()) return;
      border.showInactive();
      win.moveTop();
    });
    border.loadFile(join(__dirname, "frame.html"));
    setTimeout(() => {
      if (!border.isDestroyed()) border.destroy();
    }, 1600);
  }
  win.on("closed", () => {
    clearInterval(motion);
    if (outline && !outline.isDestroyed()) outline.destroy();
  });
  function resize(compact, anchor) {
    if (small === compact && !anchor) return;
    clearInterval(motion);
    if (small && !moving) {
      const [x, y] = win.getPosition();
      spot = { x, y };
    }
    const from = win.getBounds();
    const to = compact ? { ...spot, ...pill } : bounds(anchor || spot);
    const fly = small !== compact && !nativeTheme.prefersReducedMotion;
    small = compact;
    moving = true;
    if (small) post({ small });
    const finish = () => {
      clearInterval(motion);
      win.setBounds(to);
      moving = false;
      if (!small) post({ small });
    };
    if (!fly) return finish();
    const start = Date.now();
    motion = setInterval(() => {
      const progress = Math.min(1, (Date.now() - start) / 180);
      if (progress >= 1) return finish();
      const ease = 1 - (1 - progress) ** 3;
      win.setBounds({
        ...pill,
        x: Math.round(from.x + (to.x - from.x) * ease),
        y: Math.round(from.y + (to.y - from.y) * ease),
      });
    }, 16);
  }
  win.on("moved", () => {
    if (small && !smoke && !moving) {
      const [x, y] = win.getPosition();
      spot = { x, y };
      writeFileSync(position, JSON.stringify(spot));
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
    if (win.isDestroyed()) return;
    const data = JSON.parse(raw.toString());
    if (data.openT3) {
      if (/^https:\/\/app\.t3\.codes\/threads\/[\w-]+\/(?:[\w:-]|%3A)+$/.test(data.openT3))
        require("electron")
          .shell.openExternal(data.openT3)
          .catch(() => {
            post({ workStatus: "Could not open the T3 thread." });
          });
      return;
    }
    if (data.reveal) {
      require("electron").shell.showItemInFolder(data.reveal);
      return;
    }
    if (data.state) {
      setWatching(data.state.running);
      data.shortcut = shortcut;
    }
    if (data.notice && !smoke) {
      const cursor = screen.getCursorScreenPoint();
      const area = screen.getDisplayNearestPoint(cursor).workArea;
      let anchor = {
        x: Math.round(area.x + (area.width - 650) / 2),
        y: Math.round(area.y + (area.height - height) / 2),
      };
      if (data.frame) {
        const rect = screen.screenToDipRect(null, data.frame);
        frameSource(rect);
        const inside =
          cursor.x >= rect.x &&
          cursor.x < rect.x + rect.width &&
          cursor.y >= rect.y &&
          cursor.y < rect.y + rect.height;
        const line = inside ? cursor.y : Math.round(rect.y + rect.height / 2);
        const region = screen.getDisplayMatching(rect).workArea;
        anchor = {
          x: Math.round(rect.x + (rect.width - 650) / 2),
          y: line + height + 14 <= region.y + region.height ? line + 14 : line - height - 14,
        };
      }
      resize(false, anchor);
      if (!win.isVisible()) win.showInactive();
    }
    post(data);
  });
  ipcMain.on("action", (event, message) => {
    if (
      win.isDestroyed() ||
      event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame
    )
      return;
    if (message.action === "ready" && process.env.ALONGRA_REPLAY === "1") {
      send(message);
      win.showInactive();
      require("./replay.cjs")(win).then(
        () => app.exit(0),
        (err) => {
          console.error(err);
          app.exit(1);
        },
      );
    } else if (message.action === "ready" && smoke) {
      console.log("Desktop received paused worker state");
      setWatching(true);
      const key = shortcut;
      if (!key || !globalShortcut.isRegistered(key)) return app.exit(1);
      setWatching(false);
      if (globalShortcut.isRegistered(key)) return app.exit(1);
      console.log(key, "registered and released on pause");
      app.quit();
    } else if (message.action === "height" && Number.isInteger(message.height) && !small && !moving) {
      height = Math.max(110, Math.min(message.height, 680));
      const [x, y] = win.getPosition();
      win.setBounds(bounds({ x, y }));
    } else if (message.action === "size") resize(!small);
    else if (message.action === "quit") app.quit();
    else send(message);
  });
  if (smoke) setTimeout(() => app.exit(1), 8000).unref();
  else if (process.env.ALONGRA_REPLAY !== "1") {
    win.show();
    win.setAlwaysOnTop(true, "pop-up-menu");
    win.moveTop();
  }
});
app.on("window-all-closed", () => app.quit());
