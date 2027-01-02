import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:43110", channel: "chrome" },
  webServer: [
    {
      cwd: "../../backend/api",
      command: "cargo run --locked",
      env: { FAB_API_PORT: "43111" },
      url: "http://127.0.0.1:43111/api/v1/health",
      timeout: 120000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
    {
      command: "npm run start -- -p 43110",
      env: { FAB_API_PORT: "43111" },
      url: "http://127.0.0.1:43110",
    },
  ],
});
