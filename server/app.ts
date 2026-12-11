import express, { type Express } from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { createApiRouter } from "./routes/api.routes.js";
import type { DataIssue, UsageRow } from "./types.js";

/**
 * Build the Express app. Locally, pass `staticDir` to also serve the built client.
 * On Vercel the client is served from `public/` by the CDN, so no static handling is needed.
 */
export function createApp(rows: readonly UsageRow[], issues: readonly DataIssue[], staticDir?: string): Express {
  const app = express();

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });
  app.use("/api", createApiRouter(rows, issues));
  app.use("/api", (_request, response) => {
    response.status(404).json({ error: "API route not found" });
  });

  if (staticDir && existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.use((request, response, next) => {
      if (request.method !== "GET" || request.path.startsWith("/api/")) {
        next();
        return;
      }
      response.sendFile(path.join(staticDir, "index.html"));
    });
  }

  return app;
}
