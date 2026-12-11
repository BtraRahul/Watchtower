# Watchtower project progress

This file records completed work and verification. A checked item means the stated work was completed; it does not imply later dashboard stages are finished.

## 2026-12-11 — Project plan and scope

1. Reviewed the SafeAI take-home execution plan and local project notes.
2. Selected Watchtower as the project name. The product goal is a quick daily view of service health, usage, and cost for an operations lead.
3. Confirmed one root package, separate `client/` and `server/` folders, React/TypeScript/Vite/Tailwind, Express/tsx, Zod, Recharts, Vitest, and ShadCN for future UI components.

## 2026-12-11 — Application skeleton

1. Inspected the workspace. The provided dataset was initially at the root as `service-usage.json`; there was no working app skeleton.
2. Added the root `package.json`, lockfile, TypeScript configuration, `.gitignore`, ShadCN configuration, React placeholder client, and Express server.
3. Copied the raw dataset unchanged to `data/service-usage.json`. A byte comparison with the original succeeded.
4. Configured `npm start` to build the client and run Express on port 3000 with tsx. Configured `npm test` as `vitest run`.
5. Installed dependencies. The final `npm start` built the client and printed `Watchtower listening on http://localhost:3000`. The root URL returned HTTP 200 and `/api/health` returned HTTP 200 with `{"ok":true}`.

## 2026-12-11 — Git and publication

1. Initialized Git with the `main` branch.
2. Added a README and renamed visible app references from ServicePulse to Watchtower.
3. Excluded the duplicate root dataset and local planning notes from the public commit.
4. Created first commit `b11c9fd` (`Initialize Watchtower app skeleton`).
5. Created and pushed the public repository: https://github.com/BtraRahul/Watchtower. Verified its visibility is `PUBLIC` and `main` tracks `origin/main`.

## 2026-12-11 — Data cleaning

1. Added `server/services/data.service.ts` with pure `cleanUsage(raw)`, returning `{ rows, issues }`.
2. Added Zod validation for calendar dates, required fields, non-negative integer counts, and `errors <= requests`. Invalid records are quarantined.
3. Normalized service names, dropped exact duplicates, and resolved conflicting service/day rows against uncontested days for that service. The rejected record is quarantined without relabeling.
4. Set negative costs to null and flagged them; kept null p95 values and flagged them; sorted output by date and service; reported missing service/day pairs.
5. Added `tests/clean.test.ts` for the real dataset, invalid rows, normalization/duplicates/completeness, and conflict resolution independent of row order. Added Vite client type declarations and updated the README.
6. `npm test`: 1 test file passed, 4 tests passed. `tsc --noEmit`: passed.
7. Real dataset result: 241 raw records, 239 cleaned rows, 7 issues:
   - Oct 5: media-resize null p95, kept null.
   - Oct 9: search negative cost of −130.28 USD, set to null.
   - Oct 12: payments-api exact duplicate, one copy dropped.
   - Oct 15: auth-api null p95, kept null.
   - Oct 19: conflicting `Payments-API` row quarantined; normal payments-api row kept.
   - Oct 19: web-gateway record missing, reported without inventing data.
   - Oct 25: ledger row appeared after Oct 26 rows, fixed by sorting.

## Data-cleaning prompt checklist

Function contract: `server/services/data.service.ts` exports pure `cleanUsage(raw)` returning `{ rows, issues }`; every issue has `{ type, date, service, action, detail }`.

1. [x] Validate each row with Zod: YYYY-MM-DD calendar date, non-negative integer requests and errors, and `errors <= requests`; quarantine failures.
2. [x] Normalize service names by trimming and lowercasing.
3. [x] Drop exact duplicates for the same date and service when all fields match.
4. [x] For conflicting date/service rows, retain the one closer to that service's normal range from uncontested days and quarantine the other without merging or relabeling.
5. [x] Set negative `cost_usd` to null and flag it as invalid; do not take its absolute value or describe it as a refund.
6. [x] Keep null `p95_ms` as null and flag it.
7. [x] Sort rows by date, then service; report source rows that move backward in date.
8. [x] Report every missing service/date pair across the observed date range and services.

Acceptance checks on `data/service-usage.json`:

- [x] Duplicate: payments-api, 2026-10-12.
- [x] Conflict: `Payments-API`, 2026-10-19, quarantined; the normal payments-api row remains unchanged.
- [x] Missing: web-gateway, 2026-10-19; no inferred replacement.
- [x] Negative cost: search, 2026-10-09, −130.28 USD; cleaned value is null.
- [x] Null p95: media-resize, 2026-10-05, and auth-api, 2026-10-15.
- [x] Out of order: ledger, 2026-10-25; sorted in output.
- [x] `tests/clean.test.ts` covers the cleaner, and `npm test` passes.

Remaining project work after the cleaning phase: data API routes, analytics, and dashboard.

## 2026-12-11 — Progress tracking workflow

1. Updated `AGENTS.md` to require completing each authorized step in a step-by-step prompt and marking its numbered rules and acceptance criteria done, pending, or blocked in the final response.
2. Created this progress file to record completed steps, changed files, verification results, and remaining work. Updated `.gitignore` so both this file and `AGENTS.md` can be included in future commits.
3. Checked the working tree and confirmed both files are visible to Git. No code tests were run for this documentation-only change.

## 2026-12-11 — Analytics phase

1. Added `server/types.ts` for shared cleaned-row, issue, filter, totals, latency, service summary, and daily point types. Updated the cleaner to import those types.
2. Added pure `server/services/analytics.service.ts` with filtering, weighted totals, mean daily p95, equal-length previous-period totals, service summaries, and daily points. No file or network I/O occurs in these functions.
3. Added `tests/metrics.test.ts` with a hand-built two-row weighting case, null p95 case, valid-cost case, date-filter/previous-period case, and service/day ordering case. Updated the README with metric definitions.
4. `npm test`: 2 test files passed, 9 tests passed. `tsc --noEmit`: passed.

### Analytics prompt checklist

- [x] `filterRows(rows, { service?, startDate?, endDate? })`: service and inclusive date filtering.
- [x] `totals(rows)`: requests, errors, request-weighted error rate, valid cost, and cost per 1,000 requests.
- [x] `latency(rows)`: mean of valid daily p95 values, labelled "mean daily p95"; nulls excluded.
- [x] `previousPeriod(rows, range)`: totals for the immediately preceding period with the same inclusive number of days.
- [x] `perService(rows)`: one row per observed service, worst error rate first.
- [x] `dailySeries(rows)`: one point per observed day; null p95 remains null when that day has no valid latency.
- [x] Pure functions, no I/O, shared types in `server/types.ts`.
- [x] Hand-built two-row test proves weighting by requests (1.9%, not 5.5%).
- [x] Test proves null p95 is excluded and an all-null day remains null.
- [x] Ran `npm test` and recorded its result above.

Remaining work after this phase: data API routes, dashboard, and later end-to-end verification.
