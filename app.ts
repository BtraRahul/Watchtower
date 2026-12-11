// Vercel entry point (zero-config Express): exports the app without listening.
// Vercel only detects an entry file that imports express itself, so the shared app is mounted here.
// Local development uses server/index.ts via `npm start`.
import express from "express";
import { createApp } from "./server/app.js";
import { issues, rows } from "./server/data.js";

const app = express();
app.use(createApp(rows, issues));

export default app;
