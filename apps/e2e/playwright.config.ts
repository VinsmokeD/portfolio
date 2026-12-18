import { defineConfig, devices } from "@playwright/test";

// Smoke tests against the real Worker (wrangler dev serves the built site, its _headers CSP and the API).
// Build the site first: pnpm turbo run build --filter=@allabadi/web
const port = Number(process.env.PORTFOLIO_TEST_PORT || 8787);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid test server port");

export default defineConfig({
  testDir: "tests",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          // CI uses Playwright's own Chromium; locally, PW_CHROMIUM_PATH can point at an installed Chrome.
          ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
          args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        },
      },
    },
  ],
  webServer: {
    command: `pnpm --dir ../api exec wrangler d1 migrations apply DB --local && pnpm --dir ../api exec wrangler dev --local --port ${port} --ip 127.0.0.1`,
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
