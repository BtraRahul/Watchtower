export type UsageRow = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};

export type DataIssue = {
  type: "invalid" | "duplicate" | "conflict" | "negative_cost" | "null_p95" | "out_of_order" | "missing";
  date: string;
  service: string;
  action: string;
  detail: string;
  values?: { requests?: number; cost_usd?: number; keptService?: string };
};

export type UsageFilter = {
  service?: string;
  startDate?: string;
  endDate?: string;
};

export type DateRange = { startDate: string; endDate: string; service?: string };

export type UsageTotals = {
  requests: number;
  errors: number;
  errorRate: number | null;
  cost: number | null;
  costPer1k: number | null;
};

export type LatencySummary = {
  label: "mean daily p95";
  meanDailyP95: number | null;
};

export type ServiceSummary = UsageTotals & LatencySummary & { service: string };
export type ServiceStatus = "Worsening" | "Slow, stable" | "OK";
export type DailyPoint = UsageTotals & LatencySummary & { date: string };
