# Watchtower

Watchtower is an operations dashboard in progress for a quick daily review of service health, usage, and cost.

## Current status

This repository contains the initial application skeleton: a React placeholder page, an Express server, and the provided usage dataset. Dashboard metrics and data processing are not implemented yet.

## Run locally

Requires Node.js and npm.

```sh
npm install
npm start
```

Open http://localhost:3000. `GET /api/health` returns `{"ok":true}`.

`npm test` is configured to run Vitest; test cases will be added with the data processing logic.

## Structure

- `client/` — Vite, React, TypeScript, and Tailwind frontend
- `server/` — Express API and static file server, run through tsx
- `data/service-usage.json` — original provided dataset, kept unchanged
- `tests/` — reserved for data handling and API tests

The project uses one root `package.json`. ShadCN configuration is present for future UI components.
