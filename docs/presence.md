**v14 privacy update** · With no feed configured this endpoint returns a hidden status without accessing D1. A failed configured Discord lookup hides activity. Existing open tabs can display earlier data until refreshed. Album art is never downloaded by visitor browsers. Automatic cleanup runs hourly.

# Live presence: Discord, Spotify and Apple Music

`GET /api/presence` returns `{ status, doing, listening, at }`, eligible for refresh every 20 seconds on request. Free.

## Discord status and Spotify (one minute)

1. **(you)** Join the Lanyard Discord server: https://discord.gg/lanyard. Lanyard is free and open source and
   reads your public Discord presence.
2. **(you)** In Discord, connect Spotify (User Settings > Connections) and keep "Display on profile" on.
   Spotify plays then arrive through Discord, so no Spotify developer app is needed (those now require Premium).
3. Put your Discord user id (Developer Mode on, right-click your name, Copy User ID) in `DISCORD_USER_ID`
   in `apps/api/wrangler.jsonc`.

What is shown: online, idle, do not disturb or offline; "Writing code" when VS Code or another editor shares its
presence, or "Playing <game>"; the Spotify track, artist and album art. Never your custom status text, server
names, or what file you are editing.

**Hide activity on the next refresh.** in the Lanyard server, send `.set hide true`. Send `.del hide` to come back.

## Apple Music (via Last.fm)

Apple has no public "now playing" API, so the reliable free route is Last.fm scrobbling.

1. **(you)** Create a free Last.fm account and a free API key at https://www.last.fm/api/account/create.
2. **(you)** Install a scrobbler that sends Apple Music plays to Last.fm. On the Mac, QuietScrob or similar
   menu-bar apps; on iPhone, apps such as Scrobbles for Last.fm. Some are paid: pick a free one to keep cost at
   zero. iPhone scrobblers usually catch up when opened rather than live.
3. Set `LASTFM_USER` in `wrangler.jsonc` and the key as a secret: `pnpm wrangler secret put LASTFM_API_KEY`.

If Spotify is playing through Discord, it wins; otherwise a live Last.fm play is shown as Apple Music.
