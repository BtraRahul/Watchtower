import { useMemo, useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { AttentionBanner } from "./components/AttentionBanner";
import { DataNotes } from "./components/DataNotes";
import { MetricCards } from "./components/MetricCards";
import { ServiceTable } from "./components/ServiceTable";
import { TrendChart } from "./components/TrendChart";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Card, CardContent } from "./components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { useApi } from "./hooks/useApi";
import { titleCase } from "./lib/format";
import type { DataIssue, InsightsResponse, SeriesResponse, SummaryResponse } from "./types";

const startDate = "2026-10-24";
const endDate = "2026-10-30";
const previousStart = "2026-10-17";
const previousEnd = "2026-10-23";

function LoadingView() {
  return <div className="space-y-5" aria-label="Loading dashboard">
    <div className="h-20 animate-pulse rounded-xl bg-muted" />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">{[1, 2, 3].map((value) =>
      <Card key={value}><CardContent><div className="h-20 animate-pulse rounded-lg bg-muted" /></CardContent></Card>)}</div>
    <div className="h-64 animate-pulse rounded-xl bg-muted" />
    <div className="h-80 animate-pulse rounded-xl bg-muted" />
  </div>;
}

export default function App() {
  const [service, setService] = useState("all");
  const [tableSearch, setTableSearch] = useState("");
  const query = useMemo(() => {
    const params = new URLSearchParams({ startDate, endDate });
    if (service !== "all") params.set("service", service);
    return params.toString();
  }, [service]);
  const previousQuery = useMemo(() => {
    const params = new URLSearchParams({ startDate: previousStart, endDate: previousEnd });
    if (service !== "all") params.set("service", service);
    return params.toString();
  }, [service]);

  const services = useApi<{ services: string[] }>("/api/services");
  const summary = useApi<SummaryResponse>(`/api/summary?${query}`);
  const series = useApi<SeriesResponse>(`/api/series?${query}`);
  const attention = useApi<InsightsResponse>(`/api/insights?${query}`);
  const previousAttention = useApi<InsightsResponse>(`/api/insights?${previousQuery}`);
  const quality = useApi<{ issues: DataIssue[] }>("/api/data-quality");
  const requests = [services, summary, series, attention, previousAttention, quality];
  const loading = requests.some((request) => request.loading);
  const error = requests.find((request) => request.error)?.error;

  return <main className="mx-auto max-w-[1440px] space-y-6 px-5 py-8 lg:px-10 lg:py-10">
    <header className="wt-enter flex flex-wrap items-end justify-between gap-5 border-b pb-6">
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <ShieldCheck className="size-5 text-chart-1" /> Operations overview
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight">Watchtower</h1>
        <p className="mt-2 text-sm text-muted-foreground">Oct 24–30, 2026 <span className="mx-1">·</span> compared with Oct 17–23</p>
      </div>
      <div className="flex items-center gap-3">
        <label htmlFor="service-filter" className="text-sm font-medium">Service</label>
        <Select value={service} onValueChange={setService}>
          <SelectTrigger id="service-filter" className="w-[210px] bg-card"><SelectValue placeholder="All services" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All services</SelectItem>
            {services.data?.services.map((name) => <SelectItem key={name} value={name}>{titleCase(name)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => { setService("all"); setTableSearch(""); }}
          disabled={service === "all" && tableSearch === ""}>
          <RotateCcw className="size-4" /> Reset
        </Button>
      </div>
    </header>

    {error ? <Card className="border-destructive/40"><CardContent>
      <Alert variant="destructive" className="border-0 p-0">
        <AlertTitle>Could not load the dashboard</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
      <Button className="mt-5" onClick={() => requests.forEach((request) => request.retry())}>Retry</Button>
    </CardContent></Card> : loading || !summary.data || !series.data || !attention.data || !previousAttention.data || !quality.data ?
      <LoadingView /> : summary.data.perService.length === 0 ?
      <Card><CardContent className="py-14 text-center text-muted-foreground">No data for this range.</CardContent></Card> : <>
        <AttentionBanner result={attention.data} />
        <MetricCards summary={summary.data} attention={attention.data} previousAttention={previousAttention.data} />
        <ServiceTable rows={summary.data.perService} previous={summary.data.previousPerService}
          search={tableSearch} onSearchChange={setTableSearch} onSelect={setService} />
        <TrendChart data={series.data} service={service} insights={attention.data.insights} />
        <DataNotes issues={quality.data.issues} />
      </>}
    <footer className="pt-4 text-xs text-muted-foreground">Mean daily p95 is an average of available daily values, not an aggregate request-level p95.</footer>
  </main>;
}
