import { apps } from "./mcp.js";
import { sync, notifications } from "./accounts.js";
import { FocusRecord } from "./record.js";

const signal = AbortSignal.timeout(180000);
const reader = await apps(signal);
const record = new FocusRecord(":memory:");
try {
  for (const name of ["Gmail", "Sent", "Calendar", "Notion", "GitHub", "Notifications"] as const) {
    try {
      const result =
        name === "Notifications"
          ? await notifications(record, signal)
          : await sync(record, reader, name === "Sent" ? "Gmail" : name, signal, {
              count: 2,
              sent: name === "Sent",
            });
      console.log(name, { scanned: result.scanned, added: result.added, failed: result.failed });
      if (result.failed) process.exitCode = 1;
    } catch (error) {
      console.error(name, "read failed", error instanceof Error ? error.name : "");
      process.exitCode = 1;
    }
  }
  console.log("Distinct local items", record.corpus().latest().length);
} finally {
  reader.close();
  record.close();
}
