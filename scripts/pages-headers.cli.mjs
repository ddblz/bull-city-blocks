// Deploy workflow step: writes apps/web/dist/_headers for the game server at SERVER_URL.
// Usage: SERVER_URL=https://api.example.com node scripts/pages-headers.cli.mjs
import { writeFileSync } from "node:fs";
import { pagesHeaders } from "./pages-headers.ts";

try {
  writeFileSync("apps/web/dist/_headers", pagesHeaders(process.env.SERVER_URL ?? ""));
  console.log("wrote apps/web/dist/_headers");
} catch (error) {
  console.log(`::error::${error.message}`);
  process.exit(1);
}
