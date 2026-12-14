import { createExecutionContext, env, waitOnExecutionContext } from "cloudflare:test";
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

describe("api", () => {
  it("stores the sky once even when GitHub is down, then serves it from D1", async () => {
    const gh = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("GitHub down"));
    try {
      expect((await call("/api/sky")).status).toBe(200);
      const calls = gh.mock.calls.length;
      expect(calls).toBeGreaterThan(0);
      const again = await call("/api/sky");
      expect(again.status).toBe(200);
      expect(gh.mock.calls.length).toBe(calls);
      const body = (await again.json()) as { stars: unknown[] };
      expect(body.stars.length).toBeGreaterThan(0);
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
    const res = await call("/api/ctf/submit", {
      ...json({ handle: "eve", flag: "flag{x}" }),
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

  it("records a correct flag in the hall of fame, once", async () => {
    const cookie = await sessionCookie();
    const wrong = await call("/api/ctf/submit", json({ handle: "neo", flag: "flag{nope}" }, cookie));
    expect(await wrong.json()).toEqual({ ok: false });
    const right = await call("/api/ctf/submit", json({ handle: "neo", flag: "flag{test}" }, cookie));
    expect(await right.json()).toEqual({ ok: true, flag: 0 });
    await call("/api/ctf/submit", json({ handle: "neo", flag: "flag{test}" }, cookie));
    const hall = (await (await call("/api/ctf/hall")).json()) as { hall: { handle: string }[] };
    expect(hall.hall.filter((h) => h.handle === "neo")).toHaveLength(1);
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

  it("turns honeypot probes into anonymous attack-map events", async () => {
    const res = await call("/.env", { headers: { "cf-connecting-ip": "203.0.113.7" } });
    expect(res.status).toBe(404);
    const body = (await (await call("/api/attacks")).json()) as { events: Record<string, unknown>[] };
    expect(body.events.some((e) => e.kind === "secrets")).toBe(true);
    expect(JSON.stringify(body)).not.toContain("203.0.113.7");
  });
});
