import { DurableObject } from "cloudflare:workers";

/**
 * Fixed-window counters, one Durable Object per key (an IP bucket, a session, or the daily AI budget).
 * SQLite-backed Durable Objects are on the Workers Free plan.
 */
export class Limiter extends DurableObject {
  /** Counts one hit. Returns whether it is within `limit` for the current window of `windowSeconds`. */
  async hit(limit: number, windowSeconds: number, now = Date.now()): Promise<{ ok: boolean; remaining: number }> {
    const window = Math.floor(now / 1000 / windowSeconds);
    const stored = (await this.ctx.storage.get<{ window: number; count: number }>("c")) ?? { window, count: 0 };
    const count = stored.window === window ? stored.count + 1 : 1;
    // Over the limit nothing is written: a flood must not eat the free storage writes.
    if (count > limit) return { ok: false, remaining: 0 };
    await this.ctx.storage.put("c", { window, count });
    // Clean up once the window has passed, so idle keys don't keep storage.
    if (count === 1) await this.ctx.storage.setAlarm(now + windowSeconds * 2000);
    return { ok: true, remaining: limit - count };
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

export async function limit(
  ns: DurableObjectNamespace<Limiter>,
  key: string,
  max: number,
  windowSeconds: number,
): Promise<boolean> {
  const stub = ns.get(ns.idFromName(key));
  const { ok } = await stub.hit(max, windowSeconds);
  return ok;
}
