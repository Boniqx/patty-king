import { defineConfig, devices } from "@playwright/test";

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseURL = "http://127.0.0.1:3188";
// The browser tests must never submit their sample orders to the user's store.
process.env.PK_TEST_DIRECTORY ||= mkdtempSync(
  join(tmpdir(), "patty-king-e2e-"),
);

export default defineConfig({
  testDir: "./tests",
  workers: 2,
  testIgnore: "**/touch.spec.ts",
  use: { baseURL, trace: "retain-on-failure" },
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port 3188",
    env: { PK_DATA_DIR: process.env.PK_TEST_DIRECTORY },
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: "chromium",
      testIgnore: [],
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.USE_CHROME ? "chrome" : undefined,
        viewport: { width: 1440, height: 900 },
      },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "phone", use: { ...devices["iPhone 13"] } },
    { name: "tablet", use: { ...devices["iPad Mini"] } },
    {
      name: "landscape",
      use: {
        ...devices["iPhone 13 landscape"],
        contextOptions: { reducedMotion: "reduce" },
      },
    },
  ],
});
