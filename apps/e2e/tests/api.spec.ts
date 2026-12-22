import { expect, test } from "./page.ts";

test("the headers grade A+", async ({ request }) => {
  const res = await request.get("/api/security/score");
  expect((await res.json()).grade).toBe("A+");
});

for (const [path, list] of [
  ["/api/training", "profiles"],
  ["/api/repos", "repos"],
  ["/api/probes", "kinds"],
] as const) {
  test(`${path} answers with a list`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/json");
    expect(Array.isArray((await res.json())[list])).toBe(true);
  });
}

test("a path only bots ask for is refused and counted", async ({ request }) => {
  expect((await request.get("/wp-login.php")).status()).toBeGreaterThanOrEqual(400);
  await expect
    .poll(async () => (await (await request.get("/api/probes")).json()).count, { timeout: 10_000 })
    .toBeGreaterThan(0);
});

test("a write from another site is refused", async ({ request }) => {
  const res = await request.post("/api/runs", { data: { moves: [] }, headers: { origin: "https://example.com" } });
  expect(res.status()).toBe(403);
});
