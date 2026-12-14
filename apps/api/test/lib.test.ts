import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSse } from "../src/lib/ai.ts";
import { safeEqual } from "../src/lib/crypto.ts";
import { gradeHeaders } from "../src/lib/headers.ts";
import { verifyTurnstile } from "../src/lib/turnstile.ts";
import { kindOf } from "../src/routes/attacks.ts";

describe("gradeHeaders", () => {
  it("gives A+ to a fully hardened response", () => {
    const h = new Headers({
      "content-security-policy": "default-src 'self'; script-src 'self'; frame-ancestors 'none'",
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": "camera=()",
      "cross-origin-opener-policy": "same-origin",
    });
    expect(gradeHeaders(h).grade).toBe("A+");
  });

  it("fails a bare response and penalises inline scripts", () => {
    expect(gradeHeaders(new Headers()).grade).toBe("F");
    const h = new Headers({ "content-security-policy": "script-src 'self' 'unsafe-inline'" });
    expect(gradeHeaders(h).checks[0]?.ok).toBe(false);
  });
});

describe("helpers", () => {
  it("classifies probes", () => {
    expect(kindOf("/wp-login.php")).toBe("wordpress");
    expect(kindOf("/.git/config")).toBe("source");
    expect(kindOf("/random")).toBe("other");
  });

  it("compares safely", () => {
    expect(safeEqual("abcd", "abcd")).toBe(true);
    expect(safeEqual("abcd", "abce")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("parses Workers AI event streams of both shapes", async () => {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(enc.encode('data: {"response":"Hel"}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n'));
        c.enqueue(enc.encode("\ndata: [DONE]\n\n"));
        c.close();
      },
    });
    let out = "";
    for await (const t of parseSse(body)) out += t;
    expect(out).toBe("Hello");
  });
});

describe("verifyTurnstile", () => {
  const REAL = "0x4AAAAAAAreal-secret-for-tests";
  const TEST = "1x0000000000000000000000000000000AA";
  const answer = (body: object) =>
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  afterEach(() => vi.restoreAllMocks());

  it("accepts a token solved on this site", async () => {
    answer({ success: true, hostname: "allabadi.example.workers.dev" });
    expect(await verifyTurnstile(REAL, "t", { hostname: "allabadi.example.workers.dev" })).toBe(true);
  });

  it("refuses a token solved on another hostname", async () => {
    answer({ success: true, hostname: "evil.example" });
    expect(await verifyTurnstile(REAL, "t", { hostname: "allabadi.example.workers.dev" })).toBe(false);
  });

  it("skips the hostname check for Cloudflare's test secrets", async () => {
    answer({ success: true, hostname: "example.com" });
    expect(await verifyTurnstile(TEST, "t", { hostname: "localhost" })).toBe(true);
  });

  it("fails closed when siteverify is unreachable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network"));
    expect(await verifyTurnstile(REAL, "t", { hostname: "allabadi.example.workers.dev" })).toBe(false);
  });
});
