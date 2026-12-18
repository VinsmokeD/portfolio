import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson } from "./publicData.ts";

afterEach(() => vi.unstubAllGlobals());
describe("shared public reads", () => {
  it("shares pending work, omits credentials, and does not keep data after completion", async () => {
    const fetcher = vi.fn(async () => Response.json({ stars: [] }));
    vi.stubGlobal("fetch", fetcher);
    await Promise.all(Array.from({ length: 20 }, () => fetchJson("/api/sky")));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "/api/sky",
      expect.objectContaining({ credentials: "omit", mode: "same-origin", redirect: "error" }),
    );
    await fetchJson("/api/sky");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("recovers after a network fault, an HTML error page and invalid JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(new Response("HTML"))
        .mockResolvedValueOnce(Response.json([]))
        .mockResolvedValueOnce(Response.json({ hall: [] })),
    );
    for (let i = 0; i < 3; i++) expect(await fetchJson("/api/ctf/hall")).toBeNull();
    expect(await fetchJson("/api/ctf/hall")).toEqual({ hall: [] });
  });
});
