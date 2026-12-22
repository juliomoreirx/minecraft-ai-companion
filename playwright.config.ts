import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4328";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  reporter: "list",
  timeout: 25000,
  use: {
    baseURL,
    channel: process.env.BROWSER_CHANNEL || "chrome",
    actionTimeout: 4000,
  },
  webServer: {
    command: "node tests/webserver.ts",
    url: baseURL,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
  },
});
