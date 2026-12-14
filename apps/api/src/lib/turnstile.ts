/** Cloudflare's published test secrets (always pass, always fail, token already spent). */
const TEST_SECRET = /^[123]x0{31}AA$/;

interface Siteverify {
  success?: boolean;
  hostname?: string;
}

/**
 * Verifies a Cloudflare Turnstile token server-side. Turnstile is free.
 * The token must also come from this site's own hostname, so a token solved on
 * another page that uses the same site key is refused.
 */
export async function verifyTurnstile(
  secret: string,
  token: string,
  opts: { ip?: string | undefined; hostname?: string | undefined } = {},
): Promise<boolean> {
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (opts.ip) body.append("remoteip", opts.ip);
  let data: Siteverify;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    data = (await res.json()) as Siteverify;
  } catch {
    return false;
  }
  if (data.success !== true) return false;
  // Test secrets report a placeholder hostname, so the check only applies to real keys.
  if (opts.hostname && !TEST_SECRET.test(secret) && data.hostname !== opts.hostname) return false;
  return true;
}
