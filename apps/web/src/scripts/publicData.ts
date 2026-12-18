// Public reads have one network policy. A promise is shared only until it settles.
// The browser controls freshness via the response headers, including no-store for presence.
type PublicPath =
  | "/api/sky"
  | "/api/training"
  | "/api/attacks"
  | "/api/security/score"
  | "/api/ctf/hall"
  | "/api/presence";
const pending = new Map<PublicPath, Promise<unknown>>();
async function read(path: PublicPath): Promise<unknown> {
  try {
    const response = await fetch(path, {
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      headers: { accept: "application/json" },
    });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return null;
    const value: unknown = await response.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export function fetchJson<T>(path: PublicPath): Promise<T | null> {
  let task = pending.get(path);
  if (!task) {
    task = read(path).finally(() => pending.delete(path));
    pending.set(path, task);
  }
  return task as Promise<T | null>;
}
