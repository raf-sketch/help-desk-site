const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const HLC = "11111111-1111-4111-8111-111111111111";
const ACCOUNT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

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

function backendPayload(planCode, status, extras) {
  const helpTier = planCode === "arke_complete" ? "business" : planCode.indexOf("arke_complete") === 0 ? "growth" : String(planCode).replace("help_", "");
  const active = status === "active" || status === "trialing";
  return Object.assign({
    ok: true,
    account_id: ACCOUNT,
    currency: "AUD",
    tax: "ex_gst",
    subscription: {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      plan_code: planCode,
      status: status,
      billing_cycle: "monthly",
      is_consolidated_bundle: planCode.indexOf("arke_complete") === 0
    },
    plan: {
      key: planCode,
      code: planCode,
      name: planCode,
      kind: planCode.indexOf("arke_complete") === 0 ? "bundle" : "standalone"
    },
    add_ons: [
      { code: "addon_hourly_journeys", name: "Hourly Journey Add-On", active: false },
      { code: "addon_p1_oncall_service", name: "Enterprise 24/7 P1 On-Call (per service)", active: false },
      { code: "addon_p1_oncall_multisite", name: "Enterprise 24/7 P1 On-Call (multi-site)", active: false }
    ],
    entitlements: {
      arke_help: {
        enabled: active,
        tier: helpTier,
        engineering_minutes_included: helpTier === "enterprise" ? 180 : helpTier === "growth" ? 60 : helpTier === "business" ? 30 : 0,
        engineering_balance_cap_minutes: helpTier === "enterprise" ? 360 : helpTier === "growth" ? 90 : helpTier === "business" ? 30 : 0
      },
      arke_aeo: { enabled: active && planCode.indexOf("arke_complete") === 0, implementation_included: planCode === "arke_complete_premium" },
      arke_guardian: { enabled: active && planCode.indexOf("arke_complete") === 0 }
    }
  }, extras || {});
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

async function fulfillBilling(route, initial, request) {
  const url = request.url();
  if (!url.includes("/functions/v1/billing-entitlements")) return false;
  if (initial.billingEntitlementsError) {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false }) });
    return true;
  }
  const payload = Object.prototype.hasOwnProperty.call(initial, "billingEntitlements")
    ? initial.billingEntitlements
    : { ok: true, account_id: null, plan: null, subscription: null };
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(payload) });
  return true;
}

async function openPortal(page, over) {
  const hits = [];
  const billingCalls = [];
  page.on("request", (req) => {
    if (req.url().includes("/functions/v1/billing-entitlements")) {
      billingCalls.push({
        url: req.url(),
        method: req.method(),
        authorization: req.headers().authorization || "",
        apikey: req.headers().apikey || ""
      });
    }
    if ((req.url().includes("supabase.co") && !req.url().includes("/functions/v1/billing-entitlements")) || /stripe\.com/i.test(req.url())) hits.push(req.url());
  });
  const initial = portalState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (await fulfillBilling(route, initial, request)) return;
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
  return { hits, billingCalls };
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
  const billingCalls = [];
  page.on("request", (req) => {
    if (req.url().includes("/functions/v1/billing-entitlements")) {
      billingCalls.push({
        url: req.url(),
        method: req.method(),
        authorization: req.headers().authorization || "",
        apikey: req.headers().apikey || ""
      });
    }
    if ((req.url().includes("supabase.co") && !req.url().includes("/functions/v1/billing-entitlements")) || /stripe\.com/i.test(req.url())) hits.push(req.url());
  });
  const initial = dashboardState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (await fulfillBilling(route, initial, request)) return;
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
  return { hits, billingCalls };
}

async function openAdminService(page) {
  const nav = page.locator("nav").getByRole("button", { name: /^Services/ });
  if (!(await nav.isVisible())) await page.locator("#menu").click();
  await nav.click();
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#v-service")).not.toHaveClass(/\boff\b/);
  await expect(page.locator("#svcbilling")).toBeVisible();
}

test("portal shows Business entitlements and invoice fallback when Stripe billing is inactive", async ({ page }) => {
  const { hits, billingCalls } = await openPortal(page);
  await expect(page.locator("#billing-panel")).toBeVisible();
  await expect(page.locator("#billing")).toContainText("Business");
  await expect(page.locator("#billing")).toContainText("A$219 a month");
  await expect(page.locator("#billing")).toContainText("30 minutes included. No rollover.");
  await expect(page.locator("#billing")).toContainText("Arke Help");
  await expect(page.locator("#billing")).toContainText("Not included");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice");
  await expect(page.locator("#score-value")).toHaveText("96");
  expect(hits).toEqual([]);
  expect(billingCalls.length).toBeGreaterThan(0);
  expect(billingCalls[0].method).toBe("GET");
  expect(billingCalls[0].url).toContain("/functions/v1/billing-entitlements?service_id=" + encodeURIComponent(HLC));
  expect(billingCalls[0].authorization).toBe("Bearer test-access-token");
  expect(billingCalls[0].apikey).toBe("sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi");
});

test("portal renders Backend PR 24 Business, Growth and Enterprise payloads", async ({ page }) => {
  await openPortal(page, { billingEntitlements: backendPayload("help_business", "active") });
  await expect(page.locator("#billing")).toContainText("Business");
  await expect(page.locator("#billing")).toContainText("A$219 a month");
  await expect(page.locator("#billing")).toContainText("Active subscription");

  await openPortal(page, {
    billingEntitlements: backendPayload("help_growth", "active", {
      add_ons: [{ code: "addon_hourly_journeys", active: true }]
    })
  });
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#billing")).toContainText("A$494 a month");
  await expect(page.locator("#billing")).toContainText("Hourly journey testing");
  await expect(page.locator("#billing")).toContainText("Active");

  await openPortal(page, { billingEntitlements: backendPayload("help_enterprise", "active") });
  await expect(page.locator("#billing")).toContainText("Enterprise");
  await expect(page.locator("#billing")).toContainText("From A$1,099 a month");
  await expect(page.locator("#billing")).toContainText("24/7 P1 on-call");
});

test("portal renders Arke Complete bundles from Backend PR 24 payloads", async ({ page }) => {
  await openPortal(page, { billingEntitlements: backendPayload("arke_complete", "canceled") });
  await expect(page.locator("#billing")).toContainText("Arke Complete");
  await expect(page.locator("#billing")).toContainText("A$439 a month");
  await expect(page.locator("#billing")).toContainText("Save A$53 a month compared with buying them separately");
  await expect(page.locator("#billing")).toContainText("One consolidated invoice");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice");

  await openPortal(page, { billingEntitlements: backendPayload("arke_complete_premium", "active") });
  await expect(page.locator("#billing")).toContainText("Arke Complete");
  await expect(page.locator("#billing")).toContainText("A$439 a month");
  await expect(page.locator("#billing")).not.toContainText("Arke AEO Implementation included");
  await expect(page.locator("#billing")).toContainText("Active subscription");
});

test("portal falls back when billing-entitlements is unreachable or has no subscription", async ({ page }) => {
  await openPortal(page, { billingEntitlementsError: true });
  await expect(page.locator("#billing")).toContainText("Business");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice");

  await openPortal(page, {
    billingEntitlements: { ok: true, account_id: null, plan: null, subscription: null }
  });
  await expect(page.locator("#billing")).toContainText("Business");
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice");
});

test("portal shows active add-ons from a live entitlements payload and stays XSS safe", async ({ page }) => {
  const markup = "<img src=x onerror=window.__xss=1>";
  await openPortal(page, {
    billingEntitlements: backendPayload("help_growth", "active", {
      add_ons: [{ code: "addon_hourly_journeys", active: true }],
      note: markup
    })
  });
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#billing")).toContainText("Active subscription");
  await expect(page.locator("#billing")).toContainText("Hourly journey testing");
  await expect(page.locator("#billing img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await expect(page.locator("body")).not.toContainText(markup);
});

test("portal billing panel fits a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page, { billingEntitlements: backendPayload("arke_complete_premium", "canceled") });
  await expect(page.locator("#billing-panel")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("admin billing summary shows plan, bundle and invoice fallback without Stripe calls", async ({ page }) => {
  const { hits, billingCalls } = await openDashboard(page);
  await openAdminService(page);
  await expect(page.locator("#svcbilling")).toContainText("Business");
  await expect(page.locator("#svcbilling")).toContainText("A$219 a month");
  await expect(page.locator("#svcbilling")).toContainText("No Arke Complete bundle");
  await expect(page.locator("#svcbilling")).toContainText("Arke Help: Included");
  await expect(page.locator("#svcbilling")).toContainText("Billing managed by invoice");
  await expect(page.locator("#svcbilling")).toContainText("Prices in Australian dollars, all-inclusive.");
  await expect(page.locator("#svcscore")).toContainText("Site Care Score:");
  await expect(page.locator("#svcmaint-title")).toHaveText("Maintenance Package & Checks");
  expect(hits).toEqual([]);
  expect(billingCalls.length).toBeGreaterThan(0);
  expect(billingCalls[0].method).toBe("GET");
  expect(billingCalls[0].url).toContain("service_id=" + encodeURIComponent("svc-arke"));
  expect(billingCalls[0].authorization).toBe("Bearer test-access-token");
  expect(billingCalls[0].apikey).toBe("sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi");
});

test("admin billing summary shows all-inclusive plan prices", async ({ page }) => {
  const cases = [
    ["help_essential", "Essential", "A$87 a month"],
    ["help_growth", "Growth", "A$494 a month"],
    ["help_enterprise", "Enterprise", "From A$1,099 a month"]
  ];
  for (const [plan, name, price] of cases) {
    await openDashboard(page, { billingEntitlements: backendPayload(plan, "canceled") });
    await openAdminService(page);
    await expect(page.locator("#svcbilling")).toContainText(name);
    await expect(page.locator("#svcbilling")).toContainText(price);
    await expect(page.locator("#svcbilling")).toContainText("Prices in Australian dollars, all-inclusive.");
    await expect(page.locator("#svcbilling")).not.toContainText("GST");
  }
});

test("admin billing summary renders Complete Pro add-ons and stays read only", async ({ page }) => {
  await openDashboard(page, {
    billingEntitlements: backendPayload("arke_complete_pro", "active", {
      add_ons: [{ code: "addon_hourly_journeys", active: true }]
    }),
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
  await expect(page.locator("#svcbilling")).toContainText("Arke Complete");
  await expect(page.locator("#svcbilling")).toContainText("A$439 a month");
  await expect(page.locator("#svcbilling")).toContainText("Hourly journey testing: Not available on this plan");
  await expect(page.locator("#svcbilling")).toContainText("Active subscription");
  await expect(page.getByRole("button", { name: /upgrade|checkout|subscribe|pay/i })).toHaveCount(0);
});
