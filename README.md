# Watchtower

## Run

Requires Node.js and npm. From the project root:

```sh
npm start
```

`prestart` runs `npm install`; `start` builds the client and runs Express. Open http://localhost:3000. Run the tests with `npm test`.

## What the page shows and why

Watchtower gives an operations lead a short morning check of service health. The opening view compares Oct 24–30, 2026 with Oct 17–23. An attention banner shows changes worth checking; cards show error rate, services needing attention, and cost per 1,000 requests. The service table and chart show where a change happened. Select a service to focus the view; expand Data notes to see source-data problems.

On the supplied data, Search is flagged for error rate (0.84% → 2.70%) and mean daily p95 (331 → 1,059 ms). Reports is labelled “Slow, stable.”

## Data issues found

The source file is kept unchanged. Cleaning reports these seven issues:

| Issue | Affected row | Handling |
| --- | --- | --- |
| Missing latency | `media-resize`, Oct 5 | Kept `p95_ms` null; excluded it from latency averages. |
| Negative cost | `search`, Oct 9, −$130.28 | Set cost to null and excluded it from cost totals. |
| Exact duplicate | `payments-api`, Oct 12 | Counted one copy; logged the duplicate. |
| Missing latency | `auth-api`, Oct 15 | Kept `p95_ms` null; excluded it from latency averages. |
| Conflicting record | `Payments-API`, Oct 19, 588,035 requests | Quarantined it; kept the normal `payments-api` row unchanged. |
| Missing day | `web-gateway`, Oct 19 | Reported the gap; did not invent a row. |
| Out-of-order row | `ledger`, Oct 25 | Sorted the cleaned rows by date and service. |

## Decisions

- Keep unknown values null rather than guessing. A negative cost is invalid, not a refund.
- Compute error rate as total errors ÷ total requests; daily rates are not averaged.
- Label latency **mean daily p95**: it averages available daily p95 values, not raw request latencies. Nulls are excluded.
- Compare adjacent seven-day windows. A service needs at least five observed days in each; any skipped service is reported. An insight requires both a ratio threshold and an absolute change floor.

## How I used Codex

I split the work between Codex, which wrote the implementation, and a second AI reviewer (Codex2). I shared the brief, dataset, and docs with the reviewer and planned the architecture, cleaning rules, metrics, insight thresholds, theme, and step-by-step acceptance criteria together.

After each step, I asked the reviewer to inspect Codex's changes, run tests, and check key numbers independently. I sent the findings back to Codex to fix. This caught a chart tick rounding 3.6% to 4%, hardcoded data-note values, a missing latency alert for Search, status logic in the client, and a trend check that skipped `web-gateway` without saying so. The request and cost insight checks were added during implementation; I kept them after checking they raised no false alerts on the supplied data.

## What I'd change with more time

Add a traffic-spike check alongside the existing drop check. It would flag sudden surges in incoming requests for investigation, whether caused by abuse, a retry storm, or a mislabelled record like the quarantined Oct 19 `Payments-API` row. In production, I'd also validate service names at ingestion so a mislabel is rejected before it reaches the dashboard.

## Where I stopped

I spent about two hours in total. In the first hour I built the core: the API, data cleaning, the dashboard, the service filter and three headline numbers. In the second hour I worked on the frontend design (an accessible theme with dark mode), the stretches and deployment: automatic insights, data-handling tests (27) and service search, plus the Vercel setup. I stopped before the date-range filter. The page always opens on the latest week (Oct 24–30 vs Oct 17–23), with those dates fixed in the client. Adding From/To inputs is my next step; the API already accepts `startDate` and `endDate`, so it's a frontend-only change.

## How I checked my work

- `npm test`: 5 files, 26 tests passed. Tests cover cleaning, weighted metrics, insights, bad API dates, and formatting.
- Checked the Search Oct 24–30 error rate by hand: 42,156 ÷ 1,564,182 × 100 = 2.70% as displayed.
- Earlier, `npm start` succeeded from a temporary fresh clone without `node_modules`: dependencies installed, the client built, and Express started on port 3000. The current dashboard revision was also built and type-checked locally.
