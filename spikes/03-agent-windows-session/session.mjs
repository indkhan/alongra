// Bring up an agent Windows session with the helper running inside, and tear it down.
import * as mxc from './mxc.mjs';
import { waitFor } from './client.mjs';
import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

export async function up({ helperExe, port }) {
  const t0 = performance.now();
  const p = mxc.provision();
  const id = p.sandboxId, shared = p.metadata.ephemeralWorkspacePath, user = p.metadata.agentUserName;
  const s = mxc.start(id);
  const exe = join(shared, 'helper.exe');
  copyFileSync(helperExe, exe);
  const token = randomBytes(16).toString('hex');
  const child = mxc.spawnExec(id, `"${exe}" ${port} ${token}`);
  const c = await waitFor(port, token);
  const total = Math.round(performance.now() - t0);
  return { id, shared, user, port, token, c, child, times: { provision: p.ms, start: s.ms, toHelperReady: total } };
}

export async function down(sess) {
  try { await Promise.race([sess.c.req({ op: 'exit' }), new Promise((r) => setTimeout(r, 2000))]); } catch {}
  try { sess.c.close(); } catch {}
  try { sess.child.kill(); } catch {}
  const st = mxc.stop(sess.id);
  const dp = mxc.deprovision(sess.id);
  return { stop: st.ms, deprovision: dp.ms };
}
