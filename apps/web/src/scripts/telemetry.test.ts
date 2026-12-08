import { describe, expect, it } from "vitest";
import {
  type AttackEvent,
  computeProbeArcs,
  formatScoreSummary,
  summarizeAttacks,
  validateCtfInput,
} from "./telemetry.ts";

describe("validateCtfInput", () => {
  it("accepts valid handle and flag", () => {
    expect(validateCtfInput("analyst_01", "flag{the_screen_breach}")).toBeNull();
    expect(validateCtfInput("mah.moud-1", "123456")).toBeNull();
  });

  it("rejects short, invalid, or overly long handles and flags", () => {
    expect(validateCtfInput("a", "flag{valid}")).not.toBeNull();
    expect(validateCtfInput("bad handle!", "flag{valid}")).not.toBeNull();
    expect(validateCtfInput("valid_user", "short")).not.toBeNull();
    expect(validateCtfInput("valid_user", "x".repeat(129))).not.toBeNull();
  });
});

describe("summarizeAttacks", () => {
  it("groups and sorts events by descending count then kind", () => {
    const events: AttackEvent[] = [
      { at: "2026-12-08T10:00:00Z", kind: "wordpress", country: "DE", colo: "FRA", lat: 50, lon: 9 },
      { at: "2026-12-08T10:01:00Z", kind: "secrets", country: "US", colo: "IAD", lat: 39, lon: -77 },
      { at: "2026-12-08T10:02:00Z", kind: "secrets", country: null, colo: null, lat: null, lon: null },
      { at: "2026-12-08T10:03:00Z", kind: "admin", country: "NL", colo: "AMS", lat: 52, lon: 5 },
    ];
    expect(summarizeAttacks(events)).toEqual({
      total: 4,
      byKind: [
        { kind: "secrets", count: 2 },
        { kind: "admin", count: 1 },
        { kind: "wordpress", count: 1 },
      ],
    });
  });
});

describe("computeProbeArcs", () => {
  it("produces normalized horizon arcs for both geo and null-coord events", () => {
    const events: AttackEvent[] = [
      { at: "2026-12-08T10:00:00Z", kind: "secrets", country: "DE", colo: "FRA", lat: 50, lon: 9 },
      { at: "2026-12-08T10:01:00Z", kind: "admin", country: null, colo: null, lat: null, lon: null },
    ];
    const arcs = computeProbeArcs(events);
    expect(arcs).toHaveLength(2);
    for (const a of arcs) {
      expect(a.x0).toBeGreaterThanOrEqual(0.06);
      expect(a.x0).toBeLessThanOrEqual(0.78);
      expect(a.x1).toBe(0.9);
      expect(a.peak).toBeGreaterThanOrEqual(0.24);
      expect(a.peak).toBeLessThanOrEqual(0.84);
    }
  });
});

describe("formatScoreSummary", () => {
  it("formats grade and checks as plain text", () => {
    const out = formatScoreSummary({
      grade: "A+",
      score: 100,
      at: "2026-12-08T12:00:00Z",
      checks: [
        { header: "Content-Security-Policy", ok: true, points: 30, note: "Set" },
        { header: "X-Content-Type-Options", ok: false, points: 10, note: "nosniff" },
      ],
    });
    expect(out).toContain("Security headers: A+ (100/100)");
    expect(out).toContain("[PASS] Content-Security-Policy");
    expect(out).toContain("[FAIL] X-Content-Type-Options");
  });
});
