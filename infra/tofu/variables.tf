variable "cloudflare_api_token" {
  description = "Token scoped to this account: Turnstile edit, and Zone DNS/Settings/WAF edit for the domain."
  type        = string
  sensitive   = true
}

variable "account_id" {
  description = "Cloudflare account id."
  type        = string
}

variable "state_passphrase" {
  description = "Passphrase that encrypts the state file. At least 16 characters. Keep it in a password manager and in GitHub secrets."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.state_passphrase) >= 16
    error_message = "Use a passphrase of at least 16 characters."
  }
}

variable "worker_name" {
  description = "Name of the Worker that serves the site (wrangler.jsonc name)."
  type        = string
  default     = "allabadi"
}

variable "workers_subdomain" {
  description = "Your account's workers.dev subdomain (the middle part of allabadi.<subdomain>.workers.dev). Optional."
  type        = string
  default     = ""
}

variable "domain" {
  description = "Custom domain already on Cloudflare, e.g. allabadi.dev. Leave empty to stay on the free workers.dev address."
  type        = string
  default     = ""
}
