# Continue this project in Google Antigravity (Windows)

Antigravity reads three things from this folder automatically, in the App, the IDE and the CLI (`agy`):

- `AGENTS.md`: always loaded, every turn. The project summary and hard rules.
- `.agents/rules/*.md`: loaded when relevant (brand and look, copy and facts, platform, design source).
- `.agents/skills/*/SKILL.md`: step-by-step procedures (`import-site`, `visual-check`, `rebuild-brand`, `go-live`).
  In the App and CLI type `/` and the skill name, or just ask and the agent picks the skill.

Nothing needs to be imported by hand: open the folder and it is all there.

## 1. Install the tools (once)

Open PowerShell and run:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS        # Node 26 LTS
winget install Python.Python.3.13       # only needed to rebuild brand assets
```

Close and reopen PowerShell, then:

```powershell
npm install -g pnpm@12
node --version; pnpm --version; git --version
```

## 2. Install Antigravity

Pick one (they share the same project rules):

- **Antigravity App** (recommended): download the Windows x64 installer from https://antigravity.google/download,
  run it, sign in with your Google account in the browser.
- **Antigravity CLI (`agy`)**, in PowerShell:

  ```powershell
  irm https://antigravity.google/cli/install.ps1 | iex
  agy --version
  ```
- **Antigravity IDE**: from the same download page, section "Antigravity IDE".

## 3. Open the project

The project folder is a normal Git repository with the full history (branch `main`).

- **App:** click the **New Project** icon (folder with a plus) in the left sidebar, click **Add Folder**, pick the
  `Portofolio` folder, click **Create**. Choose **Local mode**.
- **CLI:**

  ```powershell
  cd $HOME\Projects\Portofolio
  agy
  ```

  Choose "Yes, I trust this folder", then "Google OAuth" to sign in (first time only).
- **IDE:** File > Open Folder > `Portofolio`, then open the Antigravity panel.

If Git ever says "detected dubious ownership", run once:
`git config --global --add safe.directory C:/Users/<you>/Projects/Portofolio`

## 4. Check it loaded the rules

Ask: **"What are the hard rules of this project?"** It should answer with: zero running cost, never invent facts about
Mahmoud, plain short copy, the Screen logo is final, the banned motifs, and asking before deploying.
If it doesn't, say: "Read AGENTS.md and the files in .agents/rules."

## 5. First prompts to paste

First session:

> Read AGENTS.md and docs/handoff/PLAN.md. Do Phase 0: run pnpm install, pnpm run ci and the e2e smoke test, then
> serve design/site and open it so I can see the current version. Tell me in a few lines what passes and what
> fails. Don't push, deploy or create any accounts.

Then the design work:

> Do Phase 1 of docs/handoff/PLAN.md. Bring the site closer to design/reference/target-look.jpg, working in
> design/site/index.html. Follow .agents/rules/brand-and-look.md. When you have a new version, show me desktop
> and phone screenshots of the hero and the finale, then import it with the import-site skill.

After that, continue phase by phase. For Phase 3 it will ask you about your projects; answer in your own words.

## 6. Put it on GitHub (optional, when you want)

Your empty public repo already exists: https://github.com/VinsmokeD/portfolio. From the project folder:

```powershell
git remote add origin https://github.com/VinsmokeD/portfolio.git
git push -u origin main
```

The first push opens a browser window to sign in to GitHub. Everything in the repo becomes public (it holds no
secrets). After that, CI runs on every push, and you or the agent can also work from a fresh clone:
`git clone https://github.com/VinsmokeD/portfolio.git`.

## 7. Good habits

- Let the agent commit after each working step (`git log` shows the history; nothing is lost).
- Keep terminal permission on "request review" until you trust a workflow.
- Never paste passwords, API keys or tokens into the chat. When going live, the agent will tell you which command
  to run so you type the secret yourself.
