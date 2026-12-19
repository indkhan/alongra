import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { WebSocketServer, WebSocket } from "ws";
import { FocusRecord } from "./record.js";
import { Watching } from "./sensor.js";
import { home, loadSettings } from "./settings.js";
import { Calls } from "./calls.js";
import { Session } from "./session.js";
import { Notebook } from "./notebook.js";
import { Board } from "./board.js";
import { Followups } from "./followups.js";

const smoke = process.argv.includes("--smoke");
const policy = smoke ? [] : loadSettings();
if (!smoke) mkdirSync(home, { recursive: true });
const record = new FocusRecord(smoke ? ":memory:" : join(home, "alongra.sqlite"), policy);
if (!smoke && record.corpus().purgePending()) new Notebook(record, join(home, "memory"));
const token = randomBytes(32).toString("hex");
const server = new WebSocketServer({
  host: "127.0.0.1",
  port: 0,
  maxPayload: 65536,
  verifyClient: ({ req }: { req: import("node:http").IncomingMessage }) =>
    !req.headers.origin && req.headers.authorization === "Bearer " + token,
});
let watching: Watching | undefined;
let stopping = false;
let socket: WebSocket | undefined;
let lastState = "";
let board: Board | undefined;
let followups: Followups | undefined;
function send(message: object) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}
function update() {
  if (!watching || stopping) return;
  const now = record.now();
  const data = {
    calls: watching.calls?.enabled,
    recording: watching.calls?.recording,
    status: watching.calls?.recording ? "● Recording call" : watching.status,
    running: watching.running,
    now: now && { ...now, ts: undefined },
    pinned: record.pinned(),
  };
  const encoded = JSON.stringify(data);
  if (lastState !== encoded) {
    lastState = encoded;
    send({ state: data });
  }
}
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  watching?.pause();
  socket?.terminate();
  server.close();
  if (board)
    void Promise.allSettled([board.close(), followups?.close(), watching?.calls?.close()]).finally(() =>
      record.close(),
    );
  else record.close();
  process.exitCode = code;
}

server.on("listening", () => {
  const address = server.address();
  if (typeof address !== "object" || !address) throw Error("No local socket");
  const electron: string = createRequire(import.meta.url)("electron");
  const ui = spawn(electron, ["desktop/main.cjs"], {
    windowsHide: smoke,
    stdio: "inherit",
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: undefined,
      ALONGRA_PORT: String(address.port),
      ALONGRA_TOKEN: token,
      ALONGRA_SMOKE: smoke ? "1" : "0",
      ALONGRA_REPLAY:
        process.argv.includes("--desktop-replay") && home.startsWith(join(process.cwd(), "dist", "replay-"))
          ? "1"
          : "0",
    },
  });
  watching = new Watching(record, ui.pid!, update);
  if (!smoke) watching.calls = new Calls(record, home, update, (notice) => send({ notice }));
  ui.on("error", () => stop(1));
  ui.on("exit", (code) => {
    if (stopping && code !== 0) process.exitCode = code ?? 1;
    else stop(code ?? 1);
  });
  process.once("SIGINT", () => {
    ui.kill();
    stop();
  });
  process.once("SIGTERM", () => {
    ui.kill();
    stop();
  });
});
server.on("connection", (ws) => {
  if (socket) return ws.close();
  socket = ws;
  const session = new Session(record, send);
  if (!smoke) session.startLearning();
  if (!smoke) board = new Board(record, send);
  if (board) followups = new Followups(record, board, send);
  ws.once("close", () => {
    session.close();
    if (!stopping) stop();
    socket = undefined;
    lastState = "";
  });
  ws.on("error", () => ws.terminate());
  let query = "";
  const results = () => send({ results: record.search(query) });
  const maintenance = setInterval(() => {
    update();
    if (query) results();
  }, 30000);
  ws.once("close", () => clearInterval(maintenance));
  ws.on("message", async (raw) => {
    if (!watching || stopping) return;
    try {
      const m = JSON.parse(raw.toString());
      switch (m.action) {
        case "ready":
          await board?.start();
          if (!stopping) followups?.start();
          break;
        case "follow":
          await followups?.handle(m);
          break;
        case "crew":
          await board?.crew.handle(m);
          break;
        case "work":
          await board?.handle(m);
          break;
        case "start":
          if (!smoke) {
            watching.start();
            followups?.pause(false);
          }
          break;
        case "calls":
          watching.calls?.arm(m.enable === true && watching.running);
          break;
        case "pause":
          watching.calls?.arm(false);
          followups?.pause(true);
          session.stopReview();
          session.cancel(true);
          watching.pause();
          break;
        case "unpin":
          session.cancel(true);
          record.unpin();
          break;
        case "handoff": {
          session.cancel(true);
          let frame;
          const pin = await watching.handoff((bounds) => {
            frame = bounds;
          });
          if (!stopping && watching.running)
            send({ notice: pin ? "Source pinned" : "No eligible source was captured", frame: pin && frame });
          break;
        }
        case "search":
          if (typeof m.query === "string") {
            query = m.query.slice(0, 2048);
            results();
          }
          break;
        case "forget":
          if (!smoke && typeof m.id === "string") {
            session.forget(m.id);
            watching.calls?.clean();
            board?.publish();
            results();
          }
          break;
        default:
          if (!smoke) await session.handle(m);
          if (query && !stopping) results();
      }
      update();
    } catch {
      send({ notice: "Could not complete the request. Check the sensor and try again." });
    }
  });
  update();
});
