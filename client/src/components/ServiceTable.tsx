import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import type { ServiceRow, ServiceSummary } from "../types";
import { latency, matchesServiceQuery, money, number, rate, titleCase } from "../lib/format";

type RankedService = { current: ServiceRow; previous?: ServiceSummary; delta: number };

function Delta({ value, suffix = "pp" }: { value: number | null; suffix?: string }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  const threshold = suffix === "pp" ? 0.05 : 5;
  const tone = Math.abs(value) < threshold ? "text-muted-foreground" :
    value > 0 ? "text-destructive" : "text-success";
  return <span className={`tabular-nums text-xs ${tone}`}>
    {value > 0 ? "+" : ""}{value.toFixed(suffix === "pp" ? 2 : 0)} {suffix}
  </span>;
}

export function ServiceTable({ rows, previous, search, onSearchChange, onSelect }: {
  rows: ServiceRow[];
  previous: ServiceSummary[];
  search: string;
  onSearchChange: (query: string) => void;
  onSelect: (service: string) => void;
}) {
  const ranked: RankedService[] = rows.filter((row) => matchesServiceQuery(row.service, search)).map((current) => {
    const before = previous.find((item) => item.service === current.service);
    const delta = (current.errorRate ?? 0) - (before?.errorRate ?? 0);
    return { current, previous: before, delta };
  }).sort((a, b) => {
    const rank = { Worsening: 0, "Slow, stable": 1, OK: 2 };
    return rank[a.current.status] - rank[b.current.status] || Math.abs(b.delta) - Math.abs(a.delta);
  });

  return <Card className="wt-enter gap-3 shadow-[var(--shadow)]" style={{ "--enter-delay": "220ms" } as React.CSSProperties}>
    <CardHeader className="flex flex-wrap items-end justify-between gap-4">
      <CardTitle>Service comparison</CardTitle>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="service-table-search" className="text-xs font-medium text-muted-foreground">Search services</label>
        <input id="service-table-search" type="search" value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); onSearchChange(""); } }}
          placeholder="Search by service name"
          className="h-9 w-[240px] rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
      </div>
    </CardHeader>
    <CardContent className="overflow-x-auto">
      <Table>
        <TableHeader><TableRow>
          <TableHead>Service</TableHead><TableHead>Status</TableHead>
          <TableHead>Error rate (Δ)</TableHead><TableHead>Mean daily p95 (Δ)</TableHead>
          <TableHead>Requests</TableHead><TableHead>Cost</TableHead>
        </TableRow></TableHeader>
        <TableBody>{ranked.length === 0 ? <TableRow><TableCell colSpan={6} className="py-8">
          <div role="status" className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <span>No services match "{search}"</span>
            <Button variant="outline" size="sm" onClick={() => onSearchChange("")}>Clear</Button>
          </div>
        </TableCell></TableRow> : ranked.map(({ current, previous: before, delta }) => <TableRow
          key={current.service} tabIndex={0} role="button" aria-label={`Filter to ${current.service}`}
          className="cursor-pointer motion-safe:transition-colors motion-safe:duration-200 focus-visible:bg-accent hover:bg-accent/50"
          onClick={() => onSelect(current.service)}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(current.service); } }}>
          <TableCell className="font-semibold">{titleCase(current.service)}</TableCell>
          <TableCell><Badge variant={current.status === "Worsening" ? "destructive" : "secondary"}
            className={current.status === "Worsening" ? "bg-destructive text-destructive-foreground" :
              current.status === "Slow, stable" ? "bg-warning text-warning-foreground" : "bg-secondary text-secondary-foreground"}>{current.status}</Badge></TableCell>
          <TableCell><span className="tabular-nums">{rate(current.errorRate)}</span> <Delta value={before ? delta : null} /></TableCell>
          <TableCell><span className="tabular-nums">{latency(current.meanDailyP95)}</span> <Delta
            value={before?.meanDailyP95 != null && current.meanDailyP95 != null ? current.meanDailyP95 - before.meanDailyP95 : null}
            suffix="ms" /></TableCell>
          <TableCell className="tabular-nums">{number(current.requests)}</TableCell>
          <TableCell className="tabular-nums">{money(current.cost)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      <p className="mt-3 text-xs text-muted-foreground">Δ compares this range with the preceding equal-length period. Select a row to focus on a service.</p>
    </CardContent>
  </Card>;
}
