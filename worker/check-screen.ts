import { spawn } from "node:child_process";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { borrow } from "./screen.js";
import { settings } from "./privacy.js";
const title = "Alongra test " + randomUUID();
const fixture = spawn(
  "powershell.exe",
  [
    "-WindowStyle",
    "Hidden",
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    `
Add-Type -AssemblyName PresentationFramework
$form=New-Object Windows.Window
$form.Width=350;$form.Height=140;$form.Title='${title}'
$button=New-Object Windows.Controls.Button
$button.Content='Verify test'

$button.add_Click({$button.Content='Test finished'})
$form.Content=$button
$form.add_ContentRendered({[Console]::WriteLine('ready')})
[void]$form.ShowDialog()
`,
  ],
  { windowsHide: false, stdio: ["ignore", "pipe", "ignore"] },
);
try {
  const signal = AbortSignal.timeout(20000);
  await once(fixture.stdout, "data", { signal });
  const step = {
    kind: "host-screen" as const,
    target: fixture.pid + "|powershell.exe|" + title,
    value: "Verify test",
    check: "Test finished",
  };
  const policy = settings.parse({});
  await assert.rejects(borrow({ ...step, target: step.target + " wrong" }, signal, policy));
  assert.ok((await borrow(step, signal, policy)).verified);
  await assert.rejects(borrow(step, signal, policy));
  console.log("Verified exact host control and rejection of changed target and duplicate invocation");
} finally {
  fixture.kill();
}
