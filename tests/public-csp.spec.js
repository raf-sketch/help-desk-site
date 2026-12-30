const { test, expect } = require("@playwright/test");

const pages = [
  { path: "/", heading: "Contact us" },
  { path: "/faq/", heading: "Frequently asked questions" },
  { path: "/privacy/", heading: "Privacy" },
  { path: "/platform-support/", heading: "Support for client websites" }
];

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

function watchPublicPage(page) {
  const errors = [];
  const csp = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error") errors.push(text);
    if (/content security policy|csp/i.test(text) && /violat|refus|blocked/i.test(text)) csp.push(text);
  });
  return { errors, csp };
}

async function installCspProbe(page) {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI
      });
    });
  });
}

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

async function assertCleanLoad(page, route, heading) {
  const watch = watchPublicPage(page);
  await installCspProbe(page);
  if (route === "/") await stubTurnstile(page);
  await page.goto(route);
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  const csp = await page.locator("meta[http-equiv='Content-Security-Policy']").getAttribute("content");
  expect(csp).toBeTruthy();
  expect(csp).toContain("default-src 'self'");
  expect(csp).not.toContain("frame-ancestors");
  if (route === "/") {
    expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(csp).not.toContain("sha256-");
    expect(csp).toContain("connect-src 'self' https://challenges.cloudflare.com https://otzizwvltiiaaimjnwzd.supabase.co https://*.ingest.us.sentry.io");
  }
  if (route === "/faq/" || route === "/platform-support/") {
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("sha256-");
    expect(csp).toContain("connect-src 'self' https://*.ingest.us.sentry.io");
  }
  if (route === "/privacy/") {
    expect(csp).toContain("script-src 'none'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("ingest.us.sentry.io");
  }
  if (route === "/") {
    await expect.poll(() => page.evaluate(() => typeof window.turnstile)).toBe("object");
    await expect(page.locator("#ts-form [name='cf-turnstile-response']")).toHaveCount(1);
    await page.locator("#msg").fill("Need help signing in today");
    await expect(page.locator("#msg-count")).toHaveText("26 / 2000");
    await page.locator("#chat-btn").click();
    await expect(page.locator("#chat")).toBeVisible();
    await expect(page.locator("#ts-chat [name='cf-turnstile-response']")).toHaveCount(1);
  }
  if (route === "/faq/") {
    await page.locator("#q").fill("pricing");
    await expect(page.getByText("How do pricing and plans work?")).toBeVisible();
    await expect(page.locator("#none")).toBeHidden();
  }
  if (route === "/platform-support/") {
    await page.locator("#q").fill("shipping");
    await expect(page.getByText("Where can I find shipping and returns information?")).toBeVisible();
    await expect(page.locator("#none")).toBeHidden();
  }
  await page.waitForTimeout(500);
  const violations = await page.evaluate(() => window.__cspViolations || []);
  expect(violations).toEqual([]);
  expect(watch.csp).toEqual([]);
  expect(watch.errors).toEqual([]);
}

test.describe("public pages CSP desktop", () => {
  pages.forEach(({ path, heading }) => {
    test(path + " loads with no CSP violations or console errors", async ({ page }) => {
      await assertCleanLoad(page, path, heading);
    });
  });
});

test.describe("public pages CSP mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  pages.forEach(({ path, heading }) => {
    test(path + " loads with no CSP violations or console errors", async ({ page }) => {
      await assertCleanLoad(page, path, heading);
    });
  });
});
