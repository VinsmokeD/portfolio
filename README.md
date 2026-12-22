# allabadi

[![CI](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/ci.yml)
[![Security](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/VinsmokeD/portfolio/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/VinsmokeD/portfolio/badge)](https://scorecard.dev/viewer/?uri=github.com/VinsmokeD/portfolio)

![The carved screen at dusk, with the M in bone](apps/web/public/og.jpg)

Mahmoud Allabadi's portfolio. His logo is a carved wooden screen that is also a maze, and here it is a real 3D object:
walk around it, see each project from the attack side and the detection side, then try to get through it unseen.

The 3D scene is plain WebGL2 with no library, the pages are static, and the small API runs on one Cloudflare Worker.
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
