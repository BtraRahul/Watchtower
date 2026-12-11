import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import {
  CartesianGrid, ComposedChart, Line, LineChart, ReferenceArea,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { DailyPoint, Insight, SeriesResponse } from "../types";
import { shortDate, titleCase } from "../lib/format";

function weekendBands(dates: string[]) {
  return dates.filter((date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()))
    .map((date) => {
      const next = new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      return <ReferenceArea key={date} x1={date} x2={next} fill="var(--muted)" fillOpacity={0.8} strokeOpacity={0} />;
    });
}

const tooltipStyle = { backgroundColor: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: "0.75rem" };

export function TrendChart({ data, service, insights }: { data: SeriesResponse; service: string; insights: Insight[] }) {
  const motionAllowed = typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dates = data.series.map((point) => point.date);
  const single = service !== "all";
  const flagged = new Set(insights.map((item) => item.service));
  const services = Object.keys(data.byService).sort((a, b) => Number(flagged.has(b)) - Number(flagged.has(a)) || a.localeCompare(b));
  const merged = dates.map((date) => {
    const point: Record<string, number | string | null> = { date };
    for (const name of services) point[name] = data.byService[name].find((item) => item.date === date)?.errorRate ?? null;
    return point;
  });

  return <Card className="wt-enter gap-3 shadow-[var(--shadow)]" style={{ "--enter-delay": "280ms" } as React.CSSProperties}>
    <CardHeader>
      <CardTitle>{single ? `${titleCase(service)} performance` : "Error rate by service"}</CardTitle>
      <CardDescription>{single ? "Daily error rate and p95 latency on separate axes. Gaps mean latency was unavailable." :
        "Request-weighted daily error rate for each service. Highlighted lines need attention."}</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="h-[320px] w-full" role="img" aria-label={single ? `Daily error rate and p95 latency for ${service}` : "Daily error rate chart for all services"}>
        <ResponsiveContainer width="100%" height="100%">
          {single ? <ComposedChart data={data.series as DailyPoint[]} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
            {weekendBands(dates)}
            <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis yAxisId="rate" tickFormatter={(value: number) => `${value.toFixed(1)}%`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis yAxisId="latency" orientation="right" tickFormatter={(value: number) => `${value} ms`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(label) => shortDate(String(label))} />
            <Line yAxisId="rate" type="monotone" dataKey="errorRate" name="Error rate (%)" stroke="var(--chart-1)" strokeWidth={3} dot={{ r: 3 }} isAnimationActive={motionAllowed} animationDuration={650} />
            <Line yAxisId="latency" type="monotone" dataKey="meanDailyP95" name="Mean daily p95 (ms)" stroke="var(--chart-4)" strokeWidth={2} connectNulls={false} dot={{ r: 3 }} isAnimationActive={motionAllowed} animationDuration={650} />
          </ComposedChart> : <LineChart data={merged} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
            {weekendBands(dates)}
            <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis tickFormatter={(value: number) => `${value.toFixed(1)}%`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(label) => shortDate(String(label))} />
            {services.map((name) => <Line key={name} dataKey={name} name={titleCase(name)} type="monotone"
              stroke={flagged.has(name) ? "var(--chart-1)" : "var(--muted-foreground)"}
              strokeOpacity={flagged.has(name) ? 1 : 0.42} strokeWidth={flagged.has(name) ? 3 : 1.5}
              dot={false} connectNulls={false} isAnimationActive={motionAllowed} animationDuration={650} />)}
          </LineChart>}
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        {single ? <><span>● Error rate</span><span>● Mean daily p95</span></> :
          <><span className="text-chart-1">● Needs attention</span><span>● Other services</span></>}
        <span>Shaded bands: weekends</span>
      </div>
    </CardContent>
  </Card>;
}
