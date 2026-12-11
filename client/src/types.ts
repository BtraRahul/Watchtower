export type Totals = {
  requests: number;
  errors: number;
  errorRate: number | null;
  cost: number | null;
  costPer1k: number | null;
};
export type ServiceSummary = Totals & {
  service: string;
  label: "mean daily p95";
  meanDailyP95: number | null;
};
export type ServiceStatus = "Worsening" | "Slow, stable" | "OK";
export type ServiceRow = ServiceSummary & { status: ServiceStatus };
export type DailyPoint = Totals & {
  date: string;
  label: "mean daily p95";
  meanDailyP95: number | null;
};
export type SummaryResponse = {
  totals: Totals & { label: string; meanDailyP95: number | null };
  previousPeriod: Totals | null;
  perService: ServiceRow[];
  previousPerService: ServiceSummary[];
};
export type SeriesResponse = { series: DailyPoint[]; byService: Record<string, DailyPoint[]> };
export type Insight = { service: string; metric: "errorRate" | "meanDailyP95" | "requests" | "cost";
  before: number; after: number; ratio: number; since: string; severity: "warning" | "critical" };
export type InsightsResponse = { status: "ok" | "insufficient_data"; insights: Insight[];
  skipped: { service: string; reason: string }[] };
export type DataIssue = { type: string; date: string; service: string; action: string; detail: string;
  values?: { requests?: number; cost_usd?: number; keptService?: string } };
