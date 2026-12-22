import { createExecutionContext, env, runInDurableObject, waitOnExecutionContext } from "cloudflare:test";
import { type Cell, route } from "@allabadi/range/maze";
import { describe, expect, it, vi } from "vitest";
import worker from "../src/index.ts";
import { hmacHex } from "../src/lib/crypto.ts";
import { claimSnapshot, readSnapshot, writeSnapshot, writeSnapshotIfAbsent } from "../src/lib/snapshot.ts";

const ORIGIN = "https://example.com";
const E = env;

async function call(path: string, init: RequestInit = {}) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(ORIGIN + path, init) as never, E, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

async function sessionCookie() {
  const id = crypto.randomUUID();
  const exp = Math.floor(Date.now() / 1000) + 600;
  const sig = await hmacHex(E.SESSION_SECRET, `${id}.${exp}`);
  return `__Host-s=${id}.${exp}.${sig}`;
}

/** The moves of someone who knows the way, one every `gap` milliseconds. */
const walk = (gap: number) =>
  route.slice(1).map(([x, y], i) => {
    const [px, py] = route[i] as Cell;
    return [i * gap, x > px ? "r" : x < px ? "l" : y > py ? "d" : "u"];
  });

const json = (body: unknown, cookie?: string): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", origin: ORIGIN, ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});

describe("snapshots", () => {
  it("lets only one request claim a stale refresh", async () => {
    await writeSnapshot(E.DB, "t", { v: 1 }, 1000);
    expect(await claimSnapshot(E.DB, "t", 1000, 2000)).toBe(true);
    expect(await claimSnapshot(E.DB, "t", 1000, 2001)).toBe(false);
    expect((await readSnapshot<{ v: number }>(E.DB, "t"))?.value.v).toBe(1);
  });

  it("never replaces data with a first-run fallback", async () => {
    await writeSnapshot(E.DB, "u", { good: true });
    await writeSnapshotIfAbsent(E.DB, "u", { good: false });
    expect((await readSnapshot<{ good: boolean }>(E.DB, "u"))?.value.good).toBe(true);
  });
});

describe("limiter", () => {
  it("stops writing once the limit is reached, so a flood costs no free storage writes", async () => {
    const stub = E.LIMITER.get(E.LIMITER.idFromName("flood"));
    const now = Date.now();
    const hits = [];
    for (let i = 0; i < 5; i++) hits.push((await stub.hit(2, 60, now)).ok);
    expect(hits).toEqual([true, true, false, false, false]);
    const stored = await runInDurableObject(stub, (_, state) => state.storage.get<{ count: number }>("c"));
    expect(stored?.count).toBe(2);
    expect((await stub.hit(2, 60, now + 60_000)).ok).toBe(true);
  });
});

describe("api", () => {
  it("keeps every answer out of caches unless its route says how long it may stay", async () => {
    expect((await call("/api/session/config")).headers.get("cache-control")).toBe("no-store");
    expect((await call("/api/nothing")).headers.get("cache-control")).toBe("no-store");
    expect((await call("/api/runs")).headers.get("cache-control")).toBe("public, max-age=30");
  });

  it("stores the repositories once even when GitHub is down, then serves it from D1", async () => {
    const gh = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("GitHub down"));
    try {
      expect((await call("/api/repos")).status).toBe(200);
      const calls = gh.mock.calls.length;
      expect(calls).toBeGreaterThan(0);
      const again = await call("/api/repos");
      expect(again.status).toBe(200);
      expect(gh.mock.calls.length).toBe(calls);
      const body = (await again.json()) as { repos: unknown[] };
      expect(body.repos.length).toBeGreaterThan(0);
    } finally {
      gh.mockRestore();
    }
  });

  it("answers health with strict security headers", async () => {
    const res = await call("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=63072000");
  });

  it("rejects cross-site POSTs", async () => {
    const res = await call("/api/runs", {
      ...json({ moves: [] }),
      headers: { "content-type": "application/json", origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
  });

  it("requires a session for the AI guide", async () => {
    const res = await call("/api/ask", json({ messages: [{ role: "user", content: "hi" }] }));
    expect(res.status).toBe(401);
  });

  it("rejects a forged session", async () => {
    const res = await call(
      "/api/ask",
      json({ messages: [{ role: "user", content: "hi" }] }, "__Host-s=abc.9999999999.deadbeef"),
    );
    expect(res.status).toBe(401);
  });

  it("validates input", async () => {
    const res = await call("/api/ask", json({ messages: [] }, await sessionCookie()));
    expect(res.status).toBe(400);
  });

  it("plays a run again before counting it, and keeps only totals", async () => {
    const res = await call("/api/runs", json({ moves: walk(220) }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ms: 74 * 220, steps: 75, alerts: 0, runs: 1, unseen: 1, best: 74 * 220 });
    const seen = await call("/api/runs", json({ moves: walk(60) }));
    expect(((await seen.json()) as { alerts: number }).alerts).toBeGreaterThan(0);
    expect(await (await call("/api/runs")).json()).toEqual({ runs: 2, unseen: 1, best: 74 * 220 });
    const faster = await call("/api/runs", json({ moves: walk(200) }));
    expect(await faster.json()).toMatchObject({ runs: 3, unseen: 2, best: 74 * 200 });
    const { results } = await E.DB.prepare("SELECT * FROM maze").all();
    expect(results).toEqual([{ id: 1, runs: 3, unseen: 2, best: 74 * 200 }]);
  });

  it("refuses runs that do not reach the exit, run backwards or were never played", async () => {
    const ok = walk(220);
    const stuck = ok.map(([ms]) => [ms, "u"]);
    const back = ok.map(([, way], i) => [20_000 - i, way]);
    for (const moves of [stuck, back, walk(10)]) {
      expect((await call("/api/runs", json({ moves }))).status).toBe(422);
    }
    for (const moves of [[], ok.slice(1), ok.map(() => [0, "x"])]) {
      expect((await call("/api/runs", json({ moves }))).status).toBe(400);
    }
  });

  it("serves HTB/THM stats from storage only, never calling upstream per visit", async () => {
    const empty = (await (await call("/api/training")).json()) as { profiles: unknown[] };
    expect(empty.profiles).toEqual([]);
    await E.DB.prepare("INSERT INTO snapshots (key, body, updated_at) VALUES ('training', ?, ?)")
      .bind(JSON.stringify([{ platform: "tryhackme", handle: "MahmoudMJL", points: 10 }]), Date.now())
      .run();
    const full = (await (await call("/api/training")).json()) as { profiles: { handle: string }[] };
    expect(full.profiles[0]?.handle).toBe("MahmoudMJL");
  });

  it("counts honeypot probes without keeping who sent them", async () => {
    const res = await call("/.env", { headers: { "cf-connecting-ip": "203.0.113.7" } });
    expect(res.status).toBe(404);
    const body = (await (await call("/api/probes")).json()) as { count: number; kinds: { kind: string }[] };
    expect(body.count).toBe(1);
    expect(body.kinds).toEqual([{ kind: "secrets", count: 1 }]);
    const { results } = await E.DB.prepare("SELECT * FROM probes").all();
    expect(Object.keys(results[0] ?? {}).sort()).toEqual(["at", "country", "id", "kind"]);
  });
});
