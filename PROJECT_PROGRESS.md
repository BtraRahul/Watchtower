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

Reverified on 2026-12-11 after the analytics prompt was repeated: all six functions and shared types remain present; the hand-built weighted-rate and null-p95 tests remain present. `npm test` passed 2 files and 11 tests; `tsc --noEmit` passed. No analytics code changes were needed.

## 2026-12-11 — Dependency and data edge-case follow-up

1. Added `prestart: npm install` so `npm start` installs dependencies before building and serving the app.
2. Replaced every `latest` direct dependency in `package.json` with its installed exact version and synchronized the root lockfile entry.
3. Changed the cleaning schema to accept a null cost as a valid missing value; added a test to ensure the row is retained without an invalid issue.
4. Added real-data error-rate assertions: overall 0.379%, search Oct 17–23 0.841%, and search Oct 24–30 2.695%.
5. Kept ShadCN for the dashboard and documented planned Card, Select, Table, Alert, Badge, and Button components in the README.
6. `npm test`: 2 test files passed, 11 tests passed. `tsc --noEmit`: passed. Confirmed every direct dependency matches the lockfile version.
7. Created a temporary Git snapshot of the current working tree, cloned it into a folder with no `node_modules`, and ran `npm start`. The restricted first attempt blocked esbuild execution (`EPERM`); a new temporary clone run with the required permission completed: 181 packages installed, 0 vulnerabilities, Vite built 16 modules, and Watchtower printed its port 3000 listening message.

### Follow-up prompt checklist

- [x] Add `prestart: npm install`.
- [x] Pin every direct dependency to the exact version in `package-lock.json`.
- [x] Accept null `cost_usd` without quarantining and test it.
- [x] Test the three requested real-data error rates.
- [x] Explain planned ShadCN components.
- [x] Run `npm test` and record its output (2 files, 11 tests passed).
- [x] Verify `npm start` from a temporary fresh clone and record its output (install, build, and server startup succeeded).

## 2026-12-11 — REST API phase

1. Added `server/routes/api.routes.ts` and mounted it under `/api` in `server/index.ts`.
2. The server reads and cleans the JSON once during startup, then passes the cleaned rows and issues into the route factory.
3. Added Zod query validation for optional service and calendar dates. Invalid dates, reversed ranges, and unknown services return HTTP 400 with clear messages.
4. Added routes for services, summary, daily series, data quality, and an empty insights stub. Updated README with the API contract.
5. `npm test`: 2 test files passed, 11 tests passed. `tsc --noEmit`: passed.
6. Curl checks: all five requested endpoints returned HTTP 200. Search Oct 24–30 summary returned 42,156 errors / 1,564,182 requests = 2.6950827972703943%. Search Oct 9 summary returned `cost: null`. Invalid calendar date, reversed range, and unknown service returned HTTP 400.

### REST API prompt checklist

- [x] Clean the data once at startup.
- [x] `GET /api/services`.
- [x] `GET /api/summary` with totals, previous-period totals, and per-service rows.
- [x] `GET /api/series` with daily points.
- [x] `GET /api/data-quality` with cleaning issues.
- [x] `GET /api/insights` returning an empty list for now.
- [x] Accept optional `service`, `startDate`, and `endDate` query parameters.
- [x] Validate query parameters with Zod and return clear HTTP 400 errors for invalid dates, reversed ranges, and unknown services.
- [x] Search Oct 24–30 summary has about 2.70% error rate (42,156 / 1,564,182).
- [x] Invalid −130.28 cost is excluded from totals; search Oct 9 cost is null.
- [x] Curl each endpoint and record the responses.

Remaining work after this phase: dashboard UI, real insight detection, and final integration checks.

## 2026-12-11 — Dashboard phase

1. Replaced the placeholder with the Watchtower dashboard in `client/src/App.tsx`, split into small components, `hooks/useApi.ts`, `lib/format.ts`, and client response types.
2. Applied the supplied light and dark theme tokens, added Tailwind token mappings and base styles, loaded Plus Jakarta Sans and Roboto Mono, and followed the operating system's dark setting without a toggle. Added themed scrollbars using the active palette.
3. Generated ShadCN Card, Select, Table, Alert, Badge, Button, and Collapsible source components. Added the required UI dependencies and pinned their exact installed versions.
4. Added a deterministic seven-day insight comparison behind `/api/insights`, plus per-service daily series and preceding-period service summaries for the dashboard. Search is flagged; reports remains slow but stable.
5. Added insight tests for the default comparison and insufficient coverage. Verified in the browser that the opening view shows search at 0.84% → 2.70%, reports as Slow, stable, and that selecting search updates cards, table, and chart. The dark scrollbar computed colors come from dark theme variables.
6. Final verification: `npm test` passed 3 files and 13 tests; `tsc --noEmit` passed. `PORT=3300 npm start` installed dependencies, built the client, and printed `Watchtower listening on http://localhost:3300`. The browser showed 0.60% overall error rate, one service needing attention, and $0.380 cost per 1k; selecting search showed 2.70%, one service, and $0.500 cost per 1k with a single-service dual-axis chart. All seven data notes expanded correctly. The CSS diff was inspected and is reported to the user.

### Dashboard prompt checklist

- [x] Use ShadCN Card, Select, Table, Alert, Badge, Button, and Collapsible with Recharts.
- [x] Apply supplied root and dark tokens; map success and warning colors; preserve theme and base blocks.
- [x] Follow OS dark mode, load both fonts, and use tabular numerals.
- [x] Default to Oct 24–30 compared with Oct 17–23.
- [x] Header, attention banner, three KPI cards, sortable service-status table, chart, and expandable data notes.
- [x] One-service chart uses separate error-rate and p95 axes with null latency gaps; all-service chart uses per-service error-rate lines.
- [x] Loading skeletons, API error with Retry, and empty-range state.
- [x] Search is flagged on load while reports shows Slow, stable; service selection updates cards, table, and chart.
- [x] Run final `npm start` and document the visible All services and Search views.
- [x] Show the final `styles.css` diff.

## 2026-12-11 — Motion polish

1. Added short staggered entrance animations to the header, attention banner, metric cards, service table, chart, and data notes. Added a subtle lift on metric-card hover and a color transition on service rows.
2. Set Recharts line animation to 650 ms. Respected `prefers-reduced-motion` by disabling entrance, hover, chart, smooth-scroll, and skeleton pulse motion where applicable.
3. `npm run build` passed and `tsc --noEmit` passed. Reloaded the browser and confirmed the overview and filtered Search view render after their entrance transitions.
4. Follow-up: added explicit open and close keyframes for the ShadCN service Select and Data Notes Collapsible, including chevron rotation. The generated Select animation classes were not active in this setup. Motion stays disabled when `prefers-reduced-motion` is set to reduce.
5. Rebuilt and type-checked successfully. Browser inspection confirmed `watchtower-select-open` (0.21 s), `watchtower-notes-open` (0.28 s), and `watchtower-notes-close` (0.20 s) are applied to the actual controls. The overview remained usable after opening and closing them.

## 2026-12-11 — Dashboard accuracy follow-up

1. Changed chart percentage ticks to one decimal place. Browser inspection of the Search view showed a `3.6%` tick at the top of the error-rate axis.
2. Added structured rejected-request and invalid-cost values to data-quality issues; the client formats these values without hardcoded dataset numbers. Large latency values now use thousands separators.
3. Updated insight detection to emit both error-rate and latency findings when both cross their thresholds. The attention banner groups findings by service and says “this week vs last week”. The attention KPI counts distinct services.
4. Muted service-table deltas below 0.05 percentage points or 5 ms.
5. Moved the Slow, stable rule and named thresholds to the server and added status to each `/api/summary` service row. Moved preceding-range date calculations into the analytics service.
6. Ignored `.aws/`, `.codex/`, and `.agents/`. Unknown `/api` routes now return JSON 404; the live server returned HTTP 404 with `{"error":"API route not found"}`. Added synthetic insight/status tests, structured issue tests, and a latency-format test. Updated the README.
7. Final checks: `npm test` passed 4 files and 18 tests; `./node_modules/.bin/tsc --noEmit` exited 0 with no output; `npm run build` succeeded. In the browser, Search showed both metric changes (0.84% → 2.70% and 331 ms → 1,059 ms), and its chart displayed a 3.6% tick. The all-service table showed Reports as Slow, stable.

### Accuracy follow-up checklist

- [x] Show fractional chart ticks with one decimal; verify Search reaches approximately 3.6%.
- [x] Derive data-note numbers from structured issue values, without client dataset literals.
- [x] Emit every metric crossing its insight threshold, including both Search metrics; use “this week vs last week”.
- [x] Mute error-rate deltas below 0.05 pp and latency deltas below 5 ms.
- [x] Assign service status and named Slow, stable thresholds on the server; move previous-period range calculation into analytics.
- [x] Ignore local agent/tool folders and return JSON 404 for unknown `/api` routes.
- [x] Test error-only, latency-only, and service-status cases.
- [x] Re-run `npm test` and `tsc --noEmit` after the final formatting change and record output (4 files/18 tests passed; type check exited 0).

## 2026-12-11 — Four-metric weekly insights

1. Extended `server/services/insights.service.ts` to compare two complete seven-day windows anchored to `endDate`. It evaluates request-weighted error rate, mean daily p95, average daily requests, and average daily valid cost.
2. Added a named threshold config. Each metric requires both a ratio and an absolute floor. Requests detect sustained weekly drops; cost detects weekly increases. Each insight includes service, metric, before, after, ratio, since, and severity. The result uses `status: "ok" | "insufficient_data"`.
3. Updated `/api/insights` to return that contract, and updated the client types, banner, and previous-attention metric card. The banner formats request and cost insights as daily averages.
4. Expanded `tests/insights.test.ts` for real Search error-rate and p95 signals, Reports remaining unflagged, matching weekend dips remaining unflagged, insufficient coverage, and ratio-plus-floor checks for request drops and cost increases. Updated README.
5. `npm test` passed 4 files and 20 tests. `tsc --noEmit` exited 0 with no output. `npm run build` succeeded. A sandboxed live-server request could not open a localhost socket, so no new HTTP response was claimed for this step.

### Weekly insight prompt checklist

- [x] Compare the last seven days with the preceding seven, anchored to selected `endDate`.
- [x] Evaluate error rate, mean daily p95, requests, and cost.
- [x] Require both configured ratio and absolute floor for every flag.
- [x] Return `{ status: "insufficient_data", insights: [] }` when no service has 14 complete days; skip individual incomplete services in an all-service query.
- [x] Include `{ service, metric, before, after, ratio, since, severity }` on every insight.
- [x] Use seven-day aggregates or averages without service-specific conditions.
- [x] Connect `/api/insights` and the alert banner to the new contract.
- [x] Real data: Search error rate and p95 flagged; Reports unflagged.
- [x] Matching weekend traffic dips remain unflagged in a synthetic 14-day case.
- [x] Add insight tests and run `npm test` (4 files, 20 tests passed).

## 2026-12-11 — Partial weekly coverage follow-up

1. Changed insight comparison to accept a service when both seven-day windows have at least five observed dates. Request averages divide by observed dates, so a missing day does not count as zero traffic. Error rate remains request weighted, and cost averages use days with valid costs.
2. Added `skipped: [{ service, reason }]` to the insight result and the `/api/insights` response. A service below the five-day minimum is listed with both window counts; the overall status is `insufficient_data` when no service can be compared.
3. Updated the alert banner to show skipped services and their reasons on a muted line in every banner state. Updated client types and README.
4. Added a real-data test proving web-gateway is compared for Oct 24–30 despite its missing Oct 19 row, plus tests for the five-day boundary and skipped reason.
5. `npm test` passed 4 files and 22 tests. `tsc --noEmit` exited 0 with no output.

### Partial coverage prompt checklist

- [x] Compare services with at least five observed days in each seven-day window.
- [x] Return every still-skipped service with a reason in `skipped`.
- [x] Show skipped services as a muted line below the banner content.
- [x] Test that web-gateway is compared for the default Oct 24–30 window.
- [x] Run `npm test` and record the output (4 files, 22 tests passed).

## 2026-12-11 — Vitest suite review

1. Reviewed the existing cleaning, analytics, insights, and formatting tests against the eight required cases. Kept the existing small fixtures and real-file expectations.
2. Added an explicit small out-of-order cleaning fixture. Added real-file total assertions that the Oct 19 payments conflict leaves 95,398 requests and the Oct 9 negative search cost contributes no valid cost.
3. Added `tests/api.test.ts`, calling the `/summary` route handler directly with invalid calendar and format dates and asserting HTTP 400 plus a clear error. No production code changed.
4. Updated README test coverage description. Final `npm test` passed 5 files and 26 tests in 407 ms; `tsc --noEmit` passed with no output. No test exposed a production bug.

### Test-suite prompt checklist

- [x] Duplicate removed and logged (cleaning fixture and real file).
- [x] `Payments-API` conflict does not inflate payments-api (real-file count and total).
- [x] Negative cost excluded from totals (real-file cost and cost-per-1k null).
- [x] Null p95 excluded rather than treated as zero (small fixture).
- [x] Error rate weighted by requests (hand-built two-row fixture).
- [x] Out-of-order input sorted (small fixture and issue log).
- [x] Search flagged and Reports not flagged (real-file insights).
- [x] Bad API date returns 400 (direct route handler test).
- [x] Run `npm test` and record the full output; list any remaining useful tests in the response.

## 2026-12-11 — README draft

1. Replaced the README with the requested short sections: Run, page purpose, a seven-row data-issue table, decisions, three personal TODO sections, and verification.
2. Checked the current package scripts, dashboard text, insight rules, and cleaning output. Recomputed Search Oct 24–30 from the cleaned data: 42,156 errors / 1,564,182 requests = 2.6950827972703943%, displayed as 2.70%. Confirmed seven issues and only Search's error-rate and mean-daily-p95 insights.
3. `npm test` passed 5 files and 26 tests. The README distinguishes the earlier fresh-clone `npm start` check from later local dashboard build and type checks. No new fresh-clone run was performed for this documentation change.

### README prompt checklist

- [x] Run instructions: `npm start`, install/build/serve behavior, localhost:3000, and `npm test`.
- [x] Explain what the page shows and why for an operations lead.
- [x] Table of each of the seven real data issues, affected rows, and handling.
- [x] Decisions: null over guessing, weighted error rate, mean daily p95, and seven-day ratio-plus-floor comparison.
- [x] Leave How I used Codex as a personal TODO.
- [x] Leave What I'd change with more time as a personal TODO.
- [x] Leave Where I stopped as a personal TODO.
- [x] How checked: tests, hand-verified Search number, and documented earlier fresh-clone run.
- [x] Keep the README short, skimmable, and grounded in the code and cleaned data.

## 2026-12-11 — Workflow account and repository scan

1. Filled the README's “How I used Codex” section from the user's account, describing implementation, a second AI review role, independent checks, and the corrections made after review.
2. Searched current project files, reachable commit contents, commit messages, and commit authors for the unwanted vendor reference. Found none, so no Git history rewrite was needed.
3. No production code or dataset changed. Remaining personal README TODOs are “What I'd change with more time” and “Where I stopped.”

## 2026-12-11 — More-time README section

1. Replaced the README's “What I'd change with more time” TODO with the user's proposed traffic-spike and ingestion-validation improvements. Clarified that the spike check would inspect incoming records because the current cleaner already quarantines the Oct 19 conflict.
2. No production code or dataset changed. “Where I stopped” remains the only personal README TODO. No tests were run for this documentation-only edit.

## 2026-12-11 — Stopping-point README section

1. Replaced the final README TODO with the user's statement of completed core work, two stretch goals, the deferred date-range filter and search, and the fixed Oct 24–30 versus Oct 17–23 opening comparison.
2. Checked the client date constants and existing 26-test suite record for consistency. No production code or dataset changed; tests were not rerun for this documentation-only edit.
