import { route } from "@allabadi/range/maze";
import { answer, expect, test } from "./page.ts";

test.describe("the live demos", () => {
  test("Parallax: a stricter rule misses the attack, a looser one catches it", async ({ page }) => {
    await page.goto("/");
    const demo = page.locator("[data-case=parallax]");
    const verdict = demo.locator("[data-verdict]");
    await expect(verdict).toContainText("Caught");
    await demo.getByLabel("How many").fill("30");
    await demo.getByLabel("Within, in seconds").fill("5");
    await expect(verdict).toContainText("Missed");
    await demo.getByLabel("Phishing campaign").check();
    await expect(demo.locator("[data-log] .hostile").first()).toBeVisible();
    await expect(verdict).toContainText(/Caught|Missed/);
  });

  test("Parallax: running the attack plays the log and ends on a verdict", async ({ page }) => {
    await page.goto("/");
    const demo = page.locator("[data-case=parallax]");
    const run = demo.getByRole("button", { name: "Run the attack" });
    await run.click();
    await expect(run).toBeDisabled();
    await expect(run).toBeEnabled({ timeout: 15_000 });
    await expect(demo.locator("[data-verdict]")).not.toBeEmpty();
  });

  test("SUPERNOVA: slowing the scan down hides it from the short rule", async ({ page }) => {
    await page.goto("/");
    const demo = page.locator("[data-case=supernova]");
    await expect(demo.locator("[data-scan-verdict]")).toContainText("Too loud");
    await demo.getByRole("slider").fill("0");
    await expect(demo.locator("[data-rule=fast]")).toContainText("Silent");
    await expect(demo.locator("[data-scan-verdict]")).not.toContainText("Too loud");
  });

  test("OWASP: the guards stop an injection and let an honest question through", async ({ page }) => {
    await page.goto("/");
    const demo = page.locator("[data-case=owasp]");
    await demo.getByRole("button", { name: "Injection" }).click();
    await expect(demo.locator("[data-guards] .fired")).toHaveCount(1);
    await demo.getByLabel("Your message").fill("<img src=x onerror=alert(1)> when will my order arrive?");
    await demo.getByRole("button", { name: "Send to both" }).click();
    await expect(demo.locator("[data-guards] .fired")).toHaveCount(0);
    await expect(demo.locator("img")).toHaveCount(0);
  });
});

test("the maze can be solved with the keyboard, and the server agrees", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-field]").focus();
  const sent = page.waitForResponse((r) => r.url().endsWith("/api/runs") && r.request().method() === "POST");
  for (let i = 1; i < route.length; i++) {
    // The server throws out runs no hand could make, so take a person's time.
    await page.waitForTimeout(45);
    const [[ax, ay], [bx, by]] = [route[i - 1], route[i]] as [readonly [number, number], readonly [number, number]];
    await page.keyboard.press(bx > ax ? "ArrowRight" : bx < ax ? "ArrowLeft" : by > ay ? "ArrowDown" : "ArrowUp");
  }
  await expect(page.locator("[data-maze-status]")).toContainText("Out in");
  expect((await sent).status()).toBe(200);
  await expect(page.locator("[data-totals]")).toContainText(/of [\d,]+ runs? got out unseen/);
});

test("the way out is drawn for visitors who prefer less motion, and goes with the first move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const maze = page.locator("#maze");
  await maze.getByRole("button", { name: "Show the way" }).click();
  await expect(maze.locator(".plan-way")).toBeVisible();
  await expect(maze.locator("[data-maze-status]")).toHaveText("This is the way out.");
  await maze.getByRole("button", { name: "Right" }).click();
  await expect(maze.locator(".plan-way")).toBeHidden();
});

test.describe("the guide", () => {
  test("answers from the page when the AI is off, and gives the focus back", async ({ page }) => {
    await answer(page, "/api/session/config", { turnstileSiteKey: "", ai: false });
    await page.goto("/");
    const open = page.getByRole("button", { name: "Ask about Mahmoud" });
    await open.click();
    const box = page.locator("#ask:modal");
    await expect(box.getByLabel("Your question")).toBeFocused();
    await box.getByRole("button", { name: "His internships" }).click();
    await expect(box.getByRole("log")).toContainText("Green Circle");
    await box.getByLabel("Your question").fill("What is the weather?");
    await box.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(box.getByRole("log")).toContainText("I only know what is on this page");
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("streams an answer from the AI as text, never as markup", async ({ page }) => {
    await answer(page, "/api/session/config", { turnstileSiteKey: "k", ai: true });
    await answer(page, "/api/session", { ok: true });
    await page.route("https://challenges.cloudflare.com/**", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile={o:null,render(e,o){this.o=o;return '1'},execute(){this.o.callback('t')}}",
      }),
    );
    const say = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
    await page.route("**/api/ask", (r) =>
      r.fulfill({
        contentType: "text/event-stream",
        body:
          say("text", { t: "He built <b>Parallax</b>" }) +
          say("text", { t: "." }) +
          say("action", { go_to: "parallax" }) +
          say("done", {}),
      }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "Ask about Mahmoud" }).click();
    await page.getByLabel("Your question").fill("What did he build?");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("log")).toContainText("He built <b>Parallax</b>.");
    await page.getByRole("link", { name: "Show me on the page" }).click();
    await expect(page.locator("#ask")).toBeHidden();
    await expect(page.locator("#parallax-name")).toBeInViewport();
  });

  test("keeps a visible robot check when the window is closed and opened again", async ({ page }) => {
    await answer(page, "/api/session/config", { turnstileSiteKey: "k", ai: true });
    await answer(page, "/api/session", { ok: true });
    await page.route("https://challenges.cloudflare.com/**", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: "window.turnstile={render(e,o){const b=document.createElement('button');b.type='button';b.textContent='I am human';b.onclick=()=>o.callback('t');e.append(b);return '1'},execute(){}}",
      }),
    );
    await page.route("**/api/ask", (r) =>
      r.fulfill({
        contentType: "text/event-stream",
        body: 'event: text\ndata: {"t":"Hello."}\n\nevent: done\ndata: {}\n\n',
      }),
    );
    await page.goto("/");
    const open = page.getByRole("button", { name: "Ask about Mahmoud" });
    await open.click();
    await page.getByRole("button", { name: "Is he open to work?" }).click();
    const human = page.getByRole("button", { name: "I am human" });
    await expect(human).toBeVisible();
    await page.keyboard.press("Escape");
    await open.click();
    await human.click();
    await expect(page.getByRole("log")).toContainText("Hello.");
    await expect(human).toHaveCount(0);
  });

  test("works again after the network drops for a moment", async ({ page }) => {
    await answer(page, "/api/session/config", { turnstileSiteKey: "", ai: false });
    await page.route("**/guide.json", (r) => r.abort(), { times: 1 });
    await page.goto("/");
    await page.getByRole("button", { name: "Ask about Mahmoud" }).click();
    for (const expected of ["Try again", "Green Circle"]) {
      await page.getByLabel("Your question").fill("Where were his internships?");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("log")).toContainText(expected);
    }
  });
});

test.describe("live parts", () => {
  test("show what is true and only that", async ({ page }) => {
    await answer(page, "/api/presence", {
      status: "online",
      doing: "Writing code",
      listening: { title: "Song", artist: "Band", url: "https://open.spotify.com/track/1", source: "spotify" },
    });
    await answer(page, "/api/training", {
      profiles: [
        { platform: "tryhackme", url: "", rank: null, points: null, solved: 40, badges: 6, topPercent: 8 },
        { platform: "hackthebox", url: "", rank: null, points: null, solved: null, badges: null, topPercent: null },
      ],
    });
    await answer(page, "/api/probes", { count: 12, countries: 3, kinds: [{ kind: "wordpress", n: 9 }] });
    await page.goto("/");
    await expect(page.locator("[data-labs]")).toHaveText("TryHackMe: Top 8%, 40 rooms done");
    await page.locator("#contact").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-presence]")).toContainText("Writing code");
    await expect(page.locator("[data-presence] a")).toHaveText("Song by Band");
    await page.locator("#background").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-probes]")).toContainText(
      "12 break-in attempts in the last 7 days, from 3 countries",
    );
    await expect(page.locator("[data-grade]")).toContainText("A+");
    await expect(page.locator("[data-lab=hackthebox]")).toBeHidden();
  });

  test("stay hidden when there is nothing to show", async ({ page }) => {
    await answer(page, "/api/presence", { status: "hidden", doing: null, listening: null });
    await answer(page, "/api/training", { profiles: [] });
    await page.goto("/");
    const asked = page.waitForResponse("**/api/presence");
    await page.locator("#contact").scrollIntoViewIfNeeded();
    await asked;
    await expect(page.locator("[data-presence]")).toBeHidden();
    await expect(page.locator("[data-labs]")).toBeHidden();
  });
});
