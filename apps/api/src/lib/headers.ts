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
  const checks: HeaderCheck[] = [
    {
      header: "Content-Security-Policy",
      ok: csp.length > 0 && !/script-src[^;]*'unsafe-inline'/.test(csp),
      points: 30,
      note: "Set, and scripts are not allowed inline",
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
      ok: /frame-ancestors/.test(csp) || /^(deny|sameorigin)$/i.test(h.get("x-frame-options") ?? ""),
      points: 15,
      note: "frame-ancestors or X-Frame-Options",
    },
    {
      header: "Referrer-Policy",
      ok: /strict-origin|no-referrer|same-origin/.test(h.get("referrer-policy") ?? ""),
      points: 10,
      note: "Does not leak full URLs",
    },
    {
      header: "Permissions-Policy",
      ok: (h.get("permissions-policy") ?? "").length > 0,
      points: 10,
      note: "Powerful features switched off",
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
