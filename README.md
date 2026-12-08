# allabadi

Mahmoud Allabadi's portfolio: a cinematic WebGL night scene, a small security-minded edge API, and the
automation around them. Runs entirely on free tiers.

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
