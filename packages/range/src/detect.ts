/** One line of a log. `value` is what a rule may ask to be different each time: an account, a port, a mailbox. */
export interface LogEvent {
  /** Seconds from the start. */
  t: number;
  /** Who caused it. Rules group by this. */
  from: string;
  kind: string;
  value: string;
  hostile: boolean;
}

/** "Alert when one source does `kind` at least `count` times in `window` seconds." */
export interface Rule {
  kind: string;
  count: number;
  /** Seconds. */
  window: number;
  /** Count different values, not repeats of the same one. */
  distinct?: boolean;
}

export interface Alert {
  t: number;
  from: string;
  count: number;
  hostile: boolean;
}

/**
 * A sliding-window threshold rule, the shape most SIEM rules take. One source raises one alert at a time:
 * after it fires, it stays quiet until that source drops back under the threshold.
 */
export function detect(events: readonly LogEvent[], rule: Rule): Alert[] {
  const windows = new Map<string, LogEvent[]>();
  const firing = new Set<string>();
  const alerts: Alert[] = [];
  for (const event of [...events].sort((a, b) => a.t - b.t)) {
    if (event.kind !== rule.kind) continue;
    const recent = (windows.get(event.from) ?? []).filter((e) => event.t - e.t < rule.window);
    recent.push(event);
    windows.set(event.from, recent);
    const count = rule.distinct ? new Set(recent.map((e) => e.value)).size : recent.length;
    if (count < rule.count) firing.delete(event.from);
    else if (!firing.has(event.from)) {
      firing.add(event.from);
      alerts.push({ t: event.t, from: event.from, count, hostile: event.hostile });
    }
  }
  return alerts;
}

export interface Outcome {
  alerts: Alert[];
  /** Seconds from the attacker's first move to the first alert on them, or null if they got through. */
  caughtAfter: number | null;
  falseAlarms: number;
}

/** What a rule was worth against a log where we know who the attacker is. */
export function judge(events: readonly LogEvent[], rule: Rule): Outcome {
  const alerts = detect(events, rule);
  const caught = alerts.find((a) => a.hostile);
  const start = events.filter((e) => e.hostile).reduce((min, e) => Math.min(min, e.t), Number.POSITIVE_INFINITY);
  return {
    alerts,
    caughtAfter: caught ? caught.t - start : null,
    falseAlarms: alerts.filter((a) => !a.hostile).length,
  };
}
