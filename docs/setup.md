# Deployment checklist

This package was verified locally. No infrastructure changes are included in the local test results. The initial configuration deliberately keeps the test widget until a real public origin is available. The offline preview needs no keys or account.

## Local development

Use Node 26.14 or later and the pinned pnpm version. From the source directory, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm run ci
pnpm --filter @allabadi/api exec wrangler d1 migrations apply DB --local
pnpm --filter @allabadi/api exec wrangler dev --local --port 8787
```

Open the local Worker on port 8787 for the complete built site. The Astro-only development server is available through `pnpm --filter @allabadi/web dev`. The browser tests use the local Worker and local database. Their default port is 8787. If busy, set `PORTFOLIO_TEST_PORT` to a separate unused port. Set `PW_CHROMIUM_PATH` to an installed Chrome executable or install the Playwright Chromium runtime, then run `pnpm --filter @allabadi/e2e run e2e --workers=1 --retries=0`.

The original project includes a remote AI binding. Keep the model off or unconfigured in local work. The automated tests use fixtures and local bindings. Keep real credentials out of test fixtures, source files and browser code.

## Rebuild the portable file

Run `pnpm run build:preview` from the root after a successful site build. This uses the compiled web output and the imported scene. Run `pnpm run test:preview` with the same Chromium installation used by the browser suite. The test loads the file with networking disabled and checks the two languages, project navigation, guide, CV, filters and 3D controls. Regenerate the file whenever the source, translations, fonts or PDF change.

## Before any public deployment

- Obtain Mahmoud's approval for publishing, account changes or infrastructure work. Keep paid features off.
- Confirm the text for Tfaddal, Hayyan Splunk and Examination Platform. Ensure no team contribution or certification has been added without confirmation. Review the CV and public contact details.
- Confirm the exact public HTTPS origin. Use the same value, without a trailing slash, for the build's `SITE_URL`, Worker public configuration and production environment. The build generates the canonical URL, sitemap, robots file and security contact URL together.
- Use the correct free-tier Worker and D1 binding. Review the target database and its existing retention settings. Migration 0003 adds a refresh lease table. Preserve the previous serving version and a recoverable database backup.
- Register the real Turnstile widget for the approved hostname. Set the public site key in Worker configuration and store the matching secret only in Worker secrets. Use a high-entropy session secret of at least 32 characters. Configure the challenge hashes only if the challenge will be live.
- Set `AI_PROVIDER` to `off` or `workers-ai`. The configured hard ceiling is 250 questions per UTC day. Review actual free usage before enabling online answers. Keep the optional music and presence identifiers empty unless sharing live activity is intentional.
- Configure least-privilege deployment credentials in protected environments. Restrict production to the main branch. The existing workflow deploys on approved main pushes and can create preview versions from same-repository pull requests. Review these triggers before connecting a repository.
- Run `node scripts/check-release.mjs` with the production origin configured. This checks public settings and does not read remote secrets. Then run the CI and browser checks. A passing preflight cannot confirm ownership, DNS, TLS, key validity or actual provider limits.
- After an approved release, verify the served HTTPS certificate, redirects, response headers, public URLs, consent flow, CV, privacy text and scheduled refreshes. Check free-tier usage. If a critical path fails, restore the previous Worker and static assets together and investigate on a private preview.

## Network scope

The checked-in configuration covers the application's response policy, same-origin access, external service calls and rate bindings. Actual DNS records, TLS certificates, account firewall rules, CDN configuration and WAF settings belong to the hosting account. No account settings were changed or remotely tested. Review any custom-domain settings separately before making claims about them.
