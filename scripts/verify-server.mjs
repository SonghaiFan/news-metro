import { spawn } from "node:child_process";

const port = 18787;
const baseUrl = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [
  "node_modules/next/dist/bin/next",
  "start",
  "-H",
  "127.0.0.1",
  "-p",
  String(port),
], {
  env: {
    ...process.env,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY ?? "verification-only",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
server.stdout.on("data", (chunk) => { output += chunk; });
server.stderr.on("data", (chunk) => { output += chunk; });

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error(`Server did not become healthy.\n${output}`);
}

try {
  await waitForServer();
  const [home, health] = await Promise.all([
    fetch(`${baseUrl}/`),
    fetch(`${baseUrl}/health`),
  ]);
  const html = await home.text();
  const assetPath = html.match(/(?:src|href)="([^"]*\/_next\/static\/[^"]+)"/)?.[1];
  if (!home.ok || !html.includes("<title>News Metro</title>")) throw new Error("Production frontend was not served.");
  if (!assetPath || !(await fetch(`${baseUrl}${assetPath}`).then((response) => response.ok))) throw new Error("Production assets were not served.");
  if (!health.ok || (await health.json()).status !== "ok") throw new Error("Health endpoint was not ready.");
  console.log("Verified the Next.js frontend, health endpoint, and production assets.");
} finally {
  server.kill("SIGTERM");
}
