import { defineConfig } from "@playwright/test";

// Uses the Edge browser that comes with Windows. Needs .env.local pointing at the demo project.
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://localhost:3000", channel: "msedge" },
  projects: [
    { name: "phone", use: { viewport: { width: 375, height: 812 } } },
    { name: "laptop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: "pnpm dev", url: "http://localhost:3000/login", reuseExistingServer: true },
});
