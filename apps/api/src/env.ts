import type { Limiter } from "./do/limiter.ts";

export interface Env {
  ASSETS: Fetcher;
  AI: Ai;
  DB: D1Database;
  LIMITER: DurableObjectNamespace<Limiter>;
  PROBE_RL: RateLimit;
  SESSION_RL: RateLimit;
  ASK_RL: RateLimit;
  RUN_RL: RateLimit;

  AI_PROVIDER: "workers-ai" | "off";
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
  GITHUB_TOKEN?: string;
  LASTFM_API_KEY?: string;
  HTB_APP_TOKEN?: string;
}

export type AppEnv = { Bindings: Env; Variables: { sessionId?: string } };
