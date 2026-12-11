import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import type { InsightsResponse, SummaryResponse } from "../types";
import { moneyPer1k, rate, titleCase } from "../lib/format";

function Change({ current, previous }: { current: number | null; previous: number | null }) {
  if (current === null || previous === null) return <span className="text-muted-foreground">No baseline</span>;
  const rising = current > previous + 1e-9;
  const falling = current < previous - 1e-9;
  const Icon = rising ? ArrowUpRight : falling ? ArrowDownRight : ArrowRight;
  return <span className={`inline-flex items-center gap-1 ${rising ? "text-destructive" : falling ? "text-success" : "text-muted-foreground"}`}>
    <Icon className="size-4" />{rising ? "Up" : falling ? "Down" : "Unchanged"} vs previous
  </span>;
}

export function MetricCards({ summary, attention, previousAttention }: {
  summary: SummaryResponse;
  attention: InsightsResponse;
  previousAttention: InsightsResponse;
}) {
  const names = [...new Set(attention.insights.map((item) => item.service))];
  const count = names.length;
  const previousCount = previousAttention.status === "ok" ? new Set(previousAttention.insights.map((item) => item.service)).size : null;
  const cards = [
    { title: "Error rate", value: rate(summary.totals.errorRate),
      previous: rate(summary.previousPeriod?.errorRate ?? null),
      currentNumber: summary.totals.errorRate, previousNumber: summary.previousPeriod?.errorRate ?? null },
    { title: "Services needing attention", value: String(count),
      previous: previousCount === null ? "—" : String(previousCount),
      currentNumber: count, previousNumber: previousCount,
      names: count ? names.map(titleCase).join(", ") : "None" },
    { title: "Cost per 1k requests", value: moneyPer1k(summary.totals.costPer1k),
      previous: moneyPer1k(summary.previousPeriod?.costPer1k ?? null),
      currentNumber: summary.totals.costPer1k,
      previousNumber: summary.previousPeriod?.costPer1k ?? null },
  ];
  return <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
    {cards.map((card, index) => <Card key={card.title} className="wt-enter wt-hover gap-3 shadow-[var(--shadow)]"
      style={{ "--enter-delay": `${index * 65 + 50}ms` } as React.CSSProperties}>
      <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle></CardHeader>
      <CardContent>
        <div className="tabular-nums text-3xl font-bold tracking-tight">{card.value}</div>
        {card.names && <p className="mt-1 text-xs text-muted-foreground">{card.names}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="tabular-nums text-muted-foreground">Previous: {card.previous}</span>
          <Change current={card.currentNumber} previous={card.previousNumber} />
        </div>
      </CardContent>
    </Card>)}
  </div>;
}
