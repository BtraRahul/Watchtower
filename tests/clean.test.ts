import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanUsage } from "../server/services/data.service";

const row = (overrides: Record<string, unknown> = {}) => ({
  date: "2026-10-01",
  service: "search",
  region: "ap-southeast-1",
  requests: 100,
  errors: 2,
  p95_ms: 200,
  cost_usd: 10,
  ...overrides,
});

describe("cleanUsage", () => {
  it("reports the expected real dataset issues and keeps the source unchanged", () => {
    const source = readFileSync(new URL("../data/service-usage.json", import.meta.url), "utf8");
    const raw: unknown = JSON.parse(source);
    const original = structuredClone(raw);
    const { rows, issues } = cleanUsage(raw);

    expect(raw).toEqual(original);
    expect(readFileSync(new URL("../data/service-usage.json", import.meta.url), "utf8")).toBe(source);
    expect(rows).toHaveLength(239);
    expect(issues).toHaveLength(7);
    expect(issues.map(({ type, date, service }) => ({ type, date, service }))).toEqual(expect.arrayContaining([
      { type: "duplicate", date: "2026-10-12", service: "payments-api" },
      { type: "conflict", date: "2026-10-19", service: "Payments-API" },
      { type: "missing", date: "2026-10-19", service: "web-gateway" },
      { type: "negative_cost", date: "2026-10-09", service: "search" },
      { type: "null_p95", date: "2026-10-05", service: "media-resize" },
      { type: "null_p95", date: "2026-10-15", service: "auth-api" },
      { type: "out_of_order", date: "2026-10-25", service: "ledger" },
    ]));
    expect(rows.find((item) => item.date === "2026-10-19" && item.service === "payments-api")?.requests).toBe(95398);
    expect(rows.find((item) => item.date === "2026-10-09" && item.service === "search")?.cost_usd).toBeNull();
    expect(rows).toEqual([...rows].sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service)));
  });

  it("quarantines invalid counts and calendar dates", () => {
    const { rows, issues } = cleanUsage([
      row(),
      row({ date: "2026-02-30", service: "auth-api" }),
      row({ date: "2026-10-01", service: "ledger", requests: -1 }),
      row({ date: "2026-10-01", service: "payments-api", requests: 1, errors: 2 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(issues.filter((item) => item.type === "invalid")).toHaveLength(3);
  });

  it("normalizes names, drops exact duplicates, and reports a missing day", () => {
    const { rows, issues } = cleanUsage([
      row({ service: " Search " }),
      row({ service: "SEARCH" }),
      row({ date: "2026-10-03" }),
    ]);
    expect(rows.map((item) => item.service)).toEqual(["search", "search"]);
    expect(issues.map((item) => item.type)).toEqual(expect.arrayContaining(["duplicate", "missing"]));
    expect(issues.find((item) => item.type === "missing")?.date).toBe("2026-10-02");
  });

  it("uses uncontested days to resolve a conflict regardless of row order", () => {
    const good = row({ date: "2026-10-03", requests: 110, p95_ms: 210 });
    const bad = row({ date: "2026-10-03", service: "SEARCH", requests: 5000, p95_ms: 10 });
    for (const candidates of [[good, bad], [bad, good]]) {
      const { rows, issues } = cleanUsage([
        row({ date: "2026-10-01" }),
        row({ date: "2026-10-02", requests: 105 }),
        ...candidates,
      ]);
      expect(rows.find((item) => item.date === "2026-10-03")?.requests).toBe(110);
      expect(issues.filter((item) => item.type === "conflict")).toHaveLength(1);
    }
  });
});
