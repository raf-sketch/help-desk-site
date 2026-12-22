const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const HLC = "11111111-1111-4111-8111-111111111111";

function passingPillars() {
  return [
    { key: "uptime", weight: 25, state: "passing", fraction: 0.998 },
    { key: "latency", weight: 10, state: "passing", fraction: 1 },
    { key: "ssl_domain", weight: 10, state: "passing", fraction: 1 },
    { key: "backups", weight: 15, state: "passing", fraction: 1 },
    { key: "security_headers", weight: 15, state: "passing", fraction: 1 },
    { key: "journeys", weight: 25, state: "passing", fraction: 0.96 }
  ];
}

function overview(over) {
  return Object.assign({
    service_id: HLC,
    code: "HLC",
    name: "Health Lead Connect",
    live_url: "https://healthleadconnect.example",
    subscription_tier: "business",
    account_status: "active",
    health_status: "healthy",
    last_health_check_at: "2026-12-22T01:00:00.000Z",
    score: 96,
    raw_score: 96,
    band: "healthy",
    score_band: "healthy",
    caps_applied: [],
    pillars_included: 6,
    pillars: passingPillars(),
    uptime_30d: 99.8,
    p95_ms: 220,
    ssl_days_left: 48,
    domain_days_left: 210,
    backup: { included: true, last_success_at: "2026-12-22T00:10:00.000Z", runs_30d: 30, success_30d: 30 },
    security: { spf_ok: true, dmarc_ok: true, caa_ok: true, hsts_ok: true, csp_ok: true, content_type_options_ok: true, referrer_policy_ok: true, frame_protection_ok: true },
    open_incident_count: 0
  }, over || {});
}

function portalState(over) {
  return Object.assign({
    userId: "auth-client",
    email: "pilot@example.com",
    signedOut: false,
    calls: [],
    portalSession: { client: true, display_name: "Pilot Client", services: 1 },
    clientServices: [{
      service_id: HLC,
      code: "HLC",
      name: "Health Lead Connect",
      subscription_tier: "business",
      health_status: "healthy",
      score: 96,
      score_band: "healthy",
      score_state: "scored"
    }],
    clientOverviews: { [HLC]: overview() },
    clientIncidents: { [HLC]: [] },
    clientJourneys: { [HLC]: [] },
    clientUptime: { [HLC]: [] },
    clientReports: { [HLC]: [] }
  }, over || {});
}

async function openPortal(page, over) {
  const hits = [];
  page.on("request", (req) => {
    if (req.url().includes("supabase.co") || /stripe\.com/i.test(req.url())) hits.push(req.url());
  });
  const initial = portalState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("supabase.co") || /stripe\.com/i.test(url)) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/,
        "$1>"
      );
      return route.fulfill({ status: response.status(), contentType: "text/html", body });
    }
    return route.continue();
  });
  await page.goto("/portal/");
  return hits;
}

function dashboardState(over) {
  return Object.assign({
    userId: "auth-owner",
    email: "owner@example.com",
    realtimeStatus: "SUBSCRIBED",
    calls: [],
    staff: [{ id: "staff-owner", email: "owner@example.com", role: "owner", active: true, user_id: "auth-owner" }],
    sites: [{ code: "ARKE", name: "Arke Online Support", owner_bot: "Help Desk" }],
    overview: [],
    counts: { new: 0, assigned: 0, with_bot: 0, awaiting_approval: 0, overdue: 0, stale_handoffs: 0 },
    tickets: [],
    services: [{
      id: "svc-arke",
      code: "ARKE",
      name: "Arke Online Support",
      service_type: "arke_product",
      owner_bot: "Help Desk",
      health_status: "healthy",
      active: true,
      maintenance_package: "full_monitoring",
      account_status: "active",
      subscription_tier: "business",
      needs_attention: false,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0
    }]
  }, over || {});
}

async function openDashboard(page, over) {
  const hits = [];
  page.on("request", (req) => {
    if (req.url().includes("supabase.co") || /stripe\.com/i.test(req.url())) hits.push(req.url());
  });
  const initial = dashboardState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("supabase.co") || /stripe\.com/i.test(url)) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/,
        "$1>"
      );
      return route.fulfill({ status: response.status(), contentType: "text/html", body });
    }
    return route.continue();
  });
  await page.goto("/admin/?tab=services");
  await expect(page.locator("#app")).toBeVisible();
  return hits;
}

async function openAdminService(page) {
  const nav = page.locator("nav").getByRole("button", { name: /^Services/ });
  if (!(await nav.isVisible())) await page.locator("#menu").click();
  await nav.click();
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#svcbilling")).toBeVisible();
}

test("portal shows Business entitlements and invoice fallback when Stripe billing is inactive", async ({ page }) => {
  const hits = await openPortal(page);
  await expect(page.locator("#billing-panel")).toBeVisible();
  await expect(page.locator("#billing")).toContainText("Business");
  await expect(page.locator("#billing")).toContainText("$199/month ex. GST");
  await expect(page.locator("#billing")).toContainText("30 minutes included. No rollover.");
  await expect(page.locator("#billing")).toContainText("Arke Help");
  await expect(page.locator("#billing")).toContainText("Not included");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice / Stripe portal not yet enabled");
  await expect(page.locator("#score-value")).toHaveText("96");
  expect(hits).toEqual([]);
});

test("portal renders Essential, Growth and Enterprise standalone tiers", async ({ page }) => {
  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ subscription_tier: "essential" }) }
  });
  await expect(page.locator("#billing")).toContainText("Essential");
  await expect(page.locator("#billing")).toContainText("$79/month ex. GST");
  await expect(page.locator("#billing")).toContainText("0 minutes included. No rollover.");

  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ subscription_tier: "growth" }) }
  });
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#billing")).toContainText("$449/month ex. GST");
  await expect(page.locator("#billing")).toContainText("60 minutes included. One-month rollover, total balance capped at 90 minutes.");
  await expect(page.locator("#billing")).toContainText("Hourly journey testing");
  await expect(page.locator("#billing")).toContainText("+$99/month ex. GST");

  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ subscription_tier: "enterprise" }) }
  });
  await expect(page.locator("#billing")).toContainText("Enterprise");
  await expect(page.locator("#billing")).toContainText("From $999/month ex. GST");
  await expect(page.locator("#billing")).toContainText("180 minutes included. One-month rollover, total balance capped at 360 minutes.");
  await expect(page.locator("#billing")).toContainText("24/7 P1 on-call");
  await expect(page.locator("#billing")).toContainText("From $999/month ex. GST per service");
});

test("portal renders Arke Complete bundles with independent product entitlements", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: {
      plan_key: "arke_complete",
      stripe_subscription_status: "canceled"
    },
    clientOverviews: { [HLC]: overview({ subscription_tier: "business" }) }
  });
  await expect(page.locator("#billing")).toContainText("Arke Complete");
  await expect(page.locator("#billing")).toContainText("$399/month ex. GST");
  await expect(page.locator("#billing")).toContainText("Save $58/month ($696/year)");
  await expect(page.locator("#billing")).toContainText("One consolidated invoice");
  await expect(page.locator("#billing")).toContainText("Arke AEO");
  await expect(page.locator("#billing")).toContainText("Arke Guardian");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice / Stripe portal not yet enabled");

  await openPortal(page, {
    billingEntitlements: { plan_key: "arke_complete_pro", stripe_subscription_status: "incomplete" }
  });
  await expect(page.locator("#billing")).toContainText("Arke Complete Pro");
  await expect(page.locator("#billing")).toContainText("$649/month ex. GST");
  await expect(page.locator("#billing")).toContainText("60 minutes included on Arke Help Growth");

  await openPortal(page, {
    billingEntitlements: { plan_key: "arke_complete_premium" }
  });
  await expect(page.locator("#billing")).toContainText("Arke Complete Premium");
  await expect(page.locator("#billing")).toContainText("$849/month ex. GST");
  await expect(page.locator("#billing")).toContainText("Arke AEO Implementation included");
});

test("portal shows active add-ons from a live entitlements payload and stays XSS safe", async ({ page }) => {
  const markup = "<img src=x onerror=window.__xss=1>";
  await openPortal(page, {
    billingEntitlements: {
      plan_key: "growth",
      stripe_subscription_status: "active",
      addons: { hourly_journeys: true },
      note: markup
    }
  });
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#billing")).toContainText("Active Stripe subscription");
  await expect(page.locator("#billing")).toContainText("Hourly journey testing");
  await expect(page.locator("#billing")).toContainText("Active");
  await expect(page.locator("#billing img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await expect(page.locator("body")).not.toContainText(markup);
});

test("portal billing panel fits a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page, {
    billingEntitlements: { plan_key: "arke_complete_premium", stripe_subscription_status: "canceled" }
  });
  await expect(page.locator("#billing-panel")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("admin billing summary shows plan, bundle and invoice fallback without Stripe calls", async ({ page }) => {
  const hits = await openDashboard(page);
  await openAdminService(page);
  await expect(page.locator("#svcbilling")).toContainText("Business");
  await expect(page.locator("#svcbilling")).toContainText("$199/month ex. GST");
  await expect(page.locator("#svcbilling")).toContainText("No Arke Complete bundle");
  await expect(page.locator("#svcbilling")).toContainText("Arke Help: Included");
  await expect(page.locator("#svcbilling")).toContainText("Billing managed by invoice / Stripe portal not yet enabled");
  await expect(page.locator("#svcmaint-title")).toHaveText("Maintenance Package & Checks");
  expect(hits).toEqual([]);
});

test("admin billing summary renders Complete Pro add-ons and stays read only", async ({ page }) => {
  await openDashboard(page, {
    billingEntitlements: {
      plan_key: "arke_complete_pro",
      stripe_subscription_status: "active",
      addons: { hourly_journeys: true }
    },
    services: [{
      id: "svc-arke",
      code: "ARKE",
      name: "Arke Online Support",
      service_type: "arke_product",
      owner_bot: "Help Desk",
      health_status: "healthy",
      active: true,
      maintenance_package: "full_monitoring",
      account_status: "active",
      subscription_tier: "growth",
      needs_attention: false,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0
    }]
  });
  await openAdminService(page);
  await expect(page.locator("#svcbilling")).toContainText("Arke Complete Pro");
  await expect(page.locator("#svcbilling")).toContainText("$649/month ex. GST");
  await expect(page.locator("#svcbilling")).toContainText("Hourly journey testing: Active");
  await expect(page.locator("#svcbilling")).toContainText("Active Stripe subscription");
  await expect(page.getByRole("button", { name: /upgrade|checkout|subscribe|pay/i })).toHaveCount(0);
});
