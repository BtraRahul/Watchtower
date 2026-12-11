import { z } from "zod";
import type { DataIssue, UsageRow } from "../types.js";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid calendar date");

const usageSchema = z.object({
  date: dateSchema,
  service: z.string().trim().min(1),
  region: z.string().trim().min(1),
  requests: z.number().int().nonnegative(),
  errors: z.number().int().nonnegative(),
  p95_ms: z.number().finite().nonnegative().nullable(),
  cost_usd: z.number().finite().nullable(),
}).refine((row) => row.errors <= row.requests, {
  message: "errors cannot exceed requests",
  path: ["errors"],
});

type ValidRow = z.infer<typeof usageSchema>;

type IndexedRow = { row: ValidRow; originalService: string; index: number };

const keyOf = (row: Pick<ValidRow, "date" | "service">) => `${row.date}\u0000${row.service}`;
const fieldsMatch = (a: ValidRow, b: ValidRow) =>
  a.date === b.date && a.service === b.service && a.region === b.region &&
  a.requests === b.requests && a.errors === b.errors &&
  a.p95_ms === b.p95_ms && a.cost_usd === b.cost_usd;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function normalRangeScore(candidate: ValidRow, baseline: ValidRow[]): number {
  if (baseline.length === 0) return 0;
  const measures: Array<(row: ValidRow) => number | null> = [
    (row) => row.requests,
    (row) => row.requests === 0 ? null : row.errors / row.requests,
    (row) => row.p95_ms,
    (row) => row.cost_usd === null || row.cost_usd < 0 ? null : row.cost_usd,
  ];

  let score = 0;
  for (const measure of measures) {
    const value = measure(candidate);
    const samples = baseline.map(measure).filter((item): item is number => item !== null);
    if (value === null || samples.length === 0) continue;
    const center = median(samples);
    // Log ratios compare measurements on different scales without favoring large units.
    score += Math.abs(Math.log((value + 1e-9) / (center + 1e-9)));
  }
  const commonRegion = baseline.filter((row) => row.region === candidate.region).length;
  if (commonRegion < baseline.length / 2) score += 1;
  return score;
}

function issue(type: DataIssue["type"], row: { date: string; service: string }, action: string,
  detail: string, values?: DataIssue["values"]): DataIssue {
  return { type, date: row.date, service: row.service, action, detail, ...(values ? { values } : {}) };
}

/** Clean supplied records without mutating the source data or inventing missing values. */
export function cleanUsage(raw: unknown): { rows: UsageRow[]; issues: DataIssue[] } {
  if (!Array.isArray(raw)) throw new TypeError("Usage data must be an array");

  const issues: DataIssue[] = [];
  const valid: IndexedRow[] = [];
  raw.forEach((item, index) => {
    const parsed = usageSchema.safeParse(item);
    if (!parsed.success) {
      const source = item && typeof item === "object" ? item as Record<string, unknown> : {};
      issues.push(issue("invalid", {
        date: typeof source.date === "string" ? source.date : "",
        service: typeof source.service === "string" ? source.service : "",
      }, "quarantined", `Row ${index + 1}: ${parsed.error.issues.map((error) => error.message).join("; ")}`));
      return;
    }
    const originalService = parsed.data.service;
    valid.push({ row: { ...parsed.data, service: originalService.toLowerCase() }, originalService, index });
  });

  // Report a date that moves backward in the original, valid input sequence.
  for (let index = 1; index < valid.length; index++) {
    if (valid[index].row.date < valid[index - 1].row.date) {
      issues.push(issue("out_of_order", valid[index].row, "sorted", "Record appeared after a later date in the source."));
    }
  }

  const groups = new Map<string, IndexedRow[]>();
  for (const item of valid) {
    const key = keyOf(item.row);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  // Use only uncontested days as the baseline for resolving conflicting rows.
  const baseline = new Map<string, ValidRow[]>();
  for (const group of groups.values()) {
    if (group.every((item) => fieldsMatch(item.row, group[0].row))) {
      const service = group[0].row.service;
      baseline.set(service, [...(baseline.get(service) ?? []), group[0].row]);
    }
  }

  const kept: ValidRow[] = [];
  for (const group of groups.values()) {
    const unique: IndexedRow[] = [];
    for (const item of group) {
      if (unique.some((prior) => fieldsMatch(prior.row, item.row))) {
        issues.push(issue("duplicate", item.row, "dropped", "Exact duplicate of the same service and date."));
      } else {
        unique.push(item);
      }
    }
    if (unique.length === 1) {
      kept.push(unique[0].row);
      continue;
    }

    const peers = baseline.get(unique[0].row.service) ?? [];
    const ranked = [...unique].sort((a, b) =>
      normalRangeScore(a.row, peers) - normalRangeScore(b.row, peers) || a.index - b.index);
    kept.push(ranked[0].row);
    for (const rejected of ranked.slice(1)) {
      issues.push(issue("conflict", { date: rejected.row.date, service: rejected.originalService },
        "quarantined", `Conflicting service/day record; other row fits ${rejected.row.service}'s normal range more closely. Values: ${JSON.stringify(rejected.row)}`,
        { requests: rejected.row.requests, keptService: ranked[0].row.service }));
    }
  }

  const rows: UsageRow[] = kept.map((row) => {
    if (row.cost_usd !== null && row.cost_usd < 0) {
      issues.push(issue("negative_cost", row, "set to null", `Invalid negative cost_usd: ${row.cost_usd}.`,
        { cost_usd: row.cost_usd }));
    }
    if (row.p95_ms === null) {
      issues.push(issue("null_p95", row, "kept null", "p95_ms is unavailable."));
    }
    return { ...row, cost_usd: row.cost_usd !== null && row.cost_usd < 0 ? null : row.cost_usd };
  });

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  if (rows.length > 0) {
    const services = [...new Set(rows.map((row) => row.service))].sort();
    const present = new Set(rows.map(keyOf));
    const lastDate = rows[rows.length - 1].date;
    for (let time = Date.parse(`${rows[0].date}T00:00:00Z`); time <= Date.parse(`${lastDate}T00:00:00Z`); time += 86_400_000) {
      const date = new Date(time).toISOString().slice(0, 10);
      for (const service of services) {
        if (!present.has(`${date}\u0000${service}`)) {
          issues.push(issue("missing", { date, service }, "reported", "No usable record for this service and date."));
        }
      }
    }
  }

  return { rows, issues };
}
