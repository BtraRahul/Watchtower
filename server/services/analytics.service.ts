import type {
  DailyPoint,
  DateRange,
  LatencySummary,
  ServiceSummary,
  UsageFilter,
  UsageRow,
  UsageTotals,
} from "../types.js";

export function filterRows(rows: readonly UsageRow[], filters: UsageFilter): UsageRow[] {
  const service = filters.service?.trim().toLowerCase();
  return rows.filter((row) =>
    (service === undefined || row.service === service) &&
    (filters.startDate === undefined || row.date >= filters.startDate) &&
    (filters.endDate === undefined || row.date <= filters.endDate));
}

export function totals(rows: readonly UsageRow[]): UsageTotals {
  let requests = 0;
  let errors = 0;
  let cost = 0;
  let costedRequests = 0;
  let validCosts = 0;
  for (const row of rows) {
    requests += row.requests;
    errors += row.errors;
    if (row.cost_usd !== null) {
      cost += row.cost_usd;
      costedRequests += row.requests;
      validCosts++;
    }
  }
  return {
    requests,
    errors,
    errorRate: requests === 0 ? null : errors / requests * 100,
    cost: validCosts === 0 ? null : cost,
    // A missing cost must not make the cost per 1k rate look artificially low.
    costPer1k: costedRequests === 0 ? null : cost / costedRequests * 1000,
  };
}

export function latency(rows: readonly UsageRow[]): LatencySummary {
  let sum = 0;
  let count = 0;
  for (const row of rows) {
    if (row.p95_ms !== null) {
      sum += row.p95_ms;
      count++;
    }
  }
  return {
    label: "mean daily p95",
    meanDailyP95: count === 0 ? null : sum / count,
  };
}

export function previousPeriodRows(rows: readonly UsageRow[], range: DateRange): UsageRow[] {
  const start = Date.parse(`${range.startDate}T00:00:00Z`);
  const end = Date.parse(`${range.endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
    throw new RangeError("A valid startDate on or before endDate is required");
  }
  const duration = end - start + 86_400_000;
  const previousEnd = new Date(start - 86_400_000).toISOString().slice(0, 10);
  const previousStart = new Date(start - duration).toISOString().slice(0, 10);
  return filterRows(rows, {
    service: range.service,
    startDate: previousStart,
    endDate: previousEnd,
  });
}

export function previousPeriod(rows: readonly UsageRow[], range: DateRange): UsageTotals {
  return totals(previousPeriodRows(rows, range));
}

export function perService(rows: readonly UsageRow[]): ServiceSummary[] {
  const groups = new Map<string, UsageRow[]>();
  for (const row of rows) {
    const group = groups.get(row.service) ?? [];
    group.push(row);
    groups.set(row.service, group);
  }
  return [...groups].map(([service, group]) => ({
    service,
    ...totals(group),
    ...latency(group),
  })).sort((a, b) =>
    (b.errorRate ?? -1) - (a.errorRate ?? -1) || a.service.localeCompare(b.service));
}

export function dailySeries(rows: readonly UsageRow[]): DailyPoint[] {
  const groups = new Map<string, UsageRow[]>();
  for (const row of rows) {
    const group = groups.get(row.date) ?? [];
    group.push(row);
    groups.set(row.date, group);
  }
  return [...groups].map(([date, group]) => ({
    date,
    ...totals(group),
    ...latency(group),
  })).sort((a, b) => a.date.localeCompare(b.date));
}
