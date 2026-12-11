import type { DataIssue } from "../types";

export const number = (value: number) => new Intl.NumberFormat("en-US").format(value);
export const rate = (value: number | null) => value === null ? "—" : `${value.toFixed(2)}%`;
export const money = (value: number | null) => value === null ? "—" :
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
export const moneyPer1k = (value: number | null) => value === null ? "—" :
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(value);
export const latency = (value: number | null) => value === null ? "—" : `${number(Math.round(value))} ms`;
export const shortDate = (value: string) => new Date(`${value}T00:00:00Z`)
  .toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const titleCase = (value: string) => value.replace(/(^|-)([a-z])/g, (_, lead: string, letter: string) =>
  `${lead ? " " : ""}${letter.toUpperCase()}`);

/** Match service ids without case, spaces, or hyphens. */
export function matchesServiceQuery(serviceId: string, query: string): boolean {
  const normalize = (value: string) => value.toLowerCase().replace(/[\s-]/g, "");
  return normalize(serviceId).includes(normalize(query));
}

export function issueText(issue: DataIssue): string {
  const label = `${titleCase(issue.service)} · ${shortDate(issue.date)}`;
  switch (issue.type) {
    case "duplicate": return `${label}: identical record counted once.`;
    case "conflict": return `${label}: conflicting ${issue.values?.requests === undefined ? "record" : `${number(issue.values.requests)}-request record`} quarantined; the ${issue.values?.keptService ?? "original service"} record was kept.`;
    case "missing": return `${label}: no usable record was supplied for this day.`;
    case "negative_cost": return `${label}: invalid ${issue.values?.cost_usd === undefined ? "cost" : `−${money(Math.abs(issue.values.cost_usd))} cost`} excluded from spending totals.`;
    case "null_p95": return `${label}: latency was unavailable and excluded from the mean.`;
    case "out_of_order": return `${label}: source row arrived out of order and was sorted.`;
    default: return `${label}: ${issue.detail}`;
  }
}
