import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  snapshotPathTemplate: "{testDir}/{testFilePath}-snapshots/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["github"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4321", viewport: { width: 1440, height: 1000 },
    colorScheme: "dark", reducedMotion: "reduce", timezoneId: "UTC", locale: "en-US",
    trace: "retain-on-failure", screenshot: "only-on-failure", video: "retain-on-failure",
  },
  webServer: {
    command: "pnpm dev --host 127.0.0.1", url: "http://127.0.0.1:4321",
    reuseExistingServer: !process.env.CI, timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
