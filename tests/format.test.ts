import { expect, it } from "vitest";
import { issueText, latency, matchesServiceQuery } from "../client/src/lib/format";

it("formats issue values supplied by the server", () => {
  expect(issueText({ type: "conflict", date: "2026-10-19", service: "demo", action: "quarantined",
    detail: "", values: { requests: 123456, keptService: "demo" } })).toContain("123,456-request");
  expect(issueText({ type: "negative_cost", date: "2026-10-09", service: "demo", action: "set to null",
    detail: "", values: { cost_usd: -42.5 } })).toContain("−$42.50");
});

it("groups large latency values for display", () => {
  expect(latency(1059)).toBe("1,059 ms");
});

it("matches service ids without case, spaces, or hyphens", () => {
  expect(matchesServiceQuery("payments-api", "pay")).toBe(true);
  expect(matchesServiceQuery("web-gateway", "web gate")).toBe(true);
  expect(matchesServiceQuery("Web-Gateway", "WEB-GATE")).toBe(true);
  expect(matchesServiceQuery("auth-api", "  ")).toBe(true);
  expect(matchesServiceQuery("reports", "pay")).toBe(false);
});
