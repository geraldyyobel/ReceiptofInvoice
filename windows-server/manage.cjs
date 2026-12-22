const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const action = process.argv[2];
const root = path.resolve(__dirname, "..");
process.chdir(root);
const env = process.env;
const requireOk = (ok, message) => { if (!ok) throw Error(message); };
function task(command) {
  return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "$ErrorActionPreference='Stop'\n$name='BCU-ROI'\n" + command], {
    encoding: "utf8", env: { ...env, ROI_NODE: process.execPath, ROI_ROOT: root },
  }).trim();
}
const state = () => task(String.raw`
  $t = Get-ScheduledTask -TaskName $name -TaskPath '\'
  if ($t.Actions.WorkingDirectory -ne $env:ROI_ROOT -or $t.Actions.Arguments -ne 'windows-server/manage.cjs serve') { throw 'Task milik instalasi lain' }
  $t.State.ToString()`);
function install() {
  task(String.raw`
    if (Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue) { throw 'Task BCU-ROI sudah ada' }
    if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')) { throw 'Jalankan sebagai Administrator' }`);
  for (const cmd of ["npm.cmd ci --include=dev", "npm.cmd run db:prepare", "npm.cmd run build", "npm.cmd run browser:install"]) {
    console.log(cmd);
    execFileSync("cmd.exe", ["/d", "/c", cmd], {stdio:"inherit"});
  }
  task(String.raw`
    $a = New-ScheduledTaskAction -Execute $env:ROI_NODE -Argument 'windows-server/manage.cjs serve' -WorkingDirectory $env:ROI_ROOT
    $s = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
    $p = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount
    Register-ScheduledTask -TaskName $name -Action $a -Principal $p -Trigger (New-ScheduledTaskTrigger -AtStartup) -Settings $s | Out-Null`);
  console.log("Task BCU-ROI terpasang. Pastikan data siap sebelum START-SERVER.cmd.");
}
async function main() {
  if (action === "stop") return stop();
  requireOk(fs.existsSync(".env"), "Siapkan .env sesuai panduan Windows Server.");
  process.loadEnvFile(".env");
  requireOk(env.NODE_ENV === "production" && env.DATABASE_PROVIDER === "postgresql" &&
    /^postgres(ql)?:\/\//.test(env.DATABASE_URL || "") && !env.LOCAL_POSTGRES_DIR,
    "Khusus server produksi dengan PostgreSQL sebagai layanan. Periksa panduan.");
  requireOk(/^https:\/\/[^/,\s]+$/.test(env.APP_ORIGIN || "") && env.TRUST_PROXY === "1",
    "Gunakan APP_ORIGIN HTTPS dan satu reverse proxy lokal.");
  requireOk(/^[a-f0-9]{64}$/i.test(env.ENCRYPTION_KEY || "") && env.SESSION_SECRET?.length >= 48 &&
    !env.SESSION_SECRET.startsWith("REPLACE"), "Periksa kunci enkripsi dan rahasia sesi.");
  const port = Number(env.PORT);
  requireOk(Number.isInteger(port) && port > 0 && port <= 65535, "PORT tidak valid.");
  env.PLAYWRIGHT_BROWSERS_PATH = path.join(root, "node_modules", ".roi-browsers");
  env.ROI_LISTEN_HOST = "127.0.0.1";
  if (action === "install") return install();
  if (action === "serve") return import("../scripts/start-app.js");
  const healthy = async () => {
    try {
      const r = await fetch("http://127.0.0.1:" + port + "/api/health", {signal: AbortSignal.timeout(2500), redirect:"error"});
      return r.ok && (await r.json()).ok === true;
    } catch { return false; }
  };
  if (action === "backup") {
    requireOk(state() === "Ready" && !(await healthy()), "Hentikan ROI dulu atau gunakan Backup sekarang di admin.");
    const {db} = await import("../server/core.js");
    try {
      const {createBackup} = await import("../server/backup.js");
      const b = await createBackup({admin:{email:"Windows Server"}, ip:"127.0.0.1"});
      console.log("Backup selesai:", path.resolve(env.DATA_DIR || "data", b.filename));
    } finally { await db.$disconnect(); }
    return;
  }
  if (action === "restart") await stop();
  const current = state();
  console.log("BCU-ROI:", current);
  if (action === "status") {
    requireOk(current === "Running" && await healthy(), "Task atau koneksi database belum siap.");
  } else {
    requireOk(["start","restart"].includes(action), "Perintah tidak dikenal.");
    if (current !== "Running") {
      requireOk(!(await healthy()), "Sudah ada server lain di port ini.");
      task(String.raw`Start-ScheduledTask -TaskName $name -TaskPath '\'`);
    }
    const until = Date.now() + 210000;
    while (!(await healthy())) {
      requireOk(Date.now() < until, "Periksa PostgreSQL dan Task Scheduler.");
      await wait(1500);
    }
    requireOk(state() === "Running", "Task BCU-ROI tidak berjalan.");
  }
  console.log("API dan database siap. Periksa juga akses HTTPS:", env.APP_ORIGIN);
}
async function stop() {
  if (state() === "Running") {
    task(String.raw`Stop-ScheduledTask -TaskName $name -TaskPath '\'`);
    for (let i=0; i<30 && state()==="Running"; i++) await wait(500);
  }
  requireOk(state() !== "Running", "Task belum berhenti.");
  console.log("Task ROI berhenti. Startup otomatis tetap aktif.");
}
main().catch(error => {
  console.error(error.name === "Error" && !error.code && !error.cmd ? error.message : "Operasi gagal. Periksa konfigurasi, izin dan Task Scheduler.");
  process.exit(1);
});
