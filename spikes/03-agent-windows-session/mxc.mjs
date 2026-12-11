// Thin wrapper over the signed wxc-exec.exe from @microsoft/mxc-sdk@1.2.0.
// The SDK's own runInContainer needs Node >= 24 for native stdio; provision/start/stop
// work through its FFI on Node 22, but exec does not. Spawning wxc-exec works on any Node.
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const WXC = process.env.WXC_EXEC ?? 'wxc-exec.exe';
const dir = mkdtempSync(join(tmpdir(), 'mxc-'));
let n = 0;
function cfg(obj) { const p = join(dir, `c${n++}.json`); writeFileSync(p, JSON.stringify({ version: '1.0.0', ...obj })); return p; }
function call(op, obj, id) {
  const args = [cfg(obj), '--operation', op]; if (id) args.push('--container-id', id);
  const t = performance.now();
  const r = spawnSync(WXC, args, { encoding: 'utf8' });
  const ms = Math.round(performance.now() - t);
  return { ms, stdout: r.stdout, stderr: r.stderr, status: r.status };
}
function parse(r, op) {
  const line = r.stdout.trim().split('\n').pop();
  const j = JSON.parse(line || '{}');
  if (j.error) throw new Error(`${op}: ${j.error.message}`);
  return { ...j.result, ms: r.ms };
}
export function provision() {
  return parse(call('provision', { containment: 'isolation_session', network: { egress: { default: 'allow' }, ingress: { default: 'allow', hostLoopback: 'allow' } } }), 'provision');
}
export const start = (id) => parse(call('start', {}, id), 'start');
export const stop = (id) => parse(call('stop', {}, id), 'stop');
export const deprovision = (id) => parse(call('deprovision', {}, id), 'deprovision');
// Run a command to completion and capture its output.
export function exec(id, commandLine, timeout = 60000) {
  const r = call('exec', { process: { commandLine, timeout } }, id);
  return { ms: r.ms, out: r.stdout, err: r.stderr, status: r.status };
}
// Start a long-running command (the helper) and leave it running.
export function spawnExec(id, commandLine) {
  const p = cfg({ process: { commandLine } });
  return spawn(WXC, [p, '--operation', 'exec', '--container-id', id], { stdio: 'ignore', detached: false });
}
// Run a PowerShell script inside the session. The script is written to the
// shared workspace (owner and agent can both read/write it), which avoids quoting.
export function execPs(id, shared, script, timeout = 120000) {
  const p = join(shared, `s${process.pid}_${n++}.ps1`);
  writeFileSync(p, '\ufeff' + script);
  return exec(id, `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${p}"`, timeout);
}
