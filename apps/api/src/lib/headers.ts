export type Grade = "A+" | "A" | "B" | "C" | "D" | "F";

export interface HeaderCheck {
  header: string;
  ok: boolean;
  points: number;
  note: string;
}

/**
 * Grades a response's security headers, roughly in the spirit of public header scanners.
 * Pure function so it is easy to test; the score route feeds it the site's real headers.
 */
export function gradeHeaders(h: Headers): { grade: Grade; score: number; checks: HeaderCheck[] } {
  const csp = h.get("content-security-policy") ?? "";
  const hsts = h.get("strict-transport-security") ?? "";
  const maxAge = Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0);
  const directives = new Map<string, string[]>();
  for (const part of csp.toLowerCase().split(";")) {
    const [key, ...values] = part.trim().split(/\s+/);
    if (key && !directives.has(key)) directives.set(key, values);
  }
  const scripts = directives.get("script-src") ?? directives.get("default-src") ?? [];
  const constrained = (values: string[]) =>
    values.length > 0 && values.every((v) => ["'self'", "'none'", "https://challenges.cloudflare.com"].includes(v));
  const frames = directives.get("frame-ancestors");
  const checks: HeaderCheck[] = [
    {
      header: "Content-Security-Policy",
      ok:
        constrained(scripts) &&
        constrained(directives.get("script-src-elem") ?? scripts) &&
        constrained(directives.get("script-src-attr") ?? scripts),
      points: 30,
      note: "Scripts restricted to approved sources",
    },
    {
      header: "Strict-Transport-Security",
      ok: maxAge >= 31536000,
      points: 20,
      note: "At least one year",
    },
    {
      header: "X-Content-Type-Options",
      ok: h.get("x-content-type-options") === "nosniff",
      points: 10,
      note: "nosniff",
    },
    {
      header: "Frame protection",
      ok: frames
        ? frames.length === 1 && (frames[0] === "'none'" || frames[0] === "'self'")
        : /^(deny|sameorigin)$/i.test(h.get("x-frame-options") ?? ""),
      points: 15,
      note: "frame-ancestors or X-Frame-Options",
    },
    {
      header: "Referrer-Policy",
      ok: /^(strict-origin(-when-cross-origin)?|no-referrer|same-origin)$/.test(h.get("referrer-policy") ?? ""),
      points: 10,
      note: "Does not leak full URLs",
    },
    {
      header: "Permissions-Policy",
      ok: /(?:^|,\s*)camera=\(\)(?:,|$)/.test(h.get("permissions-policy") ?? ""),
      points: 10,
      note: "Camera access disabled",
    },
    {
      header: "Cross-Origin-Opener-Policy",
      ok: h.get("cross-origin-opener-policy") === "same-origin",
      points: 5,
      note: "same-origin",
    },
  ];
  const score = checks.reduce((s, c) => s + (c.ok ? c.points : 0), 0);
  const grade: Grade =
    score === 100 ? "A+" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  return { grade, score, checks };
}
