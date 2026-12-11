// Vercel entry point (zero-config Express): exports the app without listening.
// Vercel only detects an entry file that imports express itself, so the shared app is mounted here.
// The built client in public/ is served by Vercel's CDN; "/" is rewritten to /index.html in vercel.json,
// with a redirect here as a fallback. Local development uses server/index.ts via `npm start`.
import express from "express";
import { createApp } from "./server/app.js";
import { issues, rows } from "./server/data.js";

const app = express();
app.get("/", (_request, response) => {
  response.redirect("/index.html");
});
app.use(createApp(rows, issues));

export default app;
