const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  testMatch: ["dashboard.spec.js", "public-csp.spec.js", "privacy.spec.js", "public-form.spec.js", "portal.spec.js", "health-check.spec.js", "public-marketing.spec.js", "billing.spec.js", "ecosystem.spec.js", "status.spec.js", "batch2.spec.js", "batch3.spec.js"],
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 900 }
  },
  webServer: {
    command: "python3 -m http.server 4173",
    port: 4173,
    reuseExistingServer: false
  }
});
