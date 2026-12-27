import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("apps/web/src", import.meta.url)) } },
  test: { include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"], env: { SUMOPOD_WEBHOOK_SECRET: "whsec_cmFoYXNpYS11amktdW50dWstdGVz", N8N_KEY: "kunci-uji" } },
})
