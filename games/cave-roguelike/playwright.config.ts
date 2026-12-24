import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 2,
  use: { actionTimeout: 15_000, baseURL: "http://localhost:5199", channel: "chrome", viewport: { width: 1280, height: 720 } },
  webServer: { command: "npm run dev", url: "http://localhost:5199", reuseExistingServer: true },
});
