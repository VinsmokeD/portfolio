import { detect, type LogEvent, type Rule } from "./detect.ts";

/** A made-up lab network, scanned the way SUPERNOVA does it: find ports, read banners, check, map to CVEs. */
export interface Finding {
  host: string;
  port: number;
  service: string;
  issue: string;
  /** Verified = the check itself worked. Probable = the version says so, nothing was tried. */
  sure: "verified" | "probable";
}

export const findings: readonly Finding[] = [
  {
    host: "10.0.5.10",
    port: 21,
    service: "vsftpd 2.3.4",
    issue: "CVE-2011-2523, backdoored release",
    sure: "probable",
  },
  { host: "10.0.5.10", port: 80, service: "Apache 2.4.49", issue: "CVE-2021-41773, path traversal", sure: "probable" },
  {
    host: "10.0.5.20",
    port: 445,
    service: "Samba 3.0.20",
    issue: "CVE-2007-2447, command execution",
    sure: "probable",
  },
  { host: "10.0.5.30", port: 21, service: "FTP", issue: "Anonymous sign-in works", sure: "verified" },
  { host: "10.0.5.40", port: 443, service: "nginx", issue: "No Strict-Transport-Security header", sure: "verified" },
];

export const HOSTS = 4;
export const PORTS = 100;

/** Connections per second the visitor can pick, slow to loud. */
export const speeds = [0.05, 0.2, 1, 5, 25, 100, 400] as const;

export const FAST: Rule = { kind: "connect", count: 15, window: 10, distinct: true };
export const SLOW: Rule = { kind: "connect", count: 30, window: 1800, distinct: true };

export interface ScanResult {
  /** Seconds the whole scan takes. */
  takes: number;
  /** Seconds until each rule fires, or null if it never does. */
  fast: number | null;
  slow: number | null;
}

export function scan(perSecond: number): ScanResult {
  const total = HOSTS * PORTS;
  const events: LogEvent[] = Array.from({ length: total }, (_, i) => ({
    t: i / perSecond,
    from: "10.0.5.200",
    kind: "connect",
    value: `${i % HOSTS}:${Math.floor(i / HOSTS)}`,
    hostile: true,
  }));
  const first = (rule: Rule) => detect(events, rule)[0]?.t ?? null;
  return { takes: total / perSecond, fast: first(FAST), slow: first(SLOW) };
}
