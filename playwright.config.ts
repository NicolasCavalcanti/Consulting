import { defineConfig, devices } from "@playwright/test";

const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://app:app@localhost:5432/cavalcanti_e2e_test";
export const env = {
  DATABASE_URL, APP_ENV: "test", NEXT_PUBLIC_SITE_URL: "http://localhost:3100", STRIPE_SECRET_KEY: "sk_test_local", STRIPE_WEBHOOK_SECRET: "whsec_local",
  STRIPE_API_HOST: "http://localhost:3199", CRON_SECRET: "cron-test-secret", ADMIN_EMAIL: "admin@example.com",
};
Object.assign(process.env, env);
export default defineConfig({
  testDir: "tests/e2e", timeout: 60_000, fullyParallel: true, workers: 3, retries: 0, reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure", locale: "pt-BR", timezoneId: "America/Sao_Paulo" },
  projects: [
    { name: "setup", testMatch: /admin\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"], testIgnore: /mobile|rename/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/, dependencies: ["setup"] },
    // Renames a public page, so it cannot run next to the sitemap crawl.
    { name: "rename", use: { ...devices["Desktop Chrome"] }, testMatch: /rename\.spec\.ts/, dependencies: ["desktop"] },
  ],
  webServer: [
    { command: "npx tsx tests/e2e/stripe-mock.ts", url: "http://localhost:3199/health", env },
    // Expects a build made with NEXT_PUBLIC_SITE_URL=http://localhost:3100: see "npm run e2e".
    { command: "npx next start -p 3100", url: "http://localhost:3100/robots.txt", env },
  ],
});
