import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../env.ts";
import { hmacHex, safeEqual } from "./crypto.ts";

export const COOKIE = "__Host-s";
const TTL_SECONDS = 30 * 60;

/** Issues a signed, short-lived session after a Turnstile check. No server-side storage needed. */
export async function issueSession(c: Context<AppEnv>): Promise<string> {
  const id = crypto.randomUUID();
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const sig = await hmacHex(c.env.SESSION_SECRET, `${id}.${exp}`);
  setCookie(c, COOKIE, `${id}.${exp}.${sig}`, {
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "Strict",
    maxAge: TTL_SECONDS,
  });
  return id;
}

export async function readSession(c: Context<AppEnv>): Promise<string | null> {
  const raw = getCookie(c, COOKIE);
  if (!raw) return null;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.\d{10}\.[a-f0-9]{64}$/.test(raw)) return null;
  const [id, exp, sig] = raw.split(".");
  const remaining = Number(exp) - Math.floor(Date.now() / 1000);
  if (!id || !exp || !sig || remaining <= 0 || remaining > TTL_SECONDS || !(c.env.SESSION_SECRET?.length >= 32))
    return null;
  const expected = await hmacHex(c.env.SESSION_SECRET, `${id}.${exp}`);
  return safeEqual(sig, expected) ? id : null;
}
