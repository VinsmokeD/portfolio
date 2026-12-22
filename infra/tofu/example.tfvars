# Copy to local.tfvars (git-ignored) for local runs. CI passes these as TF_VAR_* secrets.
account_id = "your-account-id"
domain     = ""
# The middle part of allabadi.<subdomain>.workers.dev, so Turnstile accepts only your own hosts.
workers_subdomain = ""
