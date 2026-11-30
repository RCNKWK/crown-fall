import { existsSync } from "node:fs";
import { createGameServer } from "./rooms.ts";
import { NakaAdapter } from "./platform.ts";
if (existsSync(".env")) process.loadEnvFile(".env");
const port = Number(process.env.PORT ?? 2568);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid PORT");
const naka = process.env.PLATFORM === "naka";
let platform: NakaAdapter | undefined;
if (naka) {
  if (!process.env.NAKA_API_URL || !process.env.NAKA_SERVER_KEY)
    throw Error("Set NAKA_API_URL and NAKA_SERVER_KEY for platform mode");
  platform = new NakaAdapter({
    url: process.env.NAKA_API_URL,
    key: process.env.NAKA_SERVER_KEY,
    file: process.env.NAKA_PENDING_FILE ?? ".data/pending-results.json",
  });
  await platform.flush();
}
const origins = (process.env.ALLOWED_ORIGINS ?? "").split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (naka && !origins.length) {
  const renderUrl = URL.parse(process.env.RENDER_EXTERNAL_URL ?? "");
  if (renderUrl?.protocol !== "https:")
    throw Error("Set ALLOWED_ORIGINS to the game client origin");
  origins.push(renderUrl.origin);
}
const server = await createGameServer({
  port,
  host: process.env.HOST ?? "0.0.0.0",
  platform,
  origins,
});
console.log(
  `Crownfall: http://localhost:${server.port} · ${naka ? "NAKALITE" : "local"} mode`,
);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  const force = setTimeout(() => process.exit(1), 12000);
  await server.close();
  await platform?.flush();
  clearTimeout(force);
  process.exit(0);
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
