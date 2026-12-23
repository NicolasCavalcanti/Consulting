import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const env = { APP_ENV: "test", NEXT_PUBLIC_SITE_URL: "http://localhost:3100", STRIPE_SECRET_KEY: "sk_test_local", STRIPE_WEBHOOK_SECRET: "whsec_local", STRIPE_API_HOST: "http://localhost:3199", DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://app:app@localhost:5432/cavalcanti_test" };
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { env, projects: [
    { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
    { extends: true, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], fileParallelism: false, globalSetup: "tests/integration/setup.ts" } },
  ] },
});
