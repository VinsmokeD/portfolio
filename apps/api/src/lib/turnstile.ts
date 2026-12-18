import type { Env } from "../env.ts";

export const ACTION = "portfolio_session";
const localHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function configured(env: Env, origin: URL): boolean {
  if (!(env.SESSION_SECRET?.length >= 32) || !env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) return false;
  if (localHosts.has(origin.hostname)) return true;
  // The deployment URL and the validated host must agree. Do not offer test widgets on previews.
  return (
    origin.protocol === "https:" &&
    origin.origin === new URL(env.SITE_URL).origin &&
    !/^[123]x0{8}/.test(env.TURNSTILE_SITE_KEY) &&
    !/^[123]x0{8}/.test(env.TURNSTILE_SECRET)
  );
}

interface Verdict {
  success?: boolean;
  hostname?: string;
  action?: string;
}
export function validChallenge(data: Verdict, hostname: string): boolean {
  if (data?.success !== true) return false;
  if (localHosts.has(hostname) && data.hostname === "localhost" && data.action === "test") return true;
  return data.hostname === hostname && data.action === ACTION;
}

export async function verifyTurnstile(secret: string, token: string, hostname: string): Promise<boolean> {
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    return res.ok && validChallenge(await res.json<Verdict>(), hostname);
  } catch {
    return false;
  }
}
