const { test, expect } = require("@playwright/test");

const STATUS_URL = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-status";

test("status page renders live overall status, components and incidents", async ({ page }) => {
  await page.route(STATUS_URL, async (route) => {
    expect(route.request().headers().apikey).toBeTruthy();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "operational",
        summary: { uptime_24h_pct: 99.98 },
        generated_at: "2026-12-23T08:00:00.000Z",
        components: [{ name: "Help desk", status: "operational" }],
        incidents: []
      })
    });
  });
  await page.goto("/status/");
  await expect(page.getByRole("heading", { name: "Arke Help platform status", exact: true })).toBeVisible();
  await expect(page.locator("#st-overall")).toHaveText("Operational");
  await expect(page.locator("#st-uptime")).toHaveText("99.98%");
  await expect(page.locator("#st-components")).toContainText("Help desk");
  await expect(page.locator("#st-incidents")).toContainText("No active incidents");
  await expect(page.getByRole("link", { name: "Client login" }).first()).toHaveAttribute("href", "https://arke-industries.com/portal");
});

test("status KPI cards filter components and incidents by click and keyboard", async ({ page }) => {
  await page.route(STATUS_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "degraded",
        summary: { uptime_24h_pct: 99.1 },
        generated_at: "2026-12-23T08:00:00.000Z",
        components: [
          { name: "Help desk", status: "operational" },
          { name: "API", status: "down" }
        ],
        incidents: [{ title: "API latency", status: "investigating", summary: "Checkout is slow" }],
        maintenance_windows: [{ title: "Database upgrade", starts_at: "2026-12-24T01:00:00.000Z" }]
      })
    });
  });
  await page.goto("/status/");
  await expect(page.locator("#st-kpi-outage")).toBeVisible();
  await page.locator("#st-kpi-outage").click();
  await expect(page.locator("#st-kpi-outage")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#st-filter-banner")).toBeVisible();
  await expect(page.locator("#st-components")).toContainText("API");
  await expect(page.locator("#st-components")).not.toContainText("Help desk");
  await page.locator("#st-filter-clear").click();
  await expect(page.locator("#st-filter-banner")).toBeHidden();
  await expect(page.locator("#st-components")).toContainText("Help desk");
  await page.locator("#st-kpi-incidents").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#st-kpi-incidents")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#st-incidents")).toContainText("API latency");
  await expect(page.locator("#st-components")).toContainText("No components match this filter.");
  await page.locator("#st-filter-clear").click();
  await expect(page.locator("#st-components")).toContainText("Help desk");
});

test("status page shows an honest fallback when the endpoint is missing", async ({ page }) => {
  await page.route(STATUS_URL, async (route) => {
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not_found" }) });
  });
  await page.goto("/status/");
  await expect(page.locator("#st-message")).toContainText("not deployed yet");
  await expect(page.locator("#st-uptime")).toHaveText("Not available");
});
