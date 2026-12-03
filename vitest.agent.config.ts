import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.agent-local.toml" },
    }),
  ],
  test: {
    include: ["agent-queue.runtime.test.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
