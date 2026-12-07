import { describe, expect, it } from "vitest";
import { proofItems, type TrainingProfile } from "./proof.ts";

const thm = (o: Partial<TrainingProfile> = {}): TrainingProfile => ({
  platform: "tryhackme",
  handle: "MahmoudMJL",
  url: "https://tryhackme.com/p/MahmoudMJL",
  rank: null,
  points: null,
  solved: null,
  badges: null,
  topPercent: null,
  ...o,
});
const htb = (o: Partial<TrainingProfile> = {}): TrainingProfile => ({
  ...thm(),
  platform: "hackthebox",
  handle: "VinsmokeDM",
  url: "https://profile.hackthebox.com/profile/019c57c2-9262-70f2-8d6c-1a19c9e6a68d",
  ...o,
});

describe("proofItems", () => {
  it("renders nothing without real numbers", () => {
    expect(proofItems([thm(), htb()])).toEqual([]);
  });
  it("shows a strong THM rank with rooms", () => {
    expect(proofItems([thm({ topPercent: 4, solved: 120 })])[0]?.facts).toEqual(["Top 4%", "120 rooms"]);
  });
  it("shows rooms instead of a weak THM rank", () => {
    expect(proofItems([thm({ topPercent: 23, solved: 41, badges: 9 })])[0]?.facts).toEqual(["41 rooms", "9 badges"]);
  });
  it("shows HTB rank and owns, and hides nulls", () => {
    expect(proofItems([htb({ rank: "Hacker", solved: 1 })])[0]).toMatchObject({
      glyph: "HTB",
      facts: ["Hacker", "1 own"],
    });
  });
  it("drops profiles with unexpected links", () => {
    expect(proofItems([htb({ rank: "Hacker", url: "javascript:alert(1)" })])).toEqual([]);
  });
});
