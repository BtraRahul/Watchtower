import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { createApiRouter } from "../server/routes/api.routes";
import type { UsageRow } from "../server/types";

const fixture: UsageRow = {
  date: "2026-10-01", service: "search", region: "test",
  requests: 100, errors: 1, p95_ms: 100, cost_usd: 1,
};

type RouteHandler = (request: Request, response: Response) => void;
type RouteLayer = { route?: { path: string; stack: { handle: RouteHandler }[] } };

describe("API query validation", () => {
  it.each(["2026-02-30", "October 1"])("returns 400 for bad date %s", (startDate) => {
    const router = createApiRouter([fixture], []);
    const route = (router as unknown as { stack: RouteLayer[] }).stack
      .find((layer) => layer.route?.path === "/summary")?.route;
    expect(route).toBeDefined();

    const status = vi.fn();
    const json = vi.fn();
    const response = { status: (code: number) => { status(code); return response; }, json } as unknown as Response;
    route!.stack[0].handle({ query: { startDate } } as unknown as Request, response);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({ error: expect.stringContaining("startDate:") });
  });
});
