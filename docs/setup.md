# Going live for free

Nothing here asks for a card. Steps marked **(you)** need Mahmoud's own accounts.

1. **(you)** Create a free Cloudflare account. Note the account id (dashboard sidebar).
2. **(you)** Create an API token from the "Edit Cloudflare Workers" template, limited to this account.
3. Locally: `pnpm install`, then in `apps/api`: `pnpm wrangler login`, and set the secrets:

   ```sh
   openssl rand -base64 48 | pnpm wrangler secret put SESSION_SECRET
   pnpm wrangler secret put TURNSTILE_SECRET     # from `tofu output -raw turnstile_secret`, or the dashboard
   pnpm wrangler secret put CTF_FLAG_SHA256      # sha256 of each flag, comma separated
   ```
4. First deploy: `pnpm run deploy` from the repo root. Wrangler creates the D1 database and prints the
   `https://allabadi.<your-subdomain>.workers.dev` address. That address is `SITE_URL` (step 5). For a deploy from
   your PC, set it first: `$env:SITE_URL="https://allabadi.<your-subdomain>.workers.dev"` in PowerShell.
5. **(you)** Create a GitHub repository, push, and add to the `production` and `preview` environments:
   secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; variable `SITE_URL` (the address from step 4; the build
   makes canonical links, the sitemap and robots.txt from it, and production refuses to deploy without it). Require a review on `production`
   if you want to approve each deploy. Turn on secret scanning and push protection (free on public repos).
6. Optional, Turnstile through code: `cd infra/tofu && tofu init && tofu apply` with the variables in
   `example.tfvars`. Copy the site key into `TURNSTILE_SITE_KEY`.
7. Optional, Web Analytics: add the site in Cloudflare Web Analytics and paste its beacon token into the layout.

## Later, with a domain

Buy it through Cloudflare Registrar (at cost), set the GitHub variable `DOMAIN`, run the Infra workflow with
`apply`. It turns on DNSSEC, strict TLS, WAF rules, and attaches the domain to the Worker. Change the `SITE_URL` variable to the domain.
