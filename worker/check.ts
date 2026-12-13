import { FocusRecord } from "./record.js";
import { inspect, NativeReader, readWindow, Watching } from "./sensor.js";
import { loadSettings } from "./settings.js";

const record = new FocusRecord(":memory:", loadSettings());
const reader = new NativeReader(process.argv[4]);
const watcher = new Watching(
  record,
  process.pid,
  () => {},
  () => new NativeReader(process.argv[4]),
);
try {
  const started = Date.now();
  const p = await inspect(reader, record);
  if (!p) throw Error("No eligible foreground window");
  if (typeof p.micActive !== "boolean") throw Error("Cannot determine Windows capture session state");
  if (process.argv[2] && p.window.pid !== Number(process.argv[2])) throw Error("Test window lost focus");
  let pin;
  if (process.argv[4]) {
    watcher.start();
    pin = await watcher.handoff();
    watcher.pause();
    if (watcher.running || record.current()) throw Error("Pause failed");
  } else {
    const event = await readWindow(reader, record, p);
    if (!event) throw Error("Window changed, excluded or unavailable");
    record.ingest(event);
    pin = record.ingest({ t: "hotkey", id: "handoff", ts: Date.now() });
  }
  if (!pin) throw Error("Could not pin source");
  if (process.argv[3] && !record.search(process.argv[3]).length)
    throw Error("Expected text missing (" + pin.via + ", " + pin.text?.length + " chars)");
  if (record.search("HiddenCanary").length) throw Error("Password control leaked");
  console.log({
    via: pin.via,
    characters: pin.text?.length ?? 0,
    selection: !!pin.selection,
    page: !!pin.focus.url,
    pinned: pin.id === record.pinned()?.id,
    ms: Date.now() - started,
  });
} finally {
  watcher.pause();
  reader.close();
  record.close();
}
