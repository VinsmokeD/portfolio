# Mahmoud Allabadi · Portfolio architecture

The [v16 handoff](handoff/V16.md) covers the interactive panels, route map, offline build and local checks. The diagram shows where a visitor request can go. Each reader page has its own URL and works with scripts disabled.

```mermaid
flowchart TD
  Visit[Visitor] --> Static[Static assets]
  Static --> Text[English and Arabic pages]
  Static --> Home[Interactive home]
  Home --> Scene[3D or still artwork]
  Home --> Local[Local guide]
  Home -->|Visible chapter| Read[Public API]
  Local -->|Explicit opt-in| Session[Verified session]
  Session -->|Allowed request| Model[Optional provider]
  Read --> Data[(D1 snapshots)]
  Jobs[Scheduled refresh] --> Data
  Session --> Limits[Rate limits and counters]
```

## What ships

The interactive portfolio, the English text profile, the Arabic profile, privacy information, error page and write-up index are static Astro outputs. The main site works before optional activity feeds arrive. All public HTML and the CV are usable without a database session. The text routes contain no executable JavaScript.

The full project also includes the original Hono API, Cloudflare Worker, D1 database migrations, rate limits and scheduled tasks. Production services were not connected or changed in this release. The downloadable HTML is a separate offline edition with local project navigation, both profiles, a local guide, the 3D artwork, embedded fonts and the original PDF.

## Measured changes

The v16 build produces 17 pages. The table uses decimal bytes. The two gzip figures compress each file independently at level 9. Direct home resources exclude images, fonts, deferred imports, API responses and connection overhead.

| Resource                                               |       v16 | Build limit | Remaining |
| ------------------------------------------------------ | --------: | ----------: | --------: |
| Production output                                      | 1,965,216 |   2,200,000 |   234,784 |
| JavaScript, gzip                                       |   249,663 |     280,000 |    30,337 |
| Home HTML and directly linked scripts and styles, gzip |    45,676 |      48,000 |     2,324 |

The importer extracts the signature path into one lazy image for the contact section and CV. Only one copy is needed per page load. A new panel can reuse the existing typography, project marks and actions. Check the direct cost of changes with `pnpm run check:dist`.

The clearest savings came from serving one verified PDF for every download, removing the client PDF generator and related chunks from production, limiting fonts to the Latin faces actually used and loading the activity module after the first render. Arabic uses the device's system typeface. These results describe file sizes. They do not establish a particular loading time, frame rate, or maximum concurrent audience.

The CI build fails over 2,200,000 total bytes, 280,000 compressed JavaScript bytes or 48,000 compressed direct home bytes. When adding a project or an asset, inspect the generated files before changing a budget. Avoid compressing images that would make a CV or diagram harder to read.

## Request and data paths

| Visitor action                       | Work performed                                                                     | Dependency and behavior on failure                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Visit the main page                  | Static HTML, local fonts, styling and content controls. The scene loads separately | WebGL unavailable or Data Saver enabled displays local artwork              |
| Open the CV directly                 | The document loads without starting WebGL or the live features                     | The PDF also has its own direct link                                        |
| Open the English or Arabic text page | HTML and CSS provide project summaries, experience, contact and CV                 | No API, model or script required to read the profile                        |
| Open About, Repositories or Contact  | The browser loads extra metadata once when a section becomes visible               | The built-in profile stays available on errors                              |
| Read the repository section          | The Worker joins stored metadata to the current approved project list              | A cold database uses the approved list. No visitor-triggered GitHub request |
| See live presence                    | Disabled feeds skip storage. Configured feeds can refresh through a shared lease   | Errors hide activity. Older snapshots never replace newer ones              |
| Open the profile guide               | The browser checks feature availability. Local answers are the default             | Online requests require explicit opt-in and a verified session              |
| View public challenge results        | The first 100 rows are ordered by solve time                                       | The public response exposes a nickname, challenge number and date           |
| Read the activity panel              | Up to 300 recent decoy events                                                      | New rows contain category and UTC hour. Display arcs are illustrative       |
| Download the offline file            | Local scripts and styles are authorized by content hashes                          | No API connection. External destinations still require a browser connection |

## Security and privacy boundaries

### Browser and static pages

The hosted policy starts with a deny-by-default content policy. First-party scripts and a verification script are allowed. An online verification frame is allowed only from the challenge origin. The host blocks embedding, inline script attributes and object content. Browser camera, microphone, location, display capture and several hardware APIs are disabled. The site sends no referring page URL. Fonts and artwork are served locally, and the page no longer requests track artwork from outside CDNs. The built-in header score checks selected response headers only. It is not an independent security assessment.

Hashed bundles have a long immutable cache lifetime. The mutable meadow backgrounds use a one-day browser lifetime. The CV is private and must revalidate. Verification responses, questions, writes, presence and errors use no-store. Cache directives do not guarantee a CDN cache hit. Every public JSON read omits session cookies, refuses redirects, shares simultaneous requests for the same path, and ends after 4.5 seconds. When no API is available, navigation, projects and the PDF still function.

### API and model

Only GET, HEAD and POST enter the API. The write path checks the origin, browser request context when present, JSON media type and a 16 KiB body limit. Route schemas limit strings, conversation turns and extra properties. Errors return short codes. The application does not log the submitted content, raw provider errors or request URLs. Automatic Worker invocation logs and traces are disabled in the release config. Cloudflare or third-party service operations may process network metadata separately.

Public origins need the configured HTTPS origin and real challenge credentials. The Worker checks the verification result, host and action before issuing a secure, HTTP-only, strict same-site signed cookie. It lasts 30 minutes. A session is renewed on demand. The UI keeps local questions out of the online conversation. Enabling the online guide starts a new conversation. The browser sends at most nine recent turns and trims whole pairs to stay within the byte limit. The server checks the turn order, owns the instructions, and bounds the model stream. Online AI is optional. The production preflight permits the free provider or off.

Session and challenge throttles bound repeated work. A Durable Object maintains a session or daily counter. Rejected attempts do not rewrite the counter and cleanup alarms are set once per window. The provider deadline is 20 seconds. The daily question cap is a request limit, not a guarantee of provider availability or token consumption. The API can be disabled independently while the local guide remains usable.

### Storage and retention

| Data                                | Retained by the application                             | Removal or refresh                                                                                     |
| ----------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Profile, projects, CV               | Committed content approved for this portfolio           | Update the source and rebuild                                                                          |
| Chat transcript                     | Current browser view. No application transcript table   | Close or reload the page. Provider policies apply if online AI is enabled                              |
| Session                             | Signed random identifier and expiry in a browser cookie | 30 minutes or clear site cookies                                                                       |
| Rate limiting                       | Rotating keyed digest and temporary window counts       | IP-derived key changes daily. Counter cleanup runs by alarm                                            |
| Activity                            | New decoy records use category and UTC hour             | Hourly task removes data more than 24 hours old. A delayed task can extend retention                   |
| Challenges                          | Nickname, challenge number and internal solve time      | Retained until removed. Old country columns are excluded from reads, new entries omit country          |
| Presence                            | Approved status and track fields for an enabled feed    | 20-second freshness. Stale activity is hidden on refresh failure. Hourly cleanup removes obsolete rows |
| Training and repository information | Last good public summaries                              | Hourly scheduled refresh. Current allow-list is reapplied on read                                      |

No remote data was removed. If upgrading an existing deployment, the new code hides old location fields on reads. Previously recorded values, provider logs or backups require a separate retention review. The activity display is a capped sample. It is unsuitable for incident statistics or an exact count of traffic.

## Scaling and failure handling

1. Static delivery absorbs ordinary profile, CV and project visits. Keep all customer-independent content there. No account is necessary for reading.
2. The initial interactive screen schedules metadata after rendering. The code sky and training queries are deferred until the corresponding sections approach. Moving between the CV and the scene does not start duplicate feeds.
3. Light devices can skip animation. The renderer waits for changes during reduced motion and wakes on focus, movement, navigation or a view change. It suspends under dialogs and in still, hidden or CV views. It limits idle rendering and clamps pixel density on wide displays.
4. The hourly job refreshes repository and training snapshots independently of visitors. Refresh failures do not prevent the retention task. Provider requests have short deadlines and reject redirects.
5. A conditional database write coordinates the optional presence refresh across Worker instances. A 20-second lease expires automatically after a crash. Followers receive a hidden status during a refresh instead of starting more upstream requests. The timestamp guard rejects older writes. A test with 12 concurrent readers observed one loader call. Twenty simultaneous reads through the public browser client shared one pending request.
6. Rate bindings limit source activity and event writes at each edge location. They are approximate, not a global spending cap. The central daily counter is used for AI. The most likely constraints at higher traffic are D1 reads for public feeds, per-location write bursts and provider quotas. Keep the optional feeds disabled when unnecessary.

### How to evaluate a future traffic increase

Record request counts, error rates and latency by route class without storing full URLs, body content or personal identifiers. Compare p50 and p95 for static routes, the data endpoints and the online guide separately. Track database rows read and written, the age of the last successful snapshots and failed scheduled jobs. Review production browser measurements on real phones and slow connections before making a capacity promise. Local tests exercise behavior and concurrency. They cannot establish global throughput.

If the API slows down, check which endpoint is consuming work. Stop optional model calls first if they account for the increase. Keep the text routes and CV available. If snapshots are stale, check the scheduler and provider configuration before shortening intervals. Revisit caching only for public fields. Do not cache activity, signed sessions, private replies or error payloads in shared storage.

## Test results

| Check                                        | Observed result                                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Build, lint, type checks and automated tasks | 10 of 10 tasks completed                                                                                                   |
| Unit and integration tests                   | 64 passed, including 31 Worker tests, 25 web tests and eight content and brand tests                                       |
| Local Chromium browser tests                 | 31 passed serially with no retries                                                                                         |
| Layout checks                                | Offline home at 320, 360, 390, 430, 768, 1024 and 1440 px. Static pages at 320, 390, 768 and 1440 px with scripts disabled |
| Guide                                        | Simulated provider verified opt-in, exclusion of earlier local questions and recovery from an incomplete stream            |
| Download                                     | Offline CV matched the original PDF byte for byte                                                                          |
| Release preflight                            | Correctly blocked the default test widget and absent production origin                                                     |
| Public deployment                            | No changes made                                                                                                            |

The browser runs used a local Chrome installation, software WebGL rendering and emulated screen sizes. They do not certify real devices, independent accessibility conformance, live provider accounts, production load or external security. A fresh online package installation was not exercised. The build used the available local dependencies. No third-party systems were scanned. No remote DNS, TLS, WAF, hosting or account changes were made.

## Verification and release

Read the [release notes](handoff/V16.md) and [deployment checklist](setup.md). Run the build, browser and offline checks before publishing. Migration 0003 adds the refresh lease table. To roll back, restore the previous Worker and matching static assets together. Leave live data intact.

### Reference documentation

- [Workers asset response headers](https://developers.cloudflare.com/workers/static-assets/headers/)
- [Server-side Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [Rate limiting and location scope](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)
- [HTTP caching directives](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
