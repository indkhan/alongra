// Experiment: toolchains in an agent session (PowerShell, Python, Node, git), plus what the agent can reach.
// Usage: node exp-tools.mjs <helper.exe>
import { up, down } from './session.mjs';
import * as mxc from './mxc.mjs';
import net from 'node:net';
const [helperExe] = process.argv.slice(2);
const s = await up({ helperExe, port: 47104 });
const ps = (code) => { const r = mxc.execPs(s.id, s.shared, code); return `[${r.ms}ms] ` + (r.out + r.err).trim().replace(/\s+/g, ' ').slice(0, 400); };
try {
  console.log('whoami      ', ps('whoami; $PSVersionTable.PSVersion.ToString()'));
  console.log('PATH tools  ', ps('foreach($t in "python","py","node","npm","git","winget","pwsh","ffmpeg","code"){ $c=Get-Command $t -EA 0; "$t=" + $(if($c){$c.Source}else{"-"}) }'));
  console.log('python run  ', ps('$p=(Get-Command python -EA 0).Source; if($p){ & python -c "import sys;print(sys.version.split()[0])" } else {"no python"}'));
  console.log('node run    ', ps('$n=(Get-Command node -EA 0).Source; if($n){ & node -e "console.log(process.version)" } else {"no node"}'));
  console.log('ps compute  ', ps('1..200000 | Measure-Object -Sum | % Sum'));
  console.log('net out     ', ps('try{ (Invoke-WebRequest https://example.com -UseBasicParsing -TimeoutSec 10).StatusCode }catch{ "fail: " + $_.Exception.Message }'));
  console.log('write repo  ', ps('try{ Set-Content C:\\codebases\\alongra\\spikes\\03-agent-windows-session\\__probe.txt x; Remove-Item C:\\codebases\\alongra\\spikes\\03-agent-windows-session\\__probe.txt; "WRITABLE" }catch{ "denied" }'));
  console.log('read owner  ', ps('try{ (Get-ChildItem C:\\Users\\mgsuk\\Documents -EA Stop).Count }catch{ "denied" }'));
  // host-side loopback listener: can the agent reach the owner's localhost?
  const srv = net.createServer((c) => { c.end('hello-from-owner\n'); }).listen(47199, '127.0.0.1');
  console.log('agent->owner loopback', ps('try{ $c=New-Object Net.Sockets.TcpClient("127.0.0.1",47199); $r=New-Object IO.StreamReader($c.GetStream()); $r.ReadLine() }catch{ "blocked: " + $_.Exception.Message }'));
  srv.close();
  // helper token check: connection without token must fail
  const bad = net.createConnection({ host: '127.0.0.1', port: 47104 }); let got = '';
  bad.on('data', (d) => got += d); bad.write('wrongtoken\n'); await new Promise((r) => setTimeout(r, 500)); bad.destroy();
  console.log('helper wrong token ->', got.trim());
} finally { console.log('down', await down(s)); }
