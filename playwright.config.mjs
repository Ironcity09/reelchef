import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 1,
  use: {
    baseURL: "http://localhost:3111",
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
  webServer: {
    command: "npm start -- -p 3111",
    url: "http://localhost:3111",
    reuseExistingServer: true,
  },
});
