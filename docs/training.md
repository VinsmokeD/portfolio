# Hack The Box and TryHackMe stats

`GET /api/training` returns `{ profiles: [{ platform, handle, url, rank, points, solved, badges, topPercent }] }`.
Public data only, cached for six hours, refreshed hourly by the cron, and the last good values are kept if a
site is down. Free.

## TryHackMe

Set `THM_USERNAME` in `apps/api/wrangler.jsonc`. No key is needed: it reads your public profile.
Your profile must be public (TryHackMe > Settings > Profile privacy).

## Hack The Box

1. Set `HTB_USER_ID` to the number in your profile URL (`app.hackthebox.com/profile/<number>`).
2. **(you)** For rank, points and owns, create a free App Token: HTB > Account Settings > App Tokens.
   Give it the shortest expiry you're happy renewing, then store it as a secret, never in the repo:
   `pnpm wrangler secret put HTB_APP_TOKEN`. Without a token the card still links to your profile.

Both sites' APIs are unofficial and can change. When they do, the card falls back to the last good values
instead of breaking.
