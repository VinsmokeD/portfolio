/**
 * Puts this repository's GitHub settings where they should be. Everything here is free and can be undone in Settings.
 * Safe to run again: it only sets values. Needs the GitHub CLI (https://cli.github.com), signed in as the owner.
 *
 *   node scripts/github-settings.mjs          shows what it would do
 *   node scripts/github-settings.mjs --apply  does it
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const REPO = "repos/VinsmokeD/portfolio";
const apply = process.argv.includes("--apply");

const gh = (method, path, body) => {
  const args = ["api", "-X", method, path, ...(body ? ["--input", "-"] : [])];
  const { status, stdout, stderr, error } = spawnSync("gh", args, {
    encoding: "utf8",
    input: body && JSON.stringify(body),
  });
  if (error) {
    console.error("The GitHub CLI is missing. Install it from https://cli.github.com, run `gh auth login`, try again.");
    process.exit(1);
  }
  return { ok: status === 0, text: stdout, why: stderr.trim() };
};

const ruleset = JSON.parse(readFileSync(new URL("../.github/ruleset-main.json", import.meta.url), "utf8"));
const saveRuleset = () => {
  const list = gh("GET", `${REPO}/rulesets`);
  if (!list.ok) return list;
  const old = JSON.parse(list.text).find((r) => r.name === ruleset.name);
  return old ? gh("PUT", `${REPO}/rulesets/${old.id}`, ruleset) : gh("POST", `${REPO}/rulesets`, ruleset);
};

const steps = [
  [
    "Description, no empty wiki, merged branches deleted, auto-merge and 'update branch' allowed",
    () =>
      gh("PATCH", REPO, {
        description:
          "Portfolio of Mahmoud Allabadi: offensive security and detection engineering. Real-time 3D worlds, attack and detection demos you can run, and a logo that is a maze.",
        has_wiki: false,
        allow_auto_merge: true,
        allow_update_branch: true,
        delete_branch_on_merge: true,
      }),
  ],
  [
    "Topics",
    () =>
      gh("PUT", `${REPO}/topics`, {
        names: [
          "portfolio",
          "cybersecurity",
          "offensive-security",
          "detection-engineering",
          "threejs",
          "webgl2",
          "glsl",
          "astro",
          "typescript",
          "cloudflare-workers",
          "hono",
        ],
      }),
  ],
  ["Dependabot alerts", () => gh("PUT", `${REPO}/vulnerability-alerts`)],
  ["Dependabot security updates", () => gh("PUT", `${REPO}/automated-security-fixes`)],
  ["Private vulnerability reports", () => gh("PUT", `${REPO}/private-vulnerability-reporting`)],
  ["Main branch: changes only through pull requests with green checks, no force push, no deletion", saveRuleset],
];

let failed = 0;
for (const [what, run] of steps) {
  if (!apply) {
    console.log(`would set  ${what}`);
    continue;
  }
  const { ok, why } = run();
  if (!ok) failed++;
  console.log(`${ok ? "set   " : "FAILED"}  ${what}${ok ? "" : `\n        ${why}`}`);
}
if (!apply) console.log("\nNothing changed. Run it again with --apply to do it.");
process.exitCode = failed ? 1 : 0;
