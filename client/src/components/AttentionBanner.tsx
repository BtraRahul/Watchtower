import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import type { InsightsResponse } from "../types";
import { latency, money, number, rate, titleCase } from "../lib/format";

function insightText(insight: InsightsResponse["insights"][number]): string {
  switch (insight.metric) {
    case "errorRate": return `error rate ${rate(insight.before)} → ${rate(insight.after)}`;
    case "meanDailyP95": return `mean daily p95 ${latency(insight.before)} → ${latency(insight.after)}`;
    case "requests": return `mean daily requests ${number(Math.round(insight.before))} → ${number(Math.round(insight.after))}`;
    case "cost": return `mean daily cost ${money(insight.before)} → ${money(insight.after)}`;
  }
}

function SkippedNote({ skipped }: { skipped: InsightsResponse["skipped"] }) {
  if (skipped.length === 0) return null;
  return <p className="mt-2 text-xs text-muted-foreground">
    Not compared: {skipped.map(({ service, reason }) => `${titleCase(service)} (${reason})`).join("; ")}
  </p>;
}

export function AttentionBanner({ result }: { result: InsightsResponse }) {
  if (result.status === "insufficient_data") {
    return <Alert className="wt-enter border-warning/40 bg-warning/10">
      <AlertCircle className="text-warning" />
      <AlertTitle>Not enough data to compare weeks</AlertTitle>
      <AlertDescription>
        <p>At least five observed days are needed in each seven-day window.</p>
        <SkippedNote skipped={result.skipped} />
      </AlertDescription>
    </Alert>;
  }
  if (result.insights.length === 0) {
    return <Alert className="wt-enter border-success/30 bg-success/10">
      <CheckCircle2 className="text-success" />
      <AlertTitle>All services stable this week vs last week</AlertTitle>
      <AlertDescription>
        <p>No compared service crossed the worsening thresholds.</p>
        <SkippedNote skipped={result.skipped} />
      </AlertDescription>
    </Alert>;
  }
  const byService = new Map<string, typeof result.insights>();
  for (const insight of result.insights) {
    byService.set(insight.service, [...(byService.get(insight.service) ?? []), insight]);
  }
  return <Alert className="wt-enter border-destructive/35 bg-destructive/10">
    <AlertCircle className="text-destructive" />
    <AlertTitle>Needs attention · this week vs last week</AlertTitle>
    <AlertDescription className="text-foreground">
      {[...byService].map(([service, insights]) => <p key={service}>
        <strong>{titleCase(service)}</strong>: {insights.map(insightText).join("; ")}.
      </p>)}
      <SkippedNote skipped={result.skipped} />
    </AlertDescription>
  </Alert>;
}
