import { createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
import { profile } from "@allabadi/content";
import { describe, expect, it, vi } from "vitest";
import worker from "../src/index.ts";
import { gradeHeaders } from "../src/lib/headers.ts";
import { refreshIfDue } from "../src/lib/refresh.ts";
import { readSnapshot, writeSnapshot } from "../src/lib/snapshot.ts";
import { configured, validChallenge } from "../src/lib/turnstile.ts";
import { pruneAttacks } from "../src/routes/attacks.ts";

const origin = "https://example.com";
async function request(path: string, init: RequestInit = {}) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(origin + path, init) as never, env, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}
const post = (body: string, headers: Record<string, string> = {}) =>
  request("/api/session", {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body,
  });
describe("Request policy", () => {
  it("limits browser writes to same-origin JSON", async () => {
    expect((await post("{}", { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post("{}", { "content-type": "application/json-extra" })).status).toBe(415);
    expect((await post("{}", { "content-encoding": "gzip" })).status).toBe(415);
    expect((await request("/api/health", { method: "PUT" })).status).toBe(405);
  });
  it("does not reflect submitted values in validation errors", async () => {
    const r = await post(JSON.stringify({ token: "visitor-value", extra: true }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "invalid_request" });
    expect((await post("{")).status).toBe(400);
    expect((await post(JSON.stringify({ token: "a".repeat(2049) }))).status).toBe(400);
    expect((await post(JSON.stringify({ token: "a".repeat(16400) }))).status).toBe(413);
  });
  it("keeps sessions, errors, activity and health private while allowing public snapshot reuse", async () => {
    for (const path of ["/api/session/config", "/api/presence", "/api/health", "/api/unknown"]) {
      const r = await request(path);
      expect(r.headers.get("cache-control")).toContain("no-store");
      expect(r.headers.get("referrer-policy")).toBe("no-referrer");
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
    }
    const failed = await post("{}");
    expect(failed.headers.get("cache-control")).toContain("no-store");
    expect((await request("/api/sky")).headers.get("cache-control")).toBe("public, max-age=300");
  });
  it("disables unconfigured online features and test widgets on public origins", async () => {
    expect(configured(env, new URL(env.SITE_URL))).toBe(false);
    expect(configured(env, new URL("http://localhost:8787"))).toBe(true);
    expect(await (await request("/api/session/config")).json()).toEqual({ ai: false, turnstileSiteKey: "" });
    expect((await post(JSON.stringify({ token: "test" }))).status).toBe(503);
  });
  it("binds challenge results to this site and purpose", () => {
    const ok = { success: true, hostname: "example.com", action: "portfolio_session" };
    expect(validChallenge(ok, ok.hostname)).toBe(true);
    expect(validChallenge(ok, "other.example")).toBe(false);
    expect(validChallenge({ ...ok, action: "other" }, ok.hostname)).toBe(false);
    expect(validChallenge({ ...ok, success: false }, ok.hostname)).toBe(false);
  });
  it("does not award script or frame points for unrestricted policies", () => {
    const result = gradeHeaders(new Headers({ "Content-Security-Policy": "default-src *; frame-ancestors *" }));
    expect(result.checks[0]?.ok).toBe(false);
    expect(result.checks[3]?.ok).toBe(false);
  });
});
describe("Refresh and privacy contracts", () => {
  it("coalesces simultaneous refreshes and renews expired leases", async () => {
    const now = Date.now();
    const load = vi.fn(async () => "new");
    const get = (at: number) => refreshIfDue(env.DB, "test", 20000, load, "hidden", at);
    const result = await Promise.all(Array.from({ length: 12 }, () => get(now)));
    expect(load).toHaveBeenCalledTimes(1);
    expect(result).toContain("new");
    expect(await get(now + 19999)).toBe("new");
    await get(now + 20000);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("does not serve stale personal activity on failure or accept an older writer", async () => {
    const t = Date.now();
    await writeSnapshot(env.DB, "failure-test", "old", t);
    expect(
      await refreshIfDue(
        env.DB,
        "failure-test",
        20000,
        async () => {
          throw Error("offline");
        },
        "hidden",
        t + 30000,
      ),
    ).toBe("hidden");
    await writeSnapshot(env.DB, "failure-test", "older", t + 25000);
    expect((await readSnapshot(env.DB, "failure-test"))?.value).toBe("hidden");
  });
  it("uses only current labels and visibility when reading old GitHub snapshots", async () => {
    const privateRepo = profile.sky.find((s) => !s.public);
    expect(privateRepo).toBeTruthy();
    await writeSnapshot(env.DB, "sky", [
      { name: "retired", public: true },
      { name: privateRepo?.name, public: true, label: "stale", url: "https://old.example" },
    ]);
    const { stars } = await (await request("/api/sky")).json<{
      stars: { name: string; url?: string; public: boolean }[];
    }>();
    expect(stars.map((s) => s.name)).toEqual(profile.sky.map((s) => s.name));
    expect(stars.find((s) => s.name === privateRepo?.name)?.public).toBe(false);
    expect(JSON.stringify(stars)).not.toContain("old.example");
  });
  it("does not fetch external services for a cold public visit", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    try {
      for (const route of ["sky", "training", "presence"]) expect((await request(`/api/${route}`)).status).toBe(200);
      expect(spy).not.toHaveBeenCalled();
      expect(await readSnapshot(env.DB, "presence:v2")).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });
  it("coarsens old activity and purges expired rows", async () => {
    await env.DB.prepare(
      "INSERT INTO attack_events(kind,country,colo,asn,lat,lon) VALUES ('admin','XX','AAA',1,20,30)",
    ).run();
    await env.DB.prepare("INSERT INTO attack_events(kind,at) VALUES ('old','2000-01-01T00:00:00Z')").run();
    await writeSnapshot(env.DB, "presence", "stale", Date.now() - 100000);
    const data = await (await request("/api/attacks")).json<{ events: { at: string }[] }>();
    expect(data.events[0]).toMatchObject({ country: null, colo: null, lat: null, lon: null });
    expect(data.events[0]?.at).toMatch(/:00:00Z$/);
    await pruneAttacks(env);
    expect(await env.DB.prepare("SELECT 1 FROM attack_events WHERE kind='old'").first()).toBeNull();
    expect(await readSnapshot(env.DB, "presence")).toBeNull();
  });
});
