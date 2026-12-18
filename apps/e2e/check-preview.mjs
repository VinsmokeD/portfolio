// Test the same file served by the download link with networking disabled.
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const url = new URL("../../design/preview/Mahmoud-Allabadi-Portfolio-v16.html", import.meta.url).href;
const b = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    offline: true,
  });
  const failed = [];
  p.on("pageerror", (e) => {
    console.error(e);
    failed.push(e.message);
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) failed.push(r.url());
  });
  await p.addInitScript(() => {
    const f = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...rest) {
      return t.startsWith("webgl") ? null : f.call(this, t, ...rest);
    };
  });
  p.setDefaultTimeout(10000);
  p.on("console", (e) => {
    if (e.type() === "error" && !e.text().startsWith("THREE.WebGLRenderer:")) failed.push(e.text().slice(0, 160));
  });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);

  console.log("Opened offline", await p.evaluate(() => [document.body.className, document.documentElement.className]));
  for (const w of [320, 360, 390, 430, 768, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: 844 });
    const box = await p.evaluate(() => {
      const n = document.querySelector(".nav");
      return [document.documentElement.scrollWidth, n.clientWidth, n.scrollWidth];
    });
    console.log(w, box);
    assert.equal(box[0], w);
    assert.ok(box[2] - box[1] <= 1);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#menuBtn");
  await p.click('#mobileMenu a[lang="ar"]');
  await p.waitForSelector("#reader[open] h1");
  assert.match(await p.locator("#reader h1").textContent(), /محمود/);

  await p.locator('#reader a[href="#reader-ar-privacy"]').click();
  assert.equal(await p.locator("#reader h1").textContent(), "الخصوصية");
  await p.locator('#reader a[lang="en"]').click();
  assert.equal(await p.locator("#reader h1").textContent(), "Privacy");
  await p.locator('#reader a[lang="ar"]').click();
  await p.locator("#reader .home-link").click();
  await p.locator('#reader a[href="#reader-profile"]').click();
  assert.match(await p.locator("#reader h1").textContent(), /Mahmoud/);
  for (const id of ["parallax", "supernova", "owasp", "tfaddal", "cdr"]) {
    await p.locator(`#reader a[href="#reader-work-${id}"]`).click();
    const heading = await p.locator("#reader h1").textContent();
    assert.ok(heading.length);
    assert.equal((await p.locator("#reader .case-stack li").count()) > 0, true);
    await p.locator(`#reader a[href="#reader-ar-work-${id}"]`).click();
    assert.equal(await p.locator("#reader h1").textContent(), heading);
    assert.ok(await p.locator('#reader [dir="rtl"]').count());
    await p.locator("#reader .home-link").click();
    await p.locator('#reader a[href="#reader-profile"]').click();
  }
  console.log("Offline bilingual navigation passed for 10 project pages");
  await p.locator('#reader a[href="#reader-privacy"]').click();
  assert.match(await p.locator("#reader h1").textContent(), /Privacy/);
  await p.keyboard.press("Escape");
  await p.click("#menuBtn");
  await p.click('#mobileMenu a[href="#work"]');
  await p.waitForURL(/#work$/);
  await p.click('[data-scope="security"]');
  assert.equal(await p.locator("#projectIndex button").count(), 3);
  await p.click("#projectIndex button:first-child");
  await p.locator("#case .caseRead").click();
  assert.equal(await p.locator("#reader h1").textContent(), "Parallax");
  await p.keyboard.press("Escape");
  await p.locator("#reader").waitFor({ state: "hidden" });
  await p.click(".caseNav button:last-child");
  assert.equal(await p.locator("#caseTitle").textContent(), "SUPERNOVA");
  await p.keyboard.press("Escape");
  await p.click("#menuBtn");
  await p.click("#menuAsk");
  await p.click("#chips button:first-child");
  await p.waitForSelector(".msg.ai");
  assert.match(await p.locator(".msg.ai").textContent(), /cyber range/);
  await p.keyboard.press("Escape");
  await p.click("#flatBtn");
  await p.waitForSelector("#cv h1");
  const [down] = await Promise.all([p.waitForEvent("download"), p.click("#cvPdf")]);
  assert.deepEqual(
    fs.readFileSync(await down.path()),
    fs.readFileSync(new URL("../web/public/cv.pdf", import.meta.url)),
  );
  await p.click("#cvBack");
  await p.click(".hero [data-range]");
  await p.waitForSelector("#range[open]");
  await p.keyboard.press("Escape");
  await p.close();
  console.log("Offline CV download, filters, cases, menu, guide and drill passed");
  const gl = await b.newPage({ viewport: { width: 1440, height: 900 }, offline: true, reducedMotion: "reduce" });
  gl.on("pageerror", (e) => failed.push(e.message));
  gl.on("request", (r) => {
    if (/^https?:/.test(r.url())) failed.push(r.url());
  });
  gl.on("console", (e) => {
    if (e.type() === "error") failed.push(e.text().slice(0, 160));
  });
  await gl.goto(url);
  await gl.locator("#gl.on").waitFor({ state: "attached", timeout: 35000 });
  await gl.click("#sceneSwitch");
  await gl.locator("body.still").waitFor();
  await gl.click("#sceneSwitch");
  await gl.click("#photoBtn");
  await gl.waitForSelector("body.photo");
  await gl.click("#photoX");
  assert.deepEqual(failed, []);
  console.log("3D scene and photo mode passed with no HTTP requests or exceptions");
} finally {
  await b.close();
}
