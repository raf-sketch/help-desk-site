const { test, expect } = require("@playwright/test");

const API = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check";

const healthy = {
  url: "https://healthy.example/",
  availability: { ok: true, http_status: 200 },
  speed: { ok: true, load_ms: 380 },
  ssl: { ok: true, status: "valid", days_remaining: 92, expires_at: "2027-03-24" },
  dns: { ok: true, spf: true, dmarc: true },
  broken_links: { ok: true, checked: 14, broken: 0 },
  mobile: { ok: true, usable: true },
  summary: { status: "healthy", headline: "This public snapshot looks healthy." },
  recommendation: { plan: "essential", reason: "Essential is a practical starting plan for ongoing monitoring." }
};

const issues = {
  url: "https://issues.example/",
  availability: { ok: true, http_status: 200 },
  speed: { ok: false, load_ms: 5120 },
  ssl: { ok: false, status: "expiring", days_remaining: 6 },
  dns: { ok: false, spf: false, dmarc: false },
  broken_links: { ok: false, checked: 20, broken: 4 },
  mobile: { ok: false, usable: false, detail: "The homepage is missing a mobile viewport." },
  summary: { status: "attention", headline: "This public snapshot found issues that need attention." },
  recommendation: { plan: "business", reason: "Business adds daily monitoring follow-up for a lead-generation website." }
};

function watchPage(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function mockApi(page, handler) {
  await page.route(API, handler);
}

async function openPage(page) {
  await page.goto("/health-check/");
  await expect(page.getByRole("heading", { name: "Check your website health in 15 seconds", exact: true })).toBeVisible();
}

async function submitUrl(page, url) {
  await page.locator("#hc-url").fill(url);
  await page.getByRole("button", { name: "Check website" }).click();
}

test("healthy site renders the six checks, Essential plan and consultation CTA", async ({ page }) => {
  const errors = watchPage(page);
  await mockApi(page, async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ url: "https://healthy.example/" });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.getByRole("heading", { name: "This public snapshot looks healthy." })).toBeVisible();
  await expect(page.locator("[data-check='availability']")).toContainText("HTTP 200");
  await expect(page.locator("[data-check='speed']")).toContainText("380 ms");
  await expect(page.locator("[data-check='ssl']")).toContainText("92 days left");
  await expect(page.locator("[data-check='dns']")).toContainText("SPF: Present");
  await expect(page.locator("[data-check='dns']")).toContainText("DMARC: Present");
  await expect(page.locator("[data-check='broken-links']")).toContainText("No broken links found");
  await expect(page.locator("[data-check='mobile']")).toContainText("Usable on mobile");
  await expect(page.getByRole("heading", { name: "Recommended Arke Help Plan" })).toBeVisible();
  await expect(page.locator(".hc-plan")).toContainText("Essential");
  await expect(page.locator(".hc-plan")).toContainText("$79");
  await expect(page.locator(".hc-plan")).toContainText("AUD ex. GST");
  const cta = page.getByRole("link", { name: "Book a 15-minute consultation" });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "/#contact");
  expect(errors).toEqual([]);
});

test("issues found render the recommended Business plan", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(issues) });
  });
  await openPage(page);
  await submitUrl(page, "issues.example");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator("[data-check='speed']")).toContainText("5120 ms");
  await expect(page.locator("[data-check='ssl']")).toContainText("6 days left");
  await expect(page.locator("[data-check='dns']")).toContainText("SPF: Missing");
  await expect(page.locator("[data-check='broken-links']")).toContainText("4 broken");
  await expect(page.locator("[data-check='mobile']")).toContainText("Needs attention");
  await expect(page.locator(".hc-plan")).toContainText("Business");
  await expect(page.locator(".hc-plan")).toContainText("$199");
  await expect(page.getByRole("link", { name: "Book a 15-minute consultation" })).toBeVisible();
});

test("HTTP 429 shows the rate-limit message and hides results", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({ error: "rate_limited" })
    });
  });
  await openPage(page);
  await submitUrl(page, "https://busy.example/");
  await expect(page.locator("#hc-error")).toBeVisible();
  await expect(page.locator("#hc-error")).toContainText("Too many checks");
  await expect(page.locator("#hc-results")).toBeHidden();
});

test("invalid URL is rejected before the API call", async ({ page }) => {
  let called = false;
  await mockApi(page, async (route) => {
    called = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await submitUrl(page, "javascript:alert(1)");
  await expect(page.locator("#hc-url-error")).toBeVisible();
  await expect(page.locator("#hc-results")).toBeHidden();
  expect(called).toBe(false);
});

test("blocked or private host shows the 400 message", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "blocked_host", message: "Private hosts cannot be checked." })
    });
  });
  await openPage(page);
  await submitUrl(page, "https://127.0.0.1/");
  await expect(page.locator("#hc-error")).toBeVisible();
  await expect(page.locator("#hc-error")).toContainText("public website");
  await expect(page.locator("#hc-results")).toBeHidden();
});

test("a failed network request shows a recoverable error", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.abort("failed");
  });
  await openPage(page);
  await submitUrl(page, "https://offline.example/");
  await expect(page.locator("#hc-error")).toBeVisible();
  await expect(page.locator("#hc-error")).toContainText("could not complete the health check");
  await expect(page.locator("#hc-results")).toBeHidden();
  await expect(page.getByRole("button", { name: "Check website" })).toBeEnabled();
});

test("health check layout stays usable at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await expect(page.locator("#hc-url")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check website" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-grid")).toBeVisible();
  const after = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(after).toBeLessThanOrEqual(1);
});

test("health check layout stays usable at 1440px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByRole("heading", { name: "Check your website health in 15 seconds" })).toBeVisible();
});
