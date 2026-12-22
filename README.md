# allabadi

[![CI](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml)
[![Security](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/VinsmokeD/portfolio/badge)](https://scorecard.dev/viewer/?uri=github.com/VinsmokeD/portfolio)

![A person in a field of red poppies under a huge turning storm cloud, with Mahmoud's name](apps/web/public/og.jpg)

Mahmoud Allabadi's portfolio: offensive security and detection engineering.

In the dark theme the home page opens on a person in a field of poppies under a turning storm, in the light theme on an
orange tree by the sea. Both themes share the same words and layout. Every security project has a page where you can run an
attack on the left and watch the detection on the right. The logo is a maze, and you can play it.

The pictures were made for this site in Blender and with our own cloud renderer. The pages are static and carry very little
script, so they are smooth on any device. The small API runs on one Cloudflare Worker. Everything runs on free tiers.

```sh
pnpm install          # Node 26, pnpm 12
pnpm dev              # site on :4321, API on :8787
pnpm run ci           # lint, types, tests, build and checks: what CI runs
pnpm e2e              # browser tests against the real Worker
```

- [How it is built and secured](docs/ARCHITECTURE.md)
- [Decisions and why](docs/DECISIONS.md)
- [Plan and open items](docs/PLAN.md)
- [Changing the content](docs/CONTENT_GUIDE.md)
- [Going live for free](docs/setup.md), [live status](docs/presence.md), [Hack The Box and TryHackMe](docs/training.md)
- [Security policy](SECURITY.md), [contributing](CONTRIBUTING.md)
- Working on it with an AI agent: [AGENTS.md](AGENTS.md)

The code is under the [MIT licence](LICENSE). Mahmoud's name, logo, CV, texts and pictures are not: see
[NOTICE.md](NOTICE.md).
