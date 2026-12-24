import { defineConfig } from "@playwright/test";

// 默认用本机 Chrome；PW_BROWSER=webkit 或 firefox 换成 Playwright 自带的浏览器。
const other = process.env.PW_BROWSER as "webkit" | "firefox" | undefined;

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 2,
  use: { actionTimeout: 15_000, baseURL: "http://localhost:5199", ...(other ? { browserName: other } : { channel: "chrome" }), viewport: { width: 1280, height: 720 } },
  webServer: { command: "npm run dev", url: "http://localhost:5199", reuseExistingServer: true },
});
