import type { Limiter } from "./do/limiter.ts";

export interface Env {
  ASSETS: Fetcher;
  AI: Ai;
  DB: D1Database;
  LIMITER: DurableObjectNamespace<Limiter>;
  EVENT_RL: RateLimit;
  PROBE_RL: RateLimit;
  SESSION_RL: RateLimit;
  ASK_RL: RateLimit;

  SITE_URL: string;
  AI_PROVIDER: "workers-ai" | "anthropic" | "off";
  AI_MODEL: string;
  AI_DAILY_QUESTIONS: string;
  TURNSTILE_SITE_KEY: string;
  DISCORD_USER_ID?: string;
  LASTFM_USER?: string;
  HTB_PROFILE_ID?: string;
  HTB_HANDLE?: string;
  THM_USERNAME?: string;

  SESSION_SECRET: string;
  TURNSTILE_SECRET: string;
  CTF_FLAG_SHA256: string;
  GITHUB_TOKEN?: string;
  ANTHROPIC_API_KEY?: string;
  LASTFM_API_KEY?: string;
  HTB_APP_TOKEN?: string;
}

export type AppEnv = { Bindings: Env; Variables: { sessionId?: string } };
