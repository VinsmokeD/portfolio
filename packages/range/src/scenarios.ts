import type { LogEvent, Rule } from "./detect.ts";

/**
 * Sample logs for the three Parallax scenarios. Written for this page, not taken from the range.
 * Each one hides an attacker among ordinary traffic that a careless rule will also flag.
 */
export interface Scenario {
  id: "web" | "bank" | "mail";
  name: string;
  attack: string;
  rule: Rule;
  /** What one event is, in words, for "at least N ...". */
  unit: string;
  source: string;
  length: number;
  events: LogEvent[];
}

const series = (
  n: number,
  start: number,
  gap: number,
  make: (i: number) => Omit<LogEvent, "t">,
  wobble = 0.18,
): LogEvent[] =>
  Array.from({ length: n }, (_, i) => ({
    ...make(i),
    // A fixed wobble, so the log looks lived in and still plays back the same every time.
    t: Math.round((start + i * gap + Math.sin(i * 12.9898 + start) * gap * wobble) * 100) / 100,
  }));

const GUESSES =
  "admin backup.zip login.old .git/config test.php config.bak phpinfo.php wp-admin api/v1/users records.sql uploads patients.csv server-status .env console staging db.sql export old portal/admin debug logs private shell.php".split(
    " ",
  );
const STAFF =
  "l.haddad o.saleh r.nasser m.khoury s.qasem y.awad h.zaid n.tamimi d.sabbagh k.mansour a.daoud t.hijazi".split(" ");

export const scenarios: readonly Scenario[] = [
  {
    id: "web",
    name: "Healthcare web app",
    attack: "The attacker guesses hidden pages on a clinic's site, two a second, and gets a stream of 404s.",
    rule: { kind: "404", count: 5, window: 10 },
    unit: "missing pages",
    source: "address",
    length: 60,
    events: [
      ...series(24, 18, 0.5, (i) => ({ from: "10.10.0.66", kind: "404", value: `/${GUESSES[i]}`, hostile: true })),
      ...series(6, 7, 0.3, (i) => ({
        from: "10.10.4.12",
        kind: "404",
        value: `/img/scan-${i + 1}.png`,
        hostile: false,
      })),
      ...series(5, 3, 12, () => ({ from: "10.10.4.31", kind: "404", value: "/favicon.ico", hostile: false })),
      ...series(4, 36, 5, (i) => ({
        from: "10.10.4.27",
        kind: "404",
        value: `/forms/${2019 + i}.pdf`,
        hostile: false,
      })),
    ],
  },
  {
    id: "bank",
    name: "Bank Active Directory",
    attack: "The attacker tries one common password against twelve accounts, slowly, so no account locks.",
    rule: { kind: "4625", count: 5, window: 10, distinct: true },
    unit: "accounts failing to sign in",
    source: "machine",
    length: 60,
    events: [
      ...series(12, 8, 4, (i) => ({ from: "WS-117", kind: "4625", value: STAFF[i] ?? "", hostile: true })),
      ...series(5, 14, 1.6, () => ({ from: "WS-042", kind: "4625", value: "f.odeh", hostile: false })),
      ...series(3, 24, 9, (i) => ({ from: "FRONT-DESK", kind: "4625", value: STAFF[i + 7] ?? "", hostile: false })),
    ],
  },
  {
    id: "mail",
    name: "Phishing campaign",
    attack: "One outside address sends the same invoice link to nine mailboxes in under a minute.",
    rule: { kind: "mail", count: 4, window: 30, distinct: true },
    unit: "mailboxes reached",
    source: "sender",
    length: 60,
    events: [
      ...series(9, 12, 3, (i) => ({
        from: "billing@invoice-desk.example",
        kind: "mail",
        value: STAFF[i] ?? "",
        hostile: true,
      })),
      ...series(6, 30, 0.4, (i) => ({
        from: "news@supplier.example",
        kind: "mail",
        value: STAFF[i + 3] ?? "",
        hostile: false,
      })),
      ...series(3, 6, 16, (i) => ({ from: "hr@partner.example", kind: "mail", value: STAFF[i] ?? "", hostile: false })),
    ],
  },
];
