const { test, expect } = require("@playwright/test");
const fs = require("node:fs");

const API = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check";

function category(status, score, maxScore, summary, details) {
  return { status, score, max_score: maxScore, summary, details };
}

const healthy = {
  ok: true,
  url: "healthy.example",
  normalized_url: "https://healthy.example/",
  final_url: "https://healthy.example/",
  checked_at: "2026-12-22T22:00:00.000Z",
  duration_ms: 840,
  cached: false,
  overall: {
    score: 95,
    max_score: 100,
    band: "Excellent",
    status: "pass",
    summary: "Provisional health check score 95/100 (Excellent). This is a public snapshot, not the monthly Website Health Score."
  },
  categories: {
    availability: category("pass", 25, 25, "The homepage responded with HTTP 200.", { reachable: true, http_status: 200, redirect_hops: 0 }),
    speed: category("pass", 15, 15, "Homepage response completed in 380 ms.", { ttfb_ms: 120, total_ms: 380 }),
    ssl: category("pass", 20, 20, "HTTPS is reachable and the certificate has 92 days remaining.", { https_reachable: true, days_remaining: 92 }),
    dns_email: category("pass", 15, 15, "DNS and email authentication records look healthy.", {
      a: ["1.1.1.1"], aaaa: [], mx: ["10 mail.healthy.example"],
      spf: { present: true, policy: "pass", record: "v=spf1 -all" },
      dmarc: { present: true, policy: "reject", record: "v=DMARC1; p=reject" }
    }),
    broken_links: category("warn", 10, 15, "Sampled 10 homepage links and found 1 broken.", { sampled: 10, broken: 1 }),
    mobile: category("pass", 10, 10, "The homepage includes a mobile viewport tag with width=device-width.", { viewport_present: true, device_width: true })
  },
  recommendation: {
    plan: "Essential", plan_id: "essential", price_aud_ex_gst: 79,
    price_label: "Essential $79 AUD ex. GST",
    reason: "This looks like a brochure or marketing website that mainly needs uptime, SSL, DNS, and email authentication cover."
  },
  cta: { consultation_minutes: 15, complimentary: true, heading: "Book a complimentary 15-minute consultation", booking_path: "/#health-check" },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

const degraded = {
  ok: true,
  url: "https://issues.example/",
  normalized_url: "https://issues.example/",
  final_url: "https://issues.example/",
  checked_at: "2026-12-22T22:05:00.000Z",
  duration_ms: 2100,
  cached: false,
  overall: {
    score: 64,
    max_score: 100,
    band: "Action Required",
    status: "fail",
    summary: "Provisional health check score 64/100 (Action Required). This is a public snapshot, not the monthly Website Health Score."
  },
  categories: {
    availability: category("pass", 25, 25, "The homepage responded with HTTP 200.", { reachable: true, http_status: 200, redirect_hops: 1 }),
    speed: category("warn", 8, 15, "Homepage response completed in 2400 ms.", { ttfb_ms: 900, total_ms: 2400 }),
    ssl: category("fail", 8, 20, "The TLS certificate expires in 9 days.", { https_reachable: true, days_remaining: 9 }),
    dns_email: category("fail", 5, 15, "DNS and email authentication need attention: SPF missing, DMARC missing.", {
      a: ["1.1.1.1"], aaaa: [], mx: [],
      spf: { present: false, policy: "missing", record: null },
      dmarc: { present: false, policy: "missing", record: null }
    }),
    broken_links: category("warn", 10, 15, "Sampled 12 homepage links and found 1 broken.", { sampled: 12, broken: 1 }),
    mobile: category("warn", 8, 10, "A viewport tag is present, but it does not set width=device-width.", { viewport_present: true, device_width: false })
  },
  recommendation: {
    plan: "Business", plan_id: "business", price_aud_ex_gst: 199,
    price_label: "Business $199 AUD ex. GST",
    reason: "This looks like a lead-generation or service website where downtime, email authentication, or broken pages would cost enquiries."
  },
  cta: { consultation_minutes: 15, complimentary: true, heading: "Book a complimentary 15-minute consultation", booking_path: "/#health-check" },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

const down = {
  ok: true,
  url: "https://down.example/",
  normalized_url: "https://down.example/",
  final_url: "https://down.example/",
  checked_at: "2026-12-22T22:10:00.000Z",
  duration_ms: 4000,
  cached: false,
  overall: {
    score: 25,
    max_score: 100,
    band: "Action Required",
    status: "fail",
    summary: "Provisional health check score 25/100 (Action Required). A critical availability or certificate issue capped the score."
  },
  categories: {
    availability: category("fail", 0, 25, "The website did not respond over HTTPS within the check window.", { reachable: false, http_status: null, redirect_hops: 0 }),
    speed: category("unknown", 0, 15, "Load speed could not be measured.", { ttfb_ms: null, total_ms: null }),
    ssl: category("fail", 0, 20, "HTTPS was not reachable for this host.", { https_reachable: false, days_remaining: null }),
    dns_email: category("pass", 15, 15, "DNS and email authentication records look healthy.", {
      a: ["1.1.1.1"], aaaa: [], mx: ["10 mail.down.example"],
      spf: { present: true, policy: "pass", record: "v=spf1 -all" },
      dmarc: { present: true, policy: "quarantine", record: "v=DMARC1; p=quarantine" }
    }),
    broken_links: category("unknown", 0, 15, "Broken-link sampling needs a readable homepage.", { sampled: 0, broken: 0 }),
    mobile: category("unknown", 0, 10, "Mobile usability could not be checked without homepage HTML.", { viewport_present: false, device_width: false })
  },
  recommendation: {
    plan: "Business", plan_id: "business", price_aud_ex_gst: 199,
    price_label: "Business $199 AUD ex. GST",
    reason: "This looks like a lead-generation or service website where downtime, email authentication, or broken pages would cost enquiries."
  },
  cta: { consultation_minutes: 15, complimentary: true, heading: "Book a complimentary 15-minute consultation", booking_path: "/#health-check" },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

function watchPage(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

function turnstileStub(token) {
  return `
window.__tsResets = 0;
window.turnstile = {
  render: function (el) {
    var node = typeof el === "string" ? document.querySelector(el) : el;
    if (node && !node.querySelector('[name="cf-turnstile-response"]')) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "cf-turnstile-response";
      input.value = ${JSON.stringify(token)};
      node.appendChild(input);
    }
    return "hc-widget";
  },
  reset: function () {
    window.__tsResets = (window.__tsResets || 0) + 1;
  }
};
`;
}

async function stubTurnstile(page, token) {
  const value = token == null ? "test-token" : token;
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    const type = route.request().resourceType();
    if (type === "script") {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: turnstileStub(value)
      });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
}

async function mockApi(page, handler) {
  await page.route(API, handler);
}

async function openPage(page, options) {
  const token = options && Object.prototype.hasOwnProperty.call(options, "token") ? options.token : "test-token";
  await stubTurnstile(page, token);
  await page.goto("/health-check/");
  await expect(page.getByRole("heading", { name: "Check your website health in 15 seconds", exact: true })).toBeVisible();
  await expect(page.locator("#ts-health-check")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => typeof window.turnstile)).toBe("object");
  await expect(page.locator("#ts-health-check [name='cf-turnstile-response']")).toHaveCount(1);
}

async function submitUrl(page, url) {
  await page.locator("#hc-url").fill(url);
  await page.getByRole("button", { name: "Check website" }).click();
}

test("healthy site renders the 95 Excellent nested Backend PR #22 payload", async ({ page }) => {
  const errors = watchPage(page);
  await mockApi(page, async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ url: "https://healthy.example/", turnstile_token: "test-token" });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-score")).toHaveText("95 / 100");
  await expect(page.locator(".hc-summary .hc-kicker")).toHaveText("Excellent");
  await expect(page.getByRole("heading", { name: /Provisional health check score 95\/100 \(Excellent\)/ })).toBeVisible();
  await expect(page.locator("[data-check='availability']")).toContainText("25 / 25");
  await expect(page.locator("[data-check='availability']")).toContainText("HTTP 200");
  await expect(page.locator("[data-check='speed']")).toContainText("380 ms total");
  await expect(page.locator("[data-check='ssl']")).toContainText("92 days left");
  await expect(page.locator("[data-check='dns']")).toContainText("SPF present");
  await expect(page.locator("[data-check='dns']")).toContainText("DMARC present");
  await expect(page.locator("[data-check='broken-links']")).toContainText("1 broken of 10 sampled");
  await expect(page.locator("[data-check='mobile']")).toContainText("width=device-width set");
  await expect(page.locator(".hc-plan")).toContainText("Essential");
  await expect(page.locator(".hc-plan")).toContainText("A$87");
  const cta = page.getByRole("link", { name: "Book a complimentary 15-minute consultation" });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "/?domain=healthy.example&package=essential#health-check");
  await expect(page.getByRole("button", { name: "Download 1-Page PDF Report" })).toBeVisible();
  await expect(page.locator("#hc-booking")).toBeVisible();
  await expect(page.locator("#hc-booking-context")).toHaveText("Checked domain: healthy.example. Recommended package: Essential.");
  await expect(page.locator("#hc-booking-link")).toHaveAttribute("href", "/?domain=healthy.example&package=essential#health-check");
  await expect.poll(() => page.evaluate(() => window.__tsResets || 0)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("degraded site renders 64 Action Required with SSL and DNS failures", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(degraded) });
  });
  await openPage(page);
  await submitUrl(page, "issues.example");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-score")).toHaveText("64 / 100");
  await expect(page.locator(".hc-summary .hc-kicker")).toHaveText("Action Required");
  await expect(page.locator("[data-check='ssl']")).toContainText("9 days left");
  await expect(page.locator("[data-check='ssl']")).toContainText("Issue found");
  await expect(page.locator("[data-check='dns']")).toContainText("SPF missing");
  await expect(page.locator("[data-check='dns']")).toContainText("DMARC missing");
  await expect(page.locator(".hc-plan")).toContainText("Business");
  await expect(page.locator(".hc-plan")).toContainText("A$219");
});

test("down site renders the capped 25 Action Required payload", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(down) });
  });
  await openPage(page);
  await submitUrl(page, "https://down.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-score")).toHaveText("25 / 100");
  await expect(page.locator(".hc-summary")).toContainText("capped the score");
  await expect(page.locator("[data-check='availability']")).toContainText("Issue found");
  await expect(page.locator("[data-check='availability']")).toContainText("did not respond");
  await expect(page.locator("[data-check='ssl']")).toContainText("HTTPS not reachable");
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
  await expect(page.locator("#hc-booking")).toBeHidden();
  await expect(page.getByRole("button", { name: "Download 1-Page PDF Report" })).toHaveCount(0);
});

test("invalid and HTTP URLs are rejected before the API call", async ({ page }) => {
  let called = false;
  await mockApi(page, async (route) => {
    called = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await submitUrl(page, "javascript:alert(1)");
  await expect(page.locator("#hc-url-error")).toBeVisible();
  await expect(page.locator("#hc-results")).toBeHidden();
  await submitUrl(page, "http://example.com");
  await expect(page.locator("#hc-url-error")).toContainText("HTTPS");
  expect(called).toBe(false);
});

test("blocked or private host shows the 400 blocked_url message", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "blocked_url" })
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
  await expect(page.getByRole("button", { name: "Download 1-Page PDF Report" })).toHaveCount(0);
  await expect(page.locator("#hc-booking")).toBeHidden();
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-score")).toHaveText("95 / 100");
  await expect(page.getByRole("button", { name: "Download 1-Page PDF Report" })).toBeVisible();
  await expect(page.locator("#hc-booking")).toBeVisible();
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

test("health check CSP allows Turnstile without unsafe inline scripts", async ({ page }) => {
  const errors = watchPage(page);
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI
      });
    });
  });
  await openPage(page);
  const csp = await page.locator("meta[http-equiv='Content-Security-Policy']").getAttribute("content");
  expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com");
  expect(csp).toContain("frame-src https://challenges.cloudflare.com");
  expect(csp).not.toContain("unsafe-inline");
  expect(csp).not.toContain("unsafe-eval");
  await expect(page.locator("#ts-health-check [name='cf-turnstile-response']")).toHaveCount(1);
  await page.waitForTimeout(300);
  const violations = await page.evaluate(() => window.__cspViolations || []);
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("submitting without a Turnstile token shows the inline prompt and does not POST", async ({ page }) => {
  let called = false;
  await mockApi(page, async (route) => {
    called = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page, { token: "" });
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-error")).toBeVisible();
  await expect(page.locator("#hc-error")).toContainText("complete the verification check");
  await expect(page.locator("#hc-results")).toBeHidden();
  expect(called).toBe(false);
});

test("submitting with a Turnstile token sends url and turnstile_token, renders the report and resets Turnstile", async ({ page }) => {
  await mockApi(page, async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ url: "https://healthy.example/", turnstile_token: "test-token" });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  await expect(page.locator(".hc-score")).toHaveText("95 / 100");
  await expect(page.locator(".hc-summary .hc-kicker")).toHaveText("Excellent");
  await expect.poll(() => page.evaluate(() => window.__tsResets || 0)).toBeGreaterThan(0);
});

test("download PDF and booking CTA appear only after a real mocked check", async ({ page }) => {
  const errors = watchPage(page);
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(healthy) });
  });
  await openPage(page);
  await expect(page.getByRole("button", { name: "Download 1-Page PDF Report" })).toHaveCount(0);
  await expect(page.locator("#hc-booking")).toBeHidden();
  await expect(page.locator(".hc-score")).toHaveCount(0);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download 1-Page PDF Report" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("arke-help-health-check-healthy.example.pdf");
  const filePath = await download.path();
  const body = fs.readFileSync(filePath);
  expect(body.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
  expect(body.toString("utf8").trim().endsWith("%%EOF")).toBe(true);
  expect(body.toString("utf8")).toContain("healthy.example");
  expect(body.toString("utf8")).toContain("Essential");
  await page.getByRole("link", { name: "Book a 15-minute consultation" }).click();
  await expect(page.locator("#hc-booking")).toBeInViewport();
  await expect(page.locator("#hc-booking-link")).toHaveAttribute("href", "/?domain=healthy.example&package=essential#health-check");
  expect(errors).toEqual([]);
});

test("health check CSP stays strict after PDF download and booking CTA", async ({ page }) => {
  const errors = watchPage(page);
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI
      });
    });
  });
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(degraded) });
  });
  await openPage(page);
  await submitUrl(page, "https://issues.example/");
  await expect(page.locator("#hc-results")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download 1-Page PDF Report" }).click();
  await downloadPromise;
  const csp = await page.locator("meta[http-equiv='Content-Security-Policy']").getAttribute("content");
  expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).not.toContain("unsafe-inline");
  expect(csp).not.toContain("unsafe-eval");
  const scripts = await page.locator("script").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") || ""));
  expect(scripts.every((src) => src.startsWith("health-check") || src.includes("challenges.cloudflare.com"))).toBe(true);
  await page.waitForTimeout(300);
  const violations = await page.evaluate(() => window.__cspViolations || []);
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("health check summary cards filter the underlying checks and clear cleanly", async ({ page }) => {
  await mockApi(page, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(degraded) });
  });
  await openPage(page);
  await submitUrl(page, "issues.example");
  await expect(page.locator(".hc-kpi").filter({ hasText: "Needs attention" })).toBeVisible();
  await page.locator(".hc-kpi").filter({ hasText: "Needs attention" }).click();
  await expect(page.locator("#hc-filter-banner")).toBeVisible();
  await expect(page.locator("[data-check='ssl']")).toBeVisible();
  await expect(page.locator("[data-check='availability']")).toBeHidden();
  await page.locator("#hc-filter-clear").click();
  await expect(page.locator("#hc-filter-banner")).toBeHidden();
  await expect(page.locator("[data-check='availability']")).toBeVisible();
  await page.locator("[data-check='ssl']").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-check='ssl']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-check='dns']")).toBeHidden();
  await page.locator("#hc-filter-clear").click();
  await expect(page.locator("[data-check='dns']")).toBeVisible();
});

test("HTTP 403 turnstile shows the verification error and resets Turnstile", async ({ page }) => {
  await mockApi(page, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ url: "https://healthy.example/", turnstile_token: "test-token" });
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ error: "turnstile" })
    });
  });
  await openPage(page);
  await submitUrl(page, "https://healthy.example/");
  await expect(page.locator("#hc-error")).toBeVisible();
  await expect(page.locator("#hc-error")).toContainText("verification check failed");
  await expect(page.locator("#hc-results")).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__tsResets || 0)).toBeGreaterThan(0);
});
