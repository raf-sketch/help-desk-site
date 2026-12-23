const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const HLC = "11111111-1111-4111-8111-111111111111";
const CINCO = "22222222-2222-4222-8222-222222222222";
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
  const bundled = planCode.indexOf("arke_complete") === 0;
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
      is_consolidated_bundle: bundled
    },
    plan: {
      key: planCode,
      code: planCode,
      name: planCode,
      kind: bundled ? "bundle" : "standalone"
    },
    bundle: {
      is_bundle: bundled,
      components: bundled ? [
        { product: "arke_help", plan_code: helpTier === "growth" ? "help_growth" : "help_business" },
        { product: "arke_aeo", plan_code: "aeo_standard" },
        { product: "arke_guardian", plan_code: "guardian_business" }
      ] : []
    },
    add_ons: [
      { code: "addon_hourly_journeys", name: "Hourly Journey Add-On", active: false }
    ],
    entitlements: {
      arke_help: {
        enabled: active,
        tier: helpTier,
        engineering_minutes_included: helpTier === "growth" ? 60 : helpTier === "business" ? 30 : 0,
        engineering_balance_cap_minutes: helpTier === "growth" ? 90 : helpTier === "business" ? 30 : 0
      },
      arke_aeo: { enabled: active && bundled, implementation_included: planCode === "arke_complete_premium" },
      arke_guardian: { enabled: active && bundled }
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

async function openPortal(page, over) {
  const initial = portalState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      if (initial.billingEntitlementsError) {
        return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false }) });
      }
      const serviceId = new URL(url).searchParams.get("service_id") || "";
      if (initial.billingDelayMs && initial.billingDelayServiceId === serviceId) {
        await new Promise((resolve) => setTimeout(resolve, initial.billingDelayMs));
      }
      const byService = initial.billingEntitlementsByService || {};
      const payload = Object.prototype.hasOwnProperty.call(byService, serviceId)
        ? byService[serviceId]
        : Object.prototype.hasOwnProperty.call(initial, "billingEntitlements")
          ? initial.billingEntitlements
          : { ok: true, account_id: null, plan: null, subscription: null };
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(payload) });
    }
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
}

async function expectNoFakeExternalScores(page) {
  const aeo = page.locator('[data-product="arke_aeo"]');
  const guardian = page.locator('[data-product="arke_guardian"]');
  await expect(aeo).toContainText("Live metrics not yet wired");
  await expect(guardian).toContainText("Live metrics not yet wired");
  await expect(aeo).not.toContainText("/ 100");
  await expect(guardian).not.toContainText("/ 100");
  await expect(aeo.locator(".eco-score")).toHaveCount(0);
  await expect(guardian.locator(".eco-score")).toHaveCount(0);
}

test("portal shows the Arke Complete ecosystem switcher and live Help score", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: backendPayload("arke_complete", "active", {
      ecosystem: {
        unified: true,
        products: {
          arke_aeo: { included: true, score: 88 },
          arke_guardian: { included: true, reputation_score: 73 }
        }
      }
    })
  });
  await expect(page.locator("#ecosystem-panel")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Arke Help" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Arke AEO" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Arke Guardian" })).toBeVisible();
  await expect(page.locator('[data-product="arke_help"]')).toContainText("96 / 100");
  await expect(page.locator('[data-product="arke_help"]')).toContainText("All Systems Operational");
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Included in your bundle");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Included in your bundle");
  await expectNoFakeExternalScores(page);
  await expect(page.locator("body")).not.toContainText("88");
  await expect(page.locator("#ecosystem-panel")).not.toContainText("73");
  await expect(page.locator("#score-value")).toHaveText("96");

  const aeoLink = page.locator('[data-product="arke_aeo"] a');
  const guardianLink = page.locator('[data-product="arke_guardian"] a');
  await expect(aeoLink).toHaveAttribute("href", "https://arkeaeo.com");
  await expect(guardianLink).toHaveAttribute("href", "https://arkeguardian.com");
  await expect(aeoLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(guardianLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(aeoLink).toHaveAttribute("target", "_blank");

  await page.getByRole("tab", { name: "Arke AEO" }).click();
  await expect(page.locator("#eco-product")).toBeVisible();
  await expect(page.locator("#eco-product")).toContainText("Included in your bundle");
  await expect(page.locator("#eco-product")).toContainText("Live metrics not yet wired");
  await expect(page.locator("#score-panel")).toBeHidden();
  await expect(page.locator("#eco-product")).not.toContainText("/ 100");

  await page.getByRole("tab", { name: "Arke Help" }).click();
  await expect(page.locator("#score-panel")).toBeVisible();
  await expect(page.locator("#score-value")).toHaveText("96");
});

test("portal standalone plan shows upgrade state for AEO and Guardian", async ({ page }) => {
  await openPortal(page, { billingEntitlements: backendPayload("help_business", "active") });
  await expect(page.locator('[data-product="arke_help"]')).toContainText("96 / 100");
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Not included");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Not included");
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Available on Arke Complete bundles.");
  await expectNoFakeExternalScores(page);
  await expect(page.locator("#billing")).toContainText("Business");
});

test("portal canceled and unwired fallback stay truthful without fake scores", async ({ page }) => {
  await openPortal(page, { billingEntitlements: backendPayload("arke_complete", "canceled") });
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice / Stripe portal not yet enabled");
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Not included");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Not included");
  await expectNoFakeExternalScores(page);

  await openPortal(page, { billingEntitlementsError: true });
  await expect(page.locator("#billing")).toContainText("Billing managed by invoice / Stripe portal not yet enabled");
  await expect(page.locator('[data-product="arke_help"]')).toContainText("96 / 100");
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Billing managed by invoice");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Billing managed by invoice");
  await expect(page.locator("#apperr")).toBeHidden();
  await expectNoFakeExternalScores(page);

  await openPortal(page, {
    billingEntitlements: { ok: true, account_id: null, plan: null, subscription: null }
  });
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Billing managed by invoice");
  await expect(page.locator("#score-value")).toHaveText("96");
  await expectNoFakeExternalScores(page);
});

test("portal renders wired live AEO and Guardian summary metrics", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: backendPayload("arke_complete", "active", {
      ecosystem: {
        unified: true,
        products: {
          arke_aeo: {
            included: true,
            metrics_wired: true,
            metrics_status: "ok",
            metrics: {
              score: 88,
              status_label: "Visible in answers",
              checked_at: "2026-12-22T01:00:00.000Z",
              summary_text: "AEO visibility is holding steady."
            }
          },
          arke_guardian: {
            included: true,
            metrics_wired: true,
            metrics_status: "ok",
            metrics: {
              score: 77,
              status_label: "Reputation stable",
              checked_at: "2026-12-22T02:00:00.000Z",
              summary_text: "Guardian checks completed."
            }
          }
        }
      }
    })
  });
  const aeo = page.locator('[data-product="arke_aeo"]');
  const guardian = page.locator('[data-product="arke_guardian"]');
  await expect(aeo.locator(".eco-score")).toHaveText("88 / 100");
  await expect(aeo).toContainText("Visible in answers");
  await expect(aeo).toContainText("AEO visibility is holding steady.");
  await expect(aeo.locator(".eco-checked")).toContainText("Checked");
  await expect(aeo.locator(".eco-checked")).toContainText("AEST");
  await expect(guardian.locator(".eco-score")).toHaveText("77 / 100");
  await expect(guardian).toContainText("Reputation stable");
  await expect(aeo).not.toContainText("Live metrics not yet wired");
  await page.getByRole("tab", { name: "Arke AEO" }).click();
  await expect(page.locator("#eco-product .eco-score")).toHaveText("88 / 100");
  await expect(page.locator("#eco-product")).toContainText("Visible in answers");
});

test("portal shows unavailable metrics without inventing scores", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: backendPayload("arke_complete", "active", {
      ecosystem: {
        unified: true,
        products: {
          arke_aeo: {
            included: true,
            metrics_wired: true,
            metrics_status: "unavailable",
            metrics: { score: 88, status_label: "Should not render" }
          },
          arke_guardian: {
            included: true,
            metrics_wired: false,
            metrics_status: "unavailable",
            score: 73
          }
        }
      }
    })
  });
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Live metrics temporarily unavailable");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Live metrics temporarily unavailable");
  await expect(page.locator('[data-product="arke_aeo"]')).not.toContainText("88");
  await expect(page.locator('[data-product="arke_guardian"]')).not.toContainText("73");
  await expect(page.locator('[data-product="arke_aeo"] .eco-score')).toHaveCount(0);
});

test("portal uses Open with SSO only for allowlisted HTTPS handoff URLs", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: backendPayload("arke_complete", "active", {
      ecosystem: {
        unified: true,
        products: {
          arke_aeo: {
            included: true,
            sso_ready: true,
            sso_url: "https://arkeaeo.com/sso?token=live"
          },
          arke_guardian: {
            included: true,
            sso_ready: true,
            sso_url: "https://evil.example/phish"
          }
        }
      }
    })
  });
  const aeoLink = page.locator('[data-product="arke_aeo"] a');
  const guardianLink = page.locator('[data-product="arke_guardian"] a');
  await expect(aeoLink).toHaveText("Open with SSO");
  await expect(aeoLink).toHaveAttribute("href", "https://arkeaeo.com/sso?token=live");
  await expect(aeoLink).toHaveAttribute("target", "_blank");
  await expect(aeoLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(guardianLink).toHaveText("Open Arke Guardian");
  await expect(guardianLink).toHaveAttribute("href", "https://arkeguardian.com");
  await expect(page.locator("body")).not.toContainText("evil.example");
});

test("portal labels included inactive products truthfully", async ({ page }) => {
  await openPortal(page, {
    billingEntitlements: backendPayload("arke_complete", "canceled", {
      ecosystem: {
        unified: true,
        products: {
          arke_help: { included: true, enabled: false, status: "inactive" },
          arke_aeo: { included: true, enabled: false, status: "inactive" },
          arke_guardian: { included: true, enabled: false, status: "inactive" }
        }
      }
    })
  });
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Included, inactive");
  await expect(page.locator('[data-product="arke_guardian"]')).toContainText("Included, inactive");
  await expect(page.locator('[data-product="arke_aeo"]')).not.toContainText("Not included");
  await expectNoFakeExternalScores(page);
});

test("portal ignores a stale billing response after switching services", async ({ page }) => {
  await openPortal(page, {
    portalSession: { client: true, display_name: "Pilot Client", services: 2 },
    billingDelayMs: 1200,
    billingDelayServiceId: HLC,
    clientServices: [
      {
        service_id: HLC,
        code: "HLC",
        name: "Health Lead Connect",
        subscription_tier: "business",
        health_status: "healthy",
        score: 96,
        score_band: "healthy",
        score_state: "scored"
      },
      {
        service_id: CINCO,
        code: "CINCO",
        name: "Cinco Medical",
        subscription_tier: "growth",
        health_status: "healthy",
        score: 90,
        score_band: "healthy",
        score_state: "scored"
      }
    ],
    clientOverviews: {
      [HLC]: overview(),
      [CINCO]: overview({
        service_id: CINCO,
        code: "CINCO",
        name: "Cinco Medical",
        subscription_tier: "growth",
        score: 90,
        raw_score: 90
      })
    },
    billingEntitlementsByService: {
      [HLC]: backendPayload("help_business", "active"),
      [CINCO]: backendPayload("help_growth", "active")
    }
  });
  await expect(page.locator("#service-switch")).toBeVisible();
  await page.locator("#service-switch").selectOption(CINCO);
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#service-title")).toHaveText("Cinco Medical");
  await page.waitForTimeout(1500);
  await expect(page.locator("#billing")).toContainText("Growth");
  await expect(page.locator("#billing")).not.toContainText("Business");
  await expect(page.locator("#service-title")).toHaveText("Cinco Medical");
});

test("ecosystem overview fits a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page, { billingEntitlements: backendPayload("arke_complete_premium", "active") });
  await expect(page.locator("#ecosystem-panel")).toBeVisible();
  await expect(page.locator('[data-product="arke_aeo"]')).toContainText("Included in your bundle");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
