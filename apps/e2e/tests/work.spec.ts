import { expect, test } from "./page.ts";

test("Parallax: a stricter rule misses the attack, a looser one catches it", async ({ page }) => {
  await page.goto("/work/parallax/");
  const verdict = page.locator("[data-verdict]");
  await expect(verdict).toContainText("Caught");
  await page.getByLabel("How many").fill("30");
  await page.getByLabel("Within, in seconds").fill("5");
  await expect(verdict).toContainText("Missed");
  await page.getByLabel("Phishing campaign").check();
  await expect(page.locator("[data-log] .hostile").first()).toBeVisible();
  await expect(verdict).toContainText(/Caught|Missed/);
});

test("Parallax: running the attack plays the log and ends on a verdict", async ({ page }) => {
  await page.goto("/work/parallax/");
  const run = page.getByRole("button", { name: "Run the attack" });
  await run.click();
  await expect(run).toBeDisabled();
  await expect(run).toBeEnabled({ timeout: 15_000 });
  await expect(page.locator("[data-verdict]")).not.toBeEmpty();
});

test("SUPERNOVA: slowing the scan down hides it from the short rule", async ({ page }) => {
  await page.goto("/work/supernova/");
  await expect(page.locator("[data-scan-verdict]")).toContainText("Too loud");
  await page.getByRole("slider").fill("0");
  await expect(page.locator("[data-rule=fast]")).toContainText("Silent");
  await expect(page.locator("[data-scan-verdict]")).not.toContainText("Too loud");
});

test("OWASP: the guards stop an injection and let an honest question through", async ({ page }) => {
  await page.goto("/work/owasp/");
  await page.getByRole("button", { name: "Injection" }).click();
  await expect(page.locator("[data-guards] .fired")).toHaveCount(1);
  await page.getByLabel("Your message").fill("<img src=x onerror=alert(1)> when will my order arrive?");
  await page.getByRole("button", { name: "Send to both" }).click();
  await expect(page.locator("[data-guards] .fired")).toHaveCount(0);
  await expect(page.locator(".sides img")).toHaveCount(0);
});

test("the projects lead to each other and back to the home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Try the demo.*Parallax$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Parallax" })).toBeVisible();
  await page.getByRole("link", { name: /^Try the demo.*SUPERNOVA$/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "SUPERNOVA" })).toBeVisible();
  await page.getByRole("link", { name: "All projects" }).click();
  await expect(page).toHaveURL(/\/#work$/);
  await expect(page.locator("#work article").first()).toBeInViewport();
});
