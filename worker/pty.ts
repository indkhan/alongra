import { spawn } from "node-pty";
import { stripVTControlCharacters } from "node:util";
import { redact } from "./privacy.js";
// ConPTY's native worker can keep a MessagePort open after the shell exits.
// Own it in a short-lived process with a dedicated IPC channel.
process.once("message", ({ ps, command, cwd }: { ps: string; command: string; cwd: string }) => {
  const shell = spawn(ps, ["-NoProfile", "-NonInteractive", "-EncodedCommand", command], {
    cwd,
    cols: 120,
    rows: 30,
  });
  let output = "";
  const kill = () => {
    shell.kill();
    setTimeout(() => process.exit(1), 1000);
  };
  process.once("disconnect", kill);
  process.once("message", kill);
  shell.onData((data) => {
    output = (output + stripVTControlCharacters(data)).slice(-16000);
    if (process.connected) process.send?.({ output: redact(output) });
  });
  shell.onExit(({ exitCode }) => {
    if (process.connected) process.send?.({ output: redact(output), code: exitCode }, () => process.exit(0));
    else process.exit(1);
  });
});
