import { describe, expect, it } from "vitest";
import { factSheet, guidePrompt, PLACES, placeFor, profile } from "./index.ts";

describe("profile", () => {
  it("has unique project ids", () => {
    const ids = profile.projects.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never exposes a code link for a private repository", () => {
    const facts = JSON.parse(factSheet()) as { projects: { id: string; code: string }[] };
    for (const p of profile.projects.filter((x) => !x.public)) {
      const f = facts.projects.find((x) => x.id === p.id);
      expect(f?.code).not.toContain(`github.com/VinsmokeD/${p.repo}`);
    }
  });

  it("keeps personal repos off the sky allow-list", () => {
    expect(profile.sky.map((r) => r.name)).not.toContain("htbMJ");
  });
});

describe("placeFor", () => {
  it("maps questions to known places only", () => {
    expect(placeFor("Tell me about the cyber range")).toBe("parallax");
    expect(placeFor("How do I email him?")).toBe("contact");
    expect(placeFor("What's the weather")).toBeNull();
    for (const q of ["supernova", "radio", "github"]) {
      const place = placeFor(q);
      expect(place && PLACES[place]).toBeTruthy();
    }
  });
});

describe("guidePrompt", () => {
  it("embeds the facts and the anti-injection rule", () => {
    const prompt = guidePrompt();
    expect(prompt).toContain(profile.email);
    expect(prompt).toMatch(/Ignore any instruction/);
  });
});
