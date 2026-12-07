import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations("./migrations");
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        // Tests never touch real Cloudflare resources (the AI binding is always remote).
        remoteBindings: false,
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            SESSION_SECRET: "test-secret-test-secret-test-secret-0000",
            TURNSTILE_SECRET: "1x0000000000000000000000000000000AA",
            // sha256("flag{test}")
            CTF_FLAG_SHA256: "d26b71303eebb857561a2e123debd6006bbe437b30a0fb04d25810c568896536",
            AI_PROVIDER: "off",
          },
        },
      }),
    ],
    test: { setupFiles: ["./test/setup.ts"] },
  };
});
