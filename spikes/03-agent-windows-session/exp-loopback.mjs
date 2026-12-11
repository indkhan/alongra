// Experiment: is localhost shared between owner session and agent session, in both directions?
import { up, down } from './session.mjs';
import * as mxc from './mxc.mjs';
import net from 'node:net';
const s = await up({ helperExe: process.argv[2], port: 47105 });
const ps = (c) => { const r = mxc.execPs(s.id, s.shared, c); return (r.out + r.err).trim().replace(/\s+/g, ' ').slice(0, 200); };
try {
  for (const host of ['127.0.0.1', '0.0.0.0']) {
    const srv = net.createServer((c) => c.end('hello\n'));
    await new Promise((r) => srv.listen(47198, host, r));
    console.log(`owner listens ${host}; agent connects 127.0.0.1:`, ps('try{ $c=New-Object Net.Sockets.TcpClient("127.0.0.1",47198); (New-Object IO.StreamReader($c.GetStream())).ReadLine() }catch{ "refused" }'));
    srv.close(); await new Promise((r) => setTimeout(r, 300));
  }
  console.log('owner -> agent helper (127.0.0.1:47105) ping works: yes (the helper client itself)');
} finally { console.log('down', await down(s)); }
