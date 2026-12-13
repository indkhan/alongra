import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { blocked, type Policy } from "./privacy.js";
import type { Step } from "./jobs.js";
import koffi from "koffi";
const invoke = promisify(execFile);
const script = String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$q=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:ALONGRA_ACTION))|ConvertFrom-Json
$p=Get-Process -Id $q.pid
if($p.MainWindowTitle -cne $q.title -or $p.MainWindowHandle -eq 0 -or ($p.ProcessName+'.exe') -ine $q.app){throw 'Window changed'}
$root=[Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
function Find-ControlByName([string]$name){
 $filter=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty,$name)
 $root.FindAll([Windows.Automation.TreeScope]::Descendants,$filter)
}
$controls=@(Find-ControlByName $q.control)
if($controls.Count -ne 1 -or $controls[0].Current.IsPassword -or $controls[0].Current.IsOffscreen){throw 'Ambiguous'}
if(@(Find-ControlByName $q.check).Count){throw 'Already present'}
$pattern=$controls[0].GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern)
Start-Sleep -Milliseconds 1200
$p.Refresh()
if($p.MainWindowTitle -cne $q.title -or $controls[0].Current.Name -cne $q.control){throw 'Interrupted'}
$pattern.Invoke()
for($n=0;$n -lt 12;$n++){
 if(@(Find-ControlByName $q.check).Count){Write-Output 'verified';exit 0}
 Start-Sleep -Milliseconds 200
}
`;
export async function borrow(s: Step, signal: AbortSignal, policy: Policy) {
  const [pid, app, ...rest] = s.target.split("|"),
    title = rest.join("|");
  if (
    !app ||
    !title ||
    !Number.isSafeInteger(Number(pid)) ||
    !s.value ||
    !s.check ||
    blocked({ app, title, pid: Number(pid) }, policy)
  )
    throw Error("Invalid target");
  const data = { pid: Number(pid), app, title, control: s.value, check: s.check };
  const last = koffi.load("user32.dll").func("bool __stdcall GetLastInputInfo(void *info)");
  const b = Buffer.alloc(8);
  b.writeUInt32LE(8);
  const read = () => (last(b) ? b.readUInt32LE(4) : null);
  const initial = read();
  if (initial === null) throw Error("Cannot monitor input");
  const stop = new AbortController();
  const timer = setInterval(() => {
    if (read() !== initial) stop.abort();
  }, 20);
  try {
    const { stdout } = await invoke("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      signal: AbortSignal.any([signal, stop.signal]),
      timeout: 14000,
      env: { ...process.env, ALONGRA_ACTION: Buffer.from(JSON.stringify(data)).toString("base64") },
    });
    return { verified: stdout.trim() === "verified", evidence: "Checked " + app + " for " + s.check };
  } finally {
    clearInterval(timer);
  }
}
