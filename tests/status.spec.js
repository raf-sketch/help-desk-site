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
  await expect(page.getByRole("link", { name: "Client Portal" }).first()).toHaveAttribute("href", "/portal/");
});

test("status page shows an honest fallback when the endpoint is missing", async ({ page }) => {
  await page.route(STATUS_URL, async (route) => {
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not_found" }) });
  });
  await page.goto("/status/");
  await expect(page.locator("#st-message")).toContainText("not deployed yet");
  await expect(page.locator("#st-uptime")).toHaveText("Not available");
});
