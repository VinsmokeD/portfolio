# Hack The Box and TryHackMe stats

`GET /api/training` returns `{ profiles: [{ platform, handle, url, rank, points, solved, badges, topPercent }] }`. It is
public data, refreshed by the hourly cron and read from D1. If a site is down, the last good values stay. Free.

## TryHackMe

No key is needed. Set `THM_USERNAME` in `apps/api/wrangler.jsonc`, and keep the profile public (TryHackMe > Settings >
Profile privacy).

## Hack The Box

1. `HTB_PROFILE_ID` is the id at the end of the public profile address
   (`profile.hackthebox.com/profile/<id>`), and `HTB_HANDLE` the name to show. Both are already set.
2. **(you)** For rank, points and owns, create a free App Token: HTB > Account Settings > App Tokens. Give it the
   shortest expiry you are happy to renew, then store it as a secret:
   `pnpm wrangler secret put HTB_APP_TOKEN`. Without a token, the page still links to the profile.

Both APIs are unofficial and can change. When they do, the page keeps the last good values.
