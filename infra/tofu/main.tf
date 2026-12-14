locals {
  has_domain = var.domain != ""
  # The Worker lives at <worker>.<account subdomain>.workers.dev and previews at <alias>-<worker>.<same>,
  # so allow the account subdomain (Turnstile includes subdomains). Without it, allow workers.dev as a
  # whole: the API still refuses tokens solved on any hostname but the one it is serving.
  workers_host = var.workers_subdomain != "" ? "${var.workers_subdomain}.workers.dev" : "workers.dev"
  hostnames    = local.has_domain ? [var.domain, local.workers_host] : [local.workers_host]
}

# Bot check for the AI guide and the CTF. Free. Works on workers.dev and on a custom domain.
resource "cloudflare_turnstile_widget" "site" {
  account_id = var.account_id
  name       = "${var.worker_name} portfolio"
  domains    = local.hostnames
  mode       = "invisible"
}

# Everything below exists only once a custom domain is on Cloudflare.
data "cloudflare_zone" "site" {
  count = local.has_domain ? 1 : 0
  filter = {
    name = var.domain
  }
}

locals {
  zone_id = local.has_domain ? data.cloudflare_zone.site[0].zone_id : null
  # Free-plan zone settings: modern TLS only, HTTPS everywhere.
  zone_settings = {
    always_use_https         = "on"
    automatic_https_rewrites = "on"
    min_tls_version          = "1.2"
    tls_1_3                  = "on"
    ssl                      = "strict"
    browser_check            = "on"
  }
}

resource "cloudflare_zone_setting" "site" {
  for_each   = local.has_domain ? local.zone_settings : {}
  zone_id    = local.zone_id
  setting_id = each.key
  value      = each.value
}

resource "cloudflare_zone_dnssec" "site" {
  count   = local.has_domain ? 1 : 0
  zone_id = local.zone_id
  status  = "active"
}

resource "cloudflare_workers_custom_domain" "site" {
  count      = local.has_domain ? 1 : 0
  account_id = var.account_id
  zone_id    = local.zone_id
  hostname   = var.domain
  service    = var.worker_name
}

# WAF custom rules (the free plan allows five).
resource "cloudflare_ruleset" "waf" {
  count   = local.has_domain ? 1 : 0
  zone_id = local.zone_id
  name    = "portfolio custom rules"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [
    {
      description = "Only the API accepts writes"
      expression  = "(not http.request.method in {\"GET\" \"HEAD\" \"OPTIONS\"} and not starts_with(http.request.uri.path, \"/api/\"))"
      action      = "block"
      enabled     = true
    },
    {
      description = "Challenge automated traffic to the AI guide"
      expression  = "(starts_with(http.request.uri.path, \"/api/ask\") and cf.client.bot)"
      action      = "managed_challenge"
      enabled     = true
    },
  ]
}
