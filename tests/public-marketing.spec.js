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

test("homepage shows v3 pricing, bundles and honest live versus parked labels", async ({ page }) => {
  await openHome(page);
  await expect(page.getByText("From $79 per month (AUD ex. GST).")).toBeVisible();
  await expect(page.locator("#plan-essential")).toContainText("$79");
  await expect(page.locator("#plan-business")).toContainText("$199");
  await expect(page.locator("#plan-business")).toContainText("Recommended / Most popular");
  await expect(page.locator("#plan-growth")).toContainText("$449");
  await expect(page.locator("#plan-enterprise")).toContainText("From $999");
  await expect(page.locator("#bundle-complete")).toContainText("$399");
  await expect(page.locator("#bundle-pro")).toContainText("$649");
  await expect(page.locator("#bundle-premium")).toContainText("$849");
  await expect(page.locator(".bundle-callout")).toContainText("starting at $399/month ex. GST");
  await expect(page.locator(".bundle-callout")).toContainText("save $58/month, $696/year");
  await expect(page.locator("#plan-business")).toContainText("1 to 3 static pages weekly");
  await expect(page.locator("#plan-business")).toContainText("drawn from your included 30 minutes");
  await expect(page.locator("#plan-growth")).toContainText("60 minutes monthly engineering");
  await expect(page.locator("#plan-growth")).toContainText("total balance capped at 90 minutes");
  await expect(page.locator("#plan-growth")).toContainText("every 4 hours");
  await expect(page.locator("#plan-growth")).toContainText("+$99/month");
  await expect(page.locator("#plan-enterprise")).toContainText("entry price for low-complexity Enterprise sites");
  await expect(page.locator("#plan-enterprise")).toContainText("$1,499 to $2,499/month");
  await expect(page.locator("#after-hours")).toContainText("Enterprise clients only");
  await expect(page.locator("#after-hours")).toContainText("from $999/month per service");
  await expect(page.locator("#after-hours")).toContainText("$1,500/month for multi-site retainers");
  await expect(page.locator("#terms")).toContainText("Growth allows 1-month rollover, with your total balance capped at 90 minutes");
  await expect(page.locator("#terms")).toContainText("Enterprise allows 1-month rollover capped at 2x the monthly allowance (6 hours)");
  await expect(page.getByRole("heading", { name: "Live Now", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Parked or on request", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Coming soon", exact: true })).toBeVisible();
  await expect(page.locator("#why")).toContainText("These items are not live today");
  await expect(page.locator("#why")).toContainText("Dual-region confirmation with the Singapore secondary probe");
  await expect(page.locator("#why")).toContainText("Automated customer journey testing");
  await expect(page.locator("#plan-essential")).toContainText("Automated broken-link detection");
  await expect(page.locator("#plan-essential .tag.soon")).toHaveCount(0);
  await expect(page.locator("#compare")).toContainText("Dual-region monitoring");
  await expect(page.locator("#compare tr").filter({ hasText: "Customer journey testing" })).toContainText("Live Now");
  await expect(page.locator("#compare tr").filter({ hasText: "Visual change detection" })).toContainText("Live Now");
  await expect(page.locator("#compare tr").filter({ hasText: "Broken-link detection" })).toContainText("Live Now");
  await expect(page.locator("#compare tr").filter({ hasText: "Performance score" })).toContainText("Live Now");
  await expect(page.locator("#plan-business")).toContainText("Parked");
  await expect(page.locator("body")).not.toContainText("Phase 1");
  await expect(page.locator("body")).not.toContainText("Phase 2");
  await expect(page.locator("body")).not.toContainText("Phase 3");
  await expect(page.getByRole("link", { name: "Client Portal" }).first()).toHaveAttribute("href", "/portal/");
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
  await expect(page).toHaveURL(/\/health-check\/?$/);
  await expect(page.getByRole("heading", { name: "Check your website health in 15 seconds", exact: true })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Arke Help", exact: true })).toBeVisible();
  await expect(page.getByText("What does Arke Help monitor?")).toBeVisible();
  await expect(page.getByText("How do pricing and plans work?")).toBeVisible();
  await page.getByRole("button", { name: "Arke Help", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Aliquot", exact: true })).toBeHidden();
  await expect(page.getByText("What does Arke Help monitor?")).toBeVisible();
  await page.goto("/admin/");
  await expect(page.locator("body")).toBeVisible();
});
