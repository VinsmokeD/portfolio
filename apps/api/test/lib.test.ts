import { describe, expect, it } from "vitest";
import { parseSse } from "../src/lib/ai.ts";
import { safeEqual } from "../src/lib/crypto.ts";
import { gradeHeaders } from "../src/lib/headers.ts";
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
