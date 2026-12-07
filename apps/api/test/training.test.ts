import { describe, expect, it } from "vitest";
import { shapeHtb, shapeThm } from "../src/routes/training.ts";

describe("training profiles", () => {
  it("shapes a TryHackMe public profile, nested or flat", () => {
    const nested = shapeThm("neo", {
      status: "success",
      data: { rank: 12345, topPercentage: 3, totalPoints: 9001, completedRoomsNumber: 80, badgesNumber: 12 },
    });
    expect(nested).toMatchObject({ rank: "Top 3%", points: 9001, solved: 80, badges: 12, topPercent: 3 });
    expect(nested.url).toBe("https://tryhackme.com/p/neo");
    const flat = shapeThm("neo", { rank: "Top 15%", points: "3056", rooms: 32, badges: 4, topPercent: 15 });
    expect(flat).toMatchObject({ rank: "Top 15%", points: 3056, solved: 32, badges: 4 });
  });

  it("shapes a Hack The Box profile and adds owns", () => {
    const t = shapeHtb("123", { profile: { name: "neo", rank: "Hacker", points: 40, user_owns: 10, system_owns: 7 } });
    expect(t).toMatchObject({ handle: "neo", rank: "Hacker", points: 40, solved: 17 });
    expect(t.url).toBe("https://app.hackthebox.com/profile/123");
  });

  it("survives garbage without leaking markup", () => {
    const t = shapeThm("x", { data: { rank: "<script>alert(1)</script>", totalPoints: -5, badgesNumber: "lots" } });
    expect(t.rank).not.toContain("<");
    expect(t.points).toBeNull();
    expect(t.badges).toBeNull();
    expect(shapeThm("x", { data: { rank: 0, topPercentage: 0 } })).toMatchObject({ rank: null, topPercent: null });
    expect(shapeHtb("1", null)).toMatchObject({ handle: "1", rank: null, solved: null });
  });
});
