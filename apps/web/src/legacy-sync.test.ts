import { readFileSync } from "node:fs";
import { profile } from "@allabadi/content";
import { describe, expect, it } from "vitest";

// The 3D site is imported as-is from the design artifact, so its project and CV data can drift from
// packages/content (the source the AI guide and the API read). Fail the build when they disagree.
const js = readFileSync(new URL("./legacy/content.js", import.meta.url), "utf8");
const dash = (s: string) => s.replace(/[–—]/g, "-");

describe("imported site matches packages/content", () => {
  const works = [
    ...js.matchAll(/\{id:'([^']+)',name:'([^']+)',kind:[^,]+,(?:small:true,)?role:'([^']+)',line:'([^']+)'/g),
  ].map(([, id, name, role, line]) => ({ id, name, role: dash(role ?? ""), line }));

  it("shows the same projects with the same roles and one-line summaries", () => {
    expect(works.length).toBeGreaterThan(0);
    expect(works).toEqual(profile.projects.map((p) => ({ id: p.id, name: p.name, role: dash(p.role), line: p.line })));
  });

  it("shows the same experience in the CV", () => {
    const exp = js.match(/exp:\[(.*?)\]\],\s*skills:/s)?.[1] ?? "";
    const rows = [...exp.matchAll(/\['([^']+)','([^']+)','([^']+)'/g)].map(([, t, w]) => [t, dash(w ?? "")]);
    expect(rows).toEqual(profile.experience.map((e) => [e.title, dash(e.where)]));
  });

  it("states the same availability", () => {
    expect(js).toContain(`availability:'${profile.availability}'`);
  });

  it("keeps CV certifications in sync with profile.credentials", () => {
    const certsRaw = js.match(/certs:\[(.*?)\]\};/s)?.[1]?.trim() ?? "";
    const certCount = certsRaw ? [...certsRaw.matchAll(/\['[^']+'/g)].length : 0;
    expect(certCount).toBe(profile.credentials.length);
  });
});
