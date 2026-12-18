# Mahmoud Allabadi · Portfolio

[Download the offline portfolio](https://github.com/VinsmokeD/portfolio/raw/refs/heads/design/portfolio-v16/design/preview/Mahmoud-Allabadi-Portfolio-v16.html) · [v16 release notes](docs/handoff/V16.md) · [Architecture and privacy](docs/ARCHITECTURE.md) · [Setup](docs/setup.md)

![The Parallax lab exercise and investigation shown side by side](design/site/screens/v16/about-desktop.jpg)

Open the downloaded HTML in a browser. In **About**, switch between **Cyber range** and **AI security** to see each exercise alongside the investigation or safeguard. **Try the demo** opens a simulation. **Work** filters five featured projects and links to four earlier builds.

The Astro site has English and Arabic profiles, ten project pages, two privacy pages and a downloadable CV. The main page supports a WebGL scene, a still view and a lightweight fallback. The optional Worker handles live data and verified requests. The single-file edition embeds its assets, PDF and readers and works offline.

## Develop locally

Use Node 26.14 or later and the pinned pnpm version. Run the commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm run ci
pnpm run build:preview
pnpm run test:preview
```

The [local setup guide](docs/setup.md) covers browser installation and testing the built site with a local Worker. Rebuild the preview after each release build. GitHub displays the HTML source in its file viewer. Use the download link above to run it.

## Maintain the site

Edit `design/site/index.html` for the interactive portfolio. Run `pnpm import:legacy design/site/index.html` to regenerate the Astro inputs and signature, then repeat the checks above. Keep profile facts in `packages/content/src/profile.ts`. Read [AGENTS.md](AGENTS.md) and [the current plan](docs/handoff/PLAN.md) before making changes.

- [Handoff: plan, decisions, how to continue](docs/handoff/README.md)
- [Architecture and security](docs/ARCHITECTURE.md)
- [Going live for free](docs/setup.md)
- [Live presence: Discord, Spotify, Apple Music](docs/presence.md)
- [Hack The Box and TryHackMe stats](docs/training.md)
- [Security policy](SECURITY.md)
- Design source: `design/site/index.html` · Brand: `design/brand/` (brand book: `design/brand/guide/index.html`)
