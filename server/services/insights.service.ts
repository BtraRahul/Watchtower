import { filterRows, latency, totals } from "./analytics.service.js";
import type { ServiceStatus, ServiceSummary, UsageRow } from "../types.js";

export type InsightMetric = "errorRate" | "meanDailyP95" | "requests" | "cost";
export type Insight = {
  service: string;
  metric: InsightMetric;
  before: number;
  after: number;
  ratio: number;
  since: string;
  severity: "warning" | "critical";
};
export type InsightsResult = {
  status: "ok" | "insufficient_data";
  insights: Insight[];
  skipped: { service: string; reason: string }[];
};

const day = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

export const INSIGHT_THRESHOLDS = {
  errorRate: { ratio: 1.5, floor: 0.3, criticalRatio: 2 }, // percentage points
  meanDailyP95: { ratio: 1.5, floor: 100, criticalRatio: 2 }, // milliseconds
  requests: { ratio: 0.6, floor: 100_000, criticalRatio: 0.3 }, // daily average drop
  cost: { ratio: 1.5, floor: 100, criticalRatio: 2 }, // daily average USD increase
  slowP95Ms: 700,
  stableLatencyFactor: 1.2,
} as const;

function crossed(metric: InsightMetric, after: number | null, before: number | null): boolean {
  if (after === null || before === null || before <= 0) return false;
  const threshold = INSIGHT_THRESHOLDS[metric];
  return metric === "requests"
    ? after / before <= threshold.ratio && before - after >= threshold.floor
    : after / before >= threshold.ratio && after - before >= threshold.floor;
}

export function classifyService(current: ServiceSummary, previous?: ServiceSummary): ServiceStatus {
  if (previous && (crossed("errorRate", current.errorRate, previous.errorRate) ||
    crossed("meanDailyP95", current.meanDailyP95, previous.meanDailyP95))) return "Worsening";
  if (previous?.meanDailyP95 != null && current.meanDailyP95 != null &&
    current.meanDailyP95 >= INSIGHT_THRESHOLDS.slowP95Ms &&
    current.meanDailyP95 <= previous.meanDailyP95 * INSIGHT_THRESHOLDS.stableLatencyFactor) {
    return "Slow, stable";
  }
  return "OK";
}

/** Compare seven-day windows with at least five observed days each. */
export function detectInsights(rows: readonly UsageRow[], endDate: string, service?: string): InsightsResult {
  const end = Date.parse(`${endDate}T00:00:00Z`);
  const currentStart = iso(end - 6 * day);
  const previousStart = iso(end - 13 * day);
  const previousEnd = iso(end - 7 * day);
  const services = service ? [service] : [...new Set(rows.map((row) => row.service))];
  const insights: Insight[] = [];
  const skipped: InsightsResult["skipped"] = [];
  let comparedServices = 0;

  for (const name of services) {
    const current = filterRows(rows, { service: name, startDate: currentStart, endDate });
    const previous = filterRows(rows, { service: name, startDate: previousStart, endDate: previousEnd });
    const currentDays = new Set(current.map((row) => row.date)).size;
    const previousDays = new Set(previous.map((row) => row.date)).size;
    if (currentDays < 5 || previousDays < 5) {
      skipped.push({ service: name,
        reason: `Only ${previousDays}/7 previous and ${currentDays}/7 current days observed; at least 5 in each week are required.` });
      continue;
    }
    comparedServices++;
    const now = totals(current);
    const before = totals(previous);
    const values: Record<InsightMetric, [number | null, number | null]> = {
      errorRate: [before.errorRate, now.errorRate],
      meanDailyP95: [latency(previous).meanDailyP95, latency(current).meanDailyP95],
      requests: [before.requests / previousDays, now.requests / currentDays],
      cost: [before.cost === null ? null : before.cost / previous.filter((row) => row.cost_usd !== null).length,
        now.cost === null ? null : now.cost / current.filter((row) => row.cost_usd !== null).length],
    };
    for (const metric of Object.keys(values) as InsightMetric[]) {
      const [baseline, observed] = values[metric];
      if (!crossed(metric, observed, baseline) || observed === null || baseline === null) continue;
      const ratio = observed / baseline;
      const threshold = INSIGHT_THRESHOLDS[metric];
      insights.push({ service: name, metric, before: baseline, after: observed, ratio,
        since: currentStart,
        severity: metric === "requests" ? (ratio <= threshold.criticalRatio ? "critical" : "warning") :
          (ratio >= threshold.criticalRatio ? "critical" : "warning") });
    }
  }
  insights.sort((a, b) => a.service.localeCompare(b.service) || a.metric.localeCompare(b.metric));
  skipped.sort((a, b) => a.service.localeCompare(b.service));
  return { status: comparedServices ? "ok" : "insufficient_data", insights, skipped };
}
