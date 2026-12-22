const { test, expect } = require("@playwright/test");

test("/privacy discloses APP 8 staff access, US sub-processors and the NDB notice", async ({ page }) => {
  await page.goto("/privacy/");
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Overseas staff access" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Philippines");
  await expect(page.locator("main")).toContainText("APP 8");
  await expect(page.locator("main")).toContainText("ap-southeast-2");
  await expect(page.getByRole("heading", { name: "Third-party and overseas sub-processors" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Supabase");
  await expect(page.locator("main")).toContainText("Resend");
  await expect(page.locator("main")).toContainText("United States");
  await expect(page.locator("main")).toContainText("Sentry");
  await expect(page.locator("main")).toContainText("ingest.us.sentry.io");
  await expect(page.locator("main")).toContainText("Cloudflare / GitHub Pages");
  await expect(page.getByRole("heading", { name: "Healthcare and sensitive information" })).toBeVisible();
  await expect(page.locator("main")).toContainText("not a clinical system");
  await expect(page.locator("main")).toContainText("Medicare");
  await expect(page.getByRole("heading", { name: "Notifiable Data Breaches" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Part IIIC");
  await expect(page.locator("main")).toContainText("OAIC");
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/ISO\s*27001/i);
  expect(body).not.toMatch(/SOC\s*2/i);
});
