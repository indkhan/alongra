import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

if (process.platform !== "win32" || process.arch !== "x64") throw Error("Build on Windows x64");
const run = (exe, args, options = {}) =>
  execFileSync(exe, args, { windowsHide: true, encoding: "utf8", ...options });
const parent = join(process.env.LOCALAPPDATA, "Programs", "Alongra");
mkdirSync(parent, { recursive: true });
const out = mkdtempSync(join(parent, "win-x64-"));
const copy = (from, to = from) => cpSync(from, join(out, to), { recursive: true, dereference: true });
const deps = run(process.execPath, [process.env.npm_execpath, "ls", "--all", "--omit=dev", "--parseable"]);
for (const path of deps.trim().split(/\r?\n/)) {
  const name = relative(process.cwd(), path);
  if (!name) continue;
  if (!name.startsWith("node_modules\\")) throw Error("Unexpected dependency " + name);
  copy(path, name);
}
copy(process.execPath, "runtime/node.exe");
const license = join(dirname(process.execPath), "LICENSE");
if (existsSync(license)) copy(license, "runtime/LICENSE");
copy("node_modules/electron");
copy(dirname(dirname(process.env.npm_execpath)), "runtime/node_modules/npm");
copy("sensor/target/release/alongra-sensor.exe", "sensor/target/debug/alongra-sensor.exe");
for (const path of ["dist/alongra-helper.exe", "dist/call-audio.exe", "worker/listen.py", "docs/models.md"])
  copy(path);
for (const file of ["wacli.exe", "LICENSE", "README.md"]) copy("spikes/04-wacli/bin/" + file);
for (const file of readdirSync("desktop")) if (file !== "replay.cjs") copy("desktop/" + file);
for (const file of readdirSync("dist/worker"))
  if (
    existsSync(join("worker", file.slice(0, -3) + ".ts")) &&
    file.endsWith(".js") &&
    !/^(?:replay|check)|\.test\.js$/.test(file)
  )
    copy("dist/worker/" + file);
writeFileSync(join(out, "package.json"), JSON.stringify({ name: "alongra", private: true, type: "module" }));
const exe = join(out, "Alongra.exe");
run(
  join(process.env.SystemRoot, "Microsoft.NET/Framework64/v4.0.30319/csc.exe"),
  ["/nologo", "/target:winexe", "/platform:x64", "/optimize+", "/out:" + exe, resolve("packaging/Launcher.cs")],
  { stdio: "inherit" },
);
run(exe, ["--smoke"], { cwd: parent, timeout: 180000 });
const zip = resolve("dist", "Alongra-" + basename(out) + ".zip");
run("tar.exe", ["-a", "-cf", zip, "-C", out, "."]);
console.log("Windows smoke passed\n" + exe + "\n" + zip);
