import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanUsage } from "../server/services/data.service";
import { classifyService, detectInsights } from "../server/services/insights.service";
import type { ServiceSummary, UsageRow } from "../server/types";

const { rows } = cleanUsage(JSON.parse(readFileSync(new URL("../data/service-usage.json", import.meta.url), "utf8")));

describe("weekly insights", () => {
  it("flags search but not reports in the default comparison", () => {
    const result = detectInsights(rows, "2026-10-30");
    expect(result.status).toBe("ok");
    expect(result.insights.map((item) => `${item.service}:${item.metric}`).sort()).toEqual([
      "search:errorRate", "search:meanDailyP95",
    ]);
    expect(result.insights[0]).toMatchObject({ since: "2026-10-24" });
    const error = result.insights.find((item) => item.metric === "errorRate")!;
    const p95 = result.insights.find((item) => item.metric === "meanDailyP95")!;
    expect(error.before).toBeCloseTo(0.841, 3);
    expect(error.after).toBeCloseTo(2.695, 3);
    expect(p95.before).toBeCloseTo(330.857, 2);
    expect(p95.after).toBeCloseTo(1058.714, 2);
    expect(error).toMatchObject({ ratio: expect.any(Number), severity: "critical" });
    expect(error.ratio).toBeCloseTo(error.after / error.before);
    expect(result.insights.some((item) => item.service === "reports")).toBe(false);
    expect(result.skipped).toEqual([]);
  });

  it("compares web-gateway despite its missing day in the previous week", () => {
    const result = detectInsights(rows, "2026-10-30", "web-gateway");
    expect(result).toEqual({ status: "ok", insights: [], skipped: [] });
  });

  it("compares five observed days per week and explains a four-day skip", () => {
    const records: UsageRow[] = Array.from({ length: 14 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      service: "demo", region: "test", requests: 1000, errors: 1, p95_ms: 100, cost_usd: 10,
    }));
    const fiveEach = records.filter((_, index) => ![0, 1, 7, 8].includes(index));
    expect(detectInsights(fiveEach, "2026-10-14"))
      .toEqual({ status: "ok", insights: [], skipped: [] });
    expect(detectInsights(fiveEach.slice(1), "2026-10-14")).toMatchObject({
      status: "insufficient_data", skipped: [
        { service: "demo", reason: expect.stringContaining("Only 4/7 previous") },
      ],
    });
  });

  it("reports services with fewer than five observed days in either week", () => {
    expect(detectInsights(rows.filter((row) => row.date >= "2026-10-24"), "2026-10-30"))
      .toMatchObject({ status: "insufficient_data", insights: [], skipped: expect.arrayContaining([
        { service: "search", reason: expect.stringContaining("Only 0/7 previous") },
      ]) });
    expect(detectInsights(rows, "2026-10-10", "search")).toMatchObject({
      status: "insufficient_data", skipped: [{ service: "search", reason: expect.any(String) }],
    });
  });

  it("does not flag matching weekend traffic dips in two seven-day averages", () => {
    const records: UsageRow[] = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 9, index + 1));
      const weekend = [0, 6].includes(date.getUTCDay());
      return { date: date.toISOString().slice(0, 10), service: "demo", region: "test",
        requests: weekend ? 50_000 : 200_000, errors: weekend ? 50 : 200,
        p95_ms: 100, cost_usd: weekend ? 25 : 100 };
    });
    expect(detectInsights(records, "2026-10-14")).toEqual({ status: "ok", insights: [], skipped: [] });
  });

  it("checks ratio and absolute floor for request drops and cost rises", () => {
    const records: UsageRow[] = Array.from({ length: 14 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      service: "demo", region: "test", requests: index < 7 ? 300_000 : 120_000,
      errors: 0, p95_ms: 100, cost_usd: index < 7 ? 100 : 260,
    }));
    expect(detectInsights(records, "2026-10-14").insights.map((item) => item.metric).sort())
      .toEqual(["cost", "requests"]);
    const belowFloor = records.map((row) => ({ ...row,
      requests: row.requests / 10, cost_usd: row.cost_usd === null ? null : row.cost_usd / 10 }));
    expect(detectInsights(belowFloor, "2026-10-14").insights).toEqual([]);
  });

  it("reports a latency-only change without inventing an error-rate change", () => {
    const records: UsageRow[] = Array.from({ length: 14 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      service: "demo", region: "test", requests: 100, errors: 1,
      p95_ms: index < 7 ? 100 : 250, cost_usd: 1,
    }));
    expect(detectInsights(records, "2026-10-14").insights.map((item) => item.metric))
      .toEqual(["meanDailyP95"]);
  });

  it("reports an error-only change without inventing a latency change", () => {
    const records: UsageRow[] = Array.from({ length: 14 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      service: "demo", region: "test", requests: 100, errors: index < 7 ? 1 : 3,
      p95_ms: 100, cost_usd: 1,
    }));
    expect(detectInsights(records, "2026-10-14").insights.map((item) => item.metric))
      .toEqual(["errorRate"]);
  });

  it("classifies high stable latency on the server and prioritizes worsening", () => {
    const summary = (errorRate: number, meanDailyP95: number): ServiceSummary => ({
      service: "demo", requests: 100, errors: 1, errorRate,
      cost: 1, costPer1k: 10, label: "mean daily p95", meanDailyP95,
    });
    expect(classifyService(summary(1, 950), summary(1, 900))).toBe("Slow, stable");
    expect(classifyService(summary(1, 1500), summary(1, 900))).toBe("Worsening");
    expect(classifyService(summary(2, 950), summary(1, 900))).toBe("Worsening");
    expect(classifyService(summary(1, 650), summary(1, 640))).toBe("OK");
  });
});
