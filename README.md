# Watchtower

Watchtower is an operations dashboard in progress for a quick daily review of service health, usage, and cost.

## Current status

This repository contains a React placeholder page, an Express server, the provided usage dataset, tested data cleaning, and pure analytics functions. Data API routes and the dashboard are not implemented yet.

## Run locally

Requires Node.js and npm.

```sh
npm install
npm start
```

Open http://localhost:3000. `GET /api/health` returns `{"ok":true}`.

`npm test` runs the data-cleaning and analytics tests with Vitest.

## Structure

- `client/` — Vite, React, TypeScript, and Tailwind frontend
- `server/` — Express API and static file server, run through tsx
- `data/service-usage.json` — original provided dataset, kept unchanged
- `tests/` — reserved for data handling and API tests

The project uses one root `package.json`. ShadCN configuration is present for future UI components.

## Data handling

`cleanUsage(raw)` validates records with Zod, normalizes service names, removes identical duplicates, and resolves conflicting service/day records against each service's uncontested days. It quarantines invalid and rejected records in the returned `issues` list. Negative costs become `null` with an issue; null latency remains null. The function sorts records and reports missing service/day pairs. It does not alter the source JSON.

In the supplied dataset, the October 19 `Payments-API` record has 588,035 requests and conflicts with the normal payments record of 95,398 requests. Its values resemble `web-gateway`, but the cleaner quarantines it without relabeling it or claiming the traffic was real. The missing `web-gateway` day is reported separately.

## Analytics definitions

`server/services/analytics.service.ts` takes cleaned rows and provides filtering, totals, the preceding equal-length period, service comparisons, and daily points. Overall error rate is total errors divided by total requests. Latency is labelled **mean daily p95**: the arithmetic mean of available daily p95 values, not a request-level p95. Null latency values are excluded and produce a null result when none are available.

Cost sums valid values only. Cost per 1,000 requests divides valid cost by requests from records with valid cost, so a record with unknown cost does not lower the reported rate. Rates with a zero denominator are null. Date filters include both endpoints; daily points represent dates with observed records.
