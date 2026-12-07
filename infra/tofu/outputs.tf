output "turnstile_site_key" {
  description = "Put this in TURNSTILE_SITE_KEY in apps/api/wrangler.jsonc."
  value       = cloudflare_turnstile_widget.site.sitekey
}

output "turnstile_secret" {
  description = "Store with: wrangler secret put TURNSTILE_SECRET"
  value       = cloudflare_turnstile_widget.site.secret
  sensitive   = true
}
