---
name: go-live
description: Put the portfolio online for free on Cloudflare Workers through GitHub. Use only when Mahmoud says he wants to go live; every account step is his.
---

# Go live (free)

Full reference: `docs/setup.md`, `docs/presence.md`, `docs/training.md`. Rules: zero cost, no card, secrets never in
chat or files. Ask Mahmoud before each step marked (Mahmoud) and before the first deploy.

## 0. Code on GitHub
- The empty public repo https://github.com/VinsmokeD/portfolio exists. If `git remote -v` shows nothing:
  `git remote add origin https://github.com/VinsmokeD/portfolio.git` then `git push -u origin main` (with his OK).
- (Mahmoud) Repo Settings > Code security: turn on secret scanning and push protection (free on public repos).

## 1. Cloudflare (Mahmoud)
- Free account at https://dash.cloudflare.com/sign-up. No card. Note the Account ID.
- API token from the "Edit Cloudflare Workers" template, limited to this account.

## 2. Secrets (Mahmoud types them; never paste them into chat)
In `apps/api`, after `pnpm wrangler login`:
```sh
openssl rand -base64 48 | pnpm wrangler secret put SESSION_SECRET
pnpm wrangler secret put TURNSTILE_SECRET      # from the Turnstile widget (dashboard or `tofu output -raw turnstile_secret`)
pnpm wrangler secret put CTF_FLAG_SHA256       # sha256 of each real flag, comma separated
pnpm wrangler secret put LASTFM_API_KEY        # optional, Apple Music via Last.fm
pnpm wrangler secret put HTB_APP_TOKEN         # optional, Hack The Box stats
```
On Windows without openssl: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` and paste
the output into the wrangler prompt.

## 3. Public values in `apps/api/wrangler.jsonc`
`TURNSTILE_SITE_KEY` (real key; deploy refuses the test key), `DISCORD_USER_ID`, `LASTFM_USER`.

## 4. First deploy
`pnpm run deploy` from the root. Wrangler creates the D1 database and prints `https://allabadi.<subdomain>.workers.dev`.
That is `SITE_URL`: set it as a GitHub variable (step 5). The web build reads it for canonical links, the sitemap
and robots.txt; production refuses to deploy without it. Local deploy: `$env:SITE_URL="..."` (PowerShell) first.

## 5. GitHub environments (Mahmoud)
Environments `production` and `preview`: secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; variable `SITE_URL`.
For infra: `CLOUDFLARE_INFRA_TOKEN`, `TOFU_STATE_PASSPHRASE`. After this, pushes to `main` deploy through CI.

## 6. Presence (Mahmoud, optional)
Join the Lanyard Discord server, connect Spotify in Discord, set `DISCORD_USER_ID`. Last.fm account + free scrobbler
for Apple Music. Hide switch: `.set hide true` in the Lanyard server.

## Never
Buy a domain, switch on Workers Paid or the Anthropic provider, or add a card without Mahmoud asking.
