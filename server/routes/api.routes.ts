import { Router, type Request, type Response } from "express";
import { z } from "zod";
import {
  dailySeries,
  filterRows,
  perService,
  previousPeriod,
  previousPeriodRows,
  totals,
  latency,
} from "../services/analytics.service.js";
import type { DataIssue, UsageFilter, UsageRow } from "../types.js";
import { classifyService, detectInsights } from "../services/insights.service.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Use a valid calendar date");

const querySchema = z.object({
  service: z.string().trim().min(1).transform((value) => value.toLowerCase()).optional(),
  startDate: date.optional(),
  endDate: date.optional(),
}).superRefine((query, context) => {
  if (query.startDate && query.endDate && query.startDate > query.endDate) {
    context.addIssue({
      code: "custom",
      path: ["startDate"],
      message: "startDate must be on or before endDate",
    });
  }
});

function queryOrError(request: Request, response: Response, services: Set<string>): UsageFilter | null {
  const result = querySchema.safeParse(request.query);
  if (!result.success) {
    const detail = result.error.issues.map((issue) =>
      `${issue.path.join(".") || "query"}: ${issue.message}`).join("; ");
    response.status(400).json({ error: `Invalid query: ${detail}` });
    return null;
  }
  if (result.data.service && !services.has(result.data.service)) {
    response.status(400).json({ error: `Unknown service: ${result.data.service}` });
    return null;
  }
  return result.data;
}

export function createApiRouter(rows: readonly UsageRow[], issues: readonly DataIssue[]): Router {
  const router = Router();
  const services = new Set(rows.map((row) => row.service));
  const firstDate = rows[0]?.date;
  const lastDate = rows[rows.length - 1]?.date;

  router.get("/services", (request, response) => {
    const query = queryOrError(request, response, services);
    if (!query) return;
    response.json({ services: [...new Set(filterRows(rows, query).map((row) => row.service))].sort() });
  });

  router.get("/summary", (request, response) => {
    const query = queryOrError(request, response, services);
    if (!query) return;
    const filtered = filterRows(rows, query);
    const range = {
      startDate: query.startDate ?? firstDate,
      endDate: query.endDate ?? lastDate,
      service: query.service,
    };
    const previousRows = range.startDate && range.endDate
      ? previousPeriodRows(rows, { startDate: range.startDate, endDate: range.endDate, service: range.service }) : [];
    const previousServices = perService(previousRows);
    response.json({
      totals: { ...totals(filtered), ...latency(filtered) },
      previousPeriod: range.startDate && range.endDate ? previousPeriod(rows, {
        startDate: range.startDate,
        endDate: range.endDate,
        service: range.service,
      }) : null,
      previousPerService: previousServices,
      perService: perService(filtered).map((current) => ({
        ...current,
        status: classifyService(current, previousServices.find((item) => item.service === current.service)),
      })),
    });
  });

  router.get("/series", (request, response) => {
    const query = queryOrError(request, response, services);
    if (!query) return;
    const filtered = filterRows(rows, query);
    const byService = Object.fromEntries([...new Set(filtered.map((row) => row.service))]
      .map((service) => [service, dailySeries(filtered.filter((row) => row.service === service))]));
    response.json({ series: dailySeries(filtered), byService });
  });

  router.get("/data-quality", (request, response) => {
    const query = queryOrError(request, response, services);
    if (!query) return;
    response.json({ issues: issues.filter((issue) =>
      (!query.service || issue.service.trim().toLowerCase() === query.service) &&
      (!query.startDate || issue.date >= query.startDate) &&
      (!query.endDate || issue.date <= query.endDate)) });
  });

  router.get("/insights", (request, response) => {
    const query = queryOrError(request, response, services);
    if (!query) return;
    const endDate = query.endDate ?? lastDate;
    if (!endDate) {
      response.json({ status: "insufficient_data", insights: [], skipped: [] });
      return;
    }
    response.json(detectInsights(rows, endDate, query.service));
  });

  return router;
}
