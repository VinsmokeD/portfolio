# allabadi

[![CI](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml)
[![Security](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/VinsmokeD/portfolio/badge)](https://scorecard.dev/viewer/?uri=github.com/VinsmokeD/portfolio)

![A person in a field of red poppies under a huge turning storm cloud, with Mahmoud's name](apps/web/public/og.jpg)

Mahmoud Allabadi's portfolio: offensive security and detection engineering.

The home page stands in a real-time 3D world. In the dark theme it is a storm over a field of poppies, in the light theme
a sunny street with one painted wall for each project. Every security project has a page where you can run an attack on the
left and watch the detection on the right, with a rope of red and blue threads between them. The logo is a maze, and you can
play it.

The worlds are three.js with their own shaders, the pages are static, and the small API runs on one Cloudflare Worker.
Everything runs on free tiers.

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
