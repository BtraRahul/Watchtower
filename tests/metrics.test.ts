import { describe, expect, it } from "vitest";
import {
  dailySeries,
  filterRows,
  latency,
  perService,
  previousPeriod,
  totals,
} from "../server/services/analytics.service";
import type { UsageRow } from "../server/types";

function row(overrides: Partial<UsageRow> = {}): UsageRow {
  return {
    date: "2026-10-01",
    service: "search",
    region: "ap-southeast-1",
    requests: 100,
    errors: 10,
    p95_ms: 100,
    cost_usd: 10,
    ...overrides,
  };
}

describe("analytics", () => {
  it("weights error rate by requests in a hand-built two-row case", () => {
    const result = totals([
      row({ requests: 100, errors: 10 }),
      row({ date: "2026-10-02", requests: 900, errors: 9 }),
    ]);
    expect(result.requests).toBe(1000);
    expect(result.errors).toBe(19);
    expect(result.errorRate).toBeCloseTo(1.9);
    expect(result.errorRate).not.toBeCloseTo(5.5); // Unweighted average of 10% and 1%.
  });

  it("excludes null p95 from the mean and leaves an all-null day null", () => {
    const rows = [
      row({ p95_ms: 120 }),
      row({ date: "2026-10-02", p95_ms: null }),
    ];
    expect(latency(rows)).toEqual({ label: "mean daily p95", meanDailyP95: 120 });
    expect(dailySeries(rows)[1].meanDailyP95).toBeNull();
    expect(latency([rows[1]]).meanDailyP95).toBeNull();
  });

  it("sums valid costs and uses only their requests for cost per 1k", () => {
    expect(totals([
      row({ requests: 100, cost_usd: 10 }),
      row({ requests: 900, cost_usd: null }),
    ])).toMatchObject({ cost: 10, costPer1k: 100 });
    expect(totals([row({ requests: 0, errors: 0, cost_usd: null })])).toMatchObject({
      errorRate: null,
      cost: null,
      costPer1k: null,
    });
  });

  it("filters inclusive dates and compares the immediately preceding equal-length period", () => {
    const rows = [
      row({ date: "2026-10-01", requests: 10, errors: 1 }),
      row({ date: "2026-10-02", requests: 20, errors: 2 }),
      row({ date: "2026-10-03", requests: 30, errors: 3 }),
      row({ date: "2026-10-04", requests: 40, errors: 4 }),
      row({ date: "2026-10-01", service: "auth-api", requests: 500 }),
    ];
    expect(filterRows(rows, { service: " Search ", startDate: "2026-10-02", endDate: "2026-10-03" }))
      .toHaveLength(2);
    expect(previousPeriod(rows, { service: "search", startDate: "2026-10-03", endDate: "2026-10-04" }))
      .toMatchObject({ requests: 30, errors: 3, errorRate: 10 });
  });

  it("sorts services by worst weighted error rate and daily points by date", () => {
    const rows = [
      row({ date: "2026-10-02", service: "search", requests: 100, errors: 1 }),
      row({ date: "2026-10-01", service: "auth-api", requests: 100, errors: 10 }),
      row({ date: "2026-10-01", service: "search", requests: 900, errors: 9 }),
    ];
    expect(perService(rows).map((item) => item.service)).toEqual(["auth-api", "search"]);
    expect(dailySeries(rows).map((item) => item.date)).toEqual(["2026-10-01", "2026-10-02"]);
  });
});
