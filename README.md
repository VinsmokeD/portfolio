# Mahmoud Allabadi · Portfolio

Mahmoud Allabadi's portfolio: a cinematic WebGL night scene, a small security-minded edge API, and the
automation around them. Runs entirely on free tiers.

## Portfolio v16

![Design study for the dual lab view and project index](design/site/screens/v16/panels.svg)

[Open the design notes](docs/handoff/V16.md) · [Download the standalone HTML](https://github.com/VinsmokeD/portfolio/raw/refs/heads/design/portfolio-v16/design/preview/Mahmoud-Allabadi-Portfolio-v16.html)

The About section compares both sides of the same lab exercise. Choose Cyber range or AI security and follow the example to its case study. The project index has filters for security and product work. The archive, repository list and dialogs share the same reading surface and project illustrations.

The standalone edition includes the English and Arabic readers, a local guide and the original CV. Open it in a browser after downloading. GitHub’s code viewer displays the file as text.

## Development

**Continuing this project with an AI agent?** Start with [AGENTS.md](AGENTS.md), then
[docs/handoff/PLAN.md](docs/handoff/PLAN.md).

```sh
pnpm install          # Node 26 LTS, pnpm 12
pnpm dev              # site on :4321, API via `pnpm --filter @allabadi/api dev` on :8787
pnpm run ci           # lint, typecheck, test, build: exactly what CI runs
pnpm import:legacy design/site/index.html   # re-import the 3D design source
```

- [Handoff: plan, decisions, how to continue](docs/handoff/README.md)
- [Architecture and security](docs/ARCHITECTURE.md)
- [Going live for free](docs/setup.md)
- [Live presence: Discord, Spotify, Apple Music](docs/presence.md)
- [Hack The Box and TryHackMe stats](docs/training.md)
- [Security policy](SECURITY.md)
- Design source: `design/site/index.html` · Brand: `design/brand/` (brand book: `design/brand/guide/index.html`)
