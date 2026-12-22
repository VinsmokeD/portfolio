# Contributing

This is a personal site, so its content and design are Mahmoud's to decide. Bug reports, accessibility problems and
fixes are welcome.

1. For a bug or an idea, [open an issue](https://github.com/VinsmokeD/portfolio/issues/new/choose). For a security
   problem, follow the [security policy](SECURITY.md) instead.
2. For a fix, fork the repository and work on a branch. You need Node 26 and pnpm 12.

   ```sh
   pnpm install
   pnpm dev        # site on :4321, API on :8787
   pnpm run ci     # must pass: lint, types, tests, build and checks on the built pages
   pnpm e2e        # browser tests, after a build
   ```

3. Open a pull request against `main` that does one thing, and say why. Add a test when behaviour changes.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it is built, and [AGENTS.md](AGENTS.md) lists the rules the
code follows. Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).
