const { test, expect } = require("@playwright/test");

const turnstileStub = `
window.turnstile = {
  render: function (el) {
    var node = typeof el === "string" ? document.querySelector(el) : el;
    if (node && !node.querySelector('[name="cf-turnstile-response"]')) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "cf-turnstile-response";
      input.value = "test-token";
      node.appendChild(input);
    }
    return "stub";
  },
  reset: function () {}
};
`;

async function stubTurnstile(page) {
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    const type = route.request().resourceType();
    if (type === "script") {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: turnstileStub
      });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
}

async function openHome(page) {
  await stubTurnstile(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your website. Protected, maintained and working for you.", exact: true })).toBeVisible();
}

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test("homepage shows v3 pricing, bundles and Live Now versus Phase 2 labels", async ({ page }) => {
  await openHome(page);
  await expect(page.getByText("From $79 per month (AUD ex. GST).")).toBeVisible();
  await expect(page.locator("#plan-essential")).toContainText("$79");
  await expect(page.locator("#plan-business")).toContainText("$199");
  await expect(page.locator("#plan-business")).toContainText("Recommended / Most popular");
  await expect(page.locator("#plan-growth")).toContainText("$449");
  await expect(page.locator("#plan-enterprise")).toContainText("From $999");
  await expect(page.locator("#bundle-complete")).toContainText("$379");
  await expect(page.locator("#bundle-pro")).toContainText("$599");
  await expect(page.locator("#bundle-premium")).toContainText("$799");
  await expect(page.getByRole("heading", { name: "Live Now", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rolling Out in Phase 2", exact: true })).toBeVisible();
  await expect(page.locator("#why")).toContainText("These items are not live today");
  await expect(page.locator("#plan-essential")).toContainText("Independent Sydney backups are excluded");
  await expect(page.getByRole("heading", { name: "Contact us", exact: true })).toBeVisible();
  await expect(page.locator("#cform")).toBeVisible();
  await expect(page.locator("#hform")).toBeVisible();
});

test("homepage keyboard skip link and primary CTAs reach pricing and health check", async ({ page }) => {
  await openHome(page);
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.getByRole("link", { name: "View Plans & Pricing" }).click();
  await expect(page.locator("#pricing")).toBeInViewport();
  await page.getByRole("link", { name: "Get Your Free Website Health Check" }).click();
  await expect(page.locator("#health-check")).toBeInViewport();
});

test("homepage stays usable at 390px mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHome(page);
  await assertNoHorizontalOverflow(page);
  await expect(page.locator("#plan-essential")).toBeVisible();
  await expect(page.locator("#bundle-complete")).toBeVisible();
  await page.locator("#pricing").scrollIntoViewIfNeeded();
  await assertNoHorizontalOverflow(page);
});

test("homepage stays usable at 1440px desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page);
  await assertNoHorizontalOverflow(page);
  await expect(page.locator(".plans")).toBeVisible();
  const columns = await page.locator(".plans").evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(4);
});

test("privacy and faq routes still load after the homepage rewrite", async ({ page }) => {
  await page.goto("/privacy/");
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await page.goto("/faq/");
  await expect(page.getByRole("heading", { name: "Frequently asked questions", exact: true })).toBeVisible();
  await page.goto("/admin/");
  await expect(page.locator("body")).toBeVisible();
});
