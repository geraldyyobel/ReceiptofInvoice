import "dotenv/config";
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { setTimeout as wait } from "node:timers/promises";

const port = Number(process.env.PORT) || 3000;
const url = `http://localhost:${port}/`;
const local = `http://127.0.0.1:${port}/`;

function portInUse() {
  return new Promise((resolve, reject) => {
    const socket = createConnection(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", (err) =>
      err.code === "ECONNREFUSED" ? resolve(false) : reject(err),
    );
  });
}

async function ready() {
  try {
    const options = { signal: AbortSignal.timeout(3000), redirect: "error" };
    const page = await fetch(local, options);
    if (!page.ok || !(await page.text()).includes("Receipt of Invoice")) return false;
    const health = await fetch(local + "api/health", options);
    return health.ok && (await health.json()).ok === true;
  } catch {
    return false;
  }
}

async function launch() {
  const existing = await portInUse();
  if (!existing) {
    console.log("Menjalankan ROI dan memeriksa PostgreSQL. Tekan Ctrl+C untuk berhenti.");
    await import("./start-app.js");
  }
  const deadline = Date.now() + 15000;
  do {
    if (await ready()) {
      console.log(existing ? "ROI sudah berjalan." : "ROI siap digunakan.", url);
      if (!process.argv.includes("--no-browser")) {
        spawn("explorer.exe", [url], { stdio: "ignore" })
          .on("error", () => console.log("Buka alamat di atas secara manual."))
          .unref();
      }
      return;
    }
    await wait(500);
  } while (Date.now() < deadline);
  console.error(`ROI belum siap. Periksa port ${port}, PostgreSQL dan /api/health.`);
  process.exit(1);
}

await launch();
