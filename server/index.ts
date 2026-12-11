import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { issues, rows } from "./data.js";

const port = Number(process.env.PORT ?? 3000);
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(currentDir, "../public");

createApp(rows, issues, publicDir).listen(port, "0.0.0.0", () => {
  console.log(`Watchtower listening on http://localhost:${port}`);
});
