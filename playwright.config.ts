import { defineConfig } from "@playwright/test";

const baseURL = process.env["SMARTHIRE_E2E_BASE_URL"] ?? "http://127.0.0.1:8080";
const parsedBaseURL = new URL(baseURL);
const isLocalApp = parsedBaseURL.hostname === "localhost" || parsedBaseURL.hostname === "127.0.0.1";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    browserName: "chromium",
  },
  ...(isLocalApp
    ? {
        webServer: {
          command: `bun run dev -- --host 127.0.0.1 --port ${parsedBaseURL.port || "8080"}`,
          url: new URL("/auth", baseURL).toString(),
          reuseExistingServer: !process.env["CI"],
          timeout: 120_000,
        },
      }
    : {}),
});
