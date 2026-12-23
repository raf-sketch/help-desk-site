const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const billing = require("../assets/billing-entitlements.js");

const shipped = [
  "assets/billing-entitlements.js",
  "portal/portal.js",
  "portal/index.html",
  "admin/dashboard.js",
  "admin/index.html"
];

test("standalone tiers expose approved AUD prices, minutes and rollover caps", () => {
  const essential = billing.entitlementsView(null, "essential");
  assert.equal(essential.planLabel, "Essential");
  assert.equal(essential.priceLabel, "$79/month ex. GST");
  assert.equal(essential.engineeringMinutes, 0);
  assert.equal(essential.rolloverCapMinutes, 0);
  assert.equal(essential.products[0].active, true);
  assert.equal(essential.products[1].active, false);

  const business = billing.entitlementsView(null, "business");
  assert.equal(business.planLabel, "Business");
  assert.equal(business.priceLabel, "$199/month ex. GST");
  assert.equal(business.engineeringMinutes, 30);
  assert.equal(business.rolloverLabel, "No rollover");

  const growth = billing.entitlementsView(null, "growth");
  assert.equal(growth.planLabel, "Growth");
  assert.equal(growth.priceLabel, "$449/month ex. GST");
  assert.equal(growth.engineeringMinutes, 60);
  assert.equal(growth.rolloverCapMinutes, 90);
  assert.equal(growth.addons[0].available, true);
  assert.equal(growth.addons[0].priceLabel, "+$99/month ex. GST");
  assert.equal(growth.addons[1].available, false);

  const enterprise = billing.entitlementsView(null, "enterprise");
  assert.equal(enterprise.planLabel, "Enterprise");
  assert.equal(enterprise.priceLabel, "From $999/month ex. GST");
  assert.equal(enterprise.engineeringMinutes, 180);
  assert.equal(enterprise.rolloverCapMinutes, 360);
  assert.equal(enterprise.addons[1].available, true);
  assert.match(enterprise.enterpriseNote, /\$1,499 to \$2,499/);
});

test("Arke Complete bundles keep independent product entitlements and the approved saving", () => {
  const complete = billing.entitlementsView(null, "arke_complete");
  assert.equal(complete.planLabel, "Arke Complete");
  assert.equal(complete.priceLabel, "$399/month ex. GST");
  assert.equal(complete.bundleActive, true);
  assert.equal(complete.helpTier, "business");
  assert.equal(complete.engineeringMinutes, 30);
  assert.equal(complete.savingsLabel, "Save $58/month ($696/year)");
  assert.equal(complete.invoiceLabel, "One consolidated invoice");
  assert.deepEqual(complete.products.map((row) => row.active), [true, true, true]);

  const pro = billing.entitlementsView(null, "complete_pro");
  assert.equal(pro.planLabel, "Arke Complete Pro");
  assert.equal(pro.priceLabel, "$649/month ex. GST");
  assert.equal(pro.helpTier, "growth");
  assert.equal(pro.engineeringMinutes, 60);
  assert.equal(pro.rolloverCapMinutes, 90);

  const premium = billing.entitlementsView(null, "arke_complete_premium");
  assert.equal(premium.planLabel, "Arke Complete Premium");
  assert.equal(premium.priceLabel, "$849/month ex. GST");
  assert.equal(premium.aeoImplementation, true);
  assert.equal(premium.savingsLabel, "Save $58/month ($696/year)");
});

test("legacy pro maps to Growth entitlements and unknown tiers stay unavailable", () => {
  assert.equal(billing.normalizePlanKey("Pro"), "growth");
  assert.equal(billing.entitlementsView(null, "pro").planLabel, "Growth");
  const unknown = billing.entitlementsView(null, "standard");
  assert.equal(unknown.planLabel, "Plan details unavailable");
  assert.equal(unknown.billingStatus, billing.FALLBACK_BILLING);
});

test("inactive Stripe billing falls back to invoice management", () => {
  const missing = billing.entitlementsView(null, "business", { live: false });
  assert.equal(missing.live, false);
  assert.equal(missing.stripeActive, false);
  assert.equal(missing.fallback, true);
  assert.equal(missing.billingStatus, "Billing managed by invoice / Stripe portal not yet enabled");

  const inactive = billing.entitlementsView({
    plan_key: "growth",
    stripe_subscription_status: "canceled"
  }, "business", { live: true });
  assert.equal(inactive.planLabel, "Growth");
  assert.equal(inactive.stripeActive, false);
  assert.equal(inactive.billingStatus, billing.FALLBACK_BILLING);
});

test("active Stripe payloads can mark add-ons without inventing unavailable extras", () => {
  const view = billing.entitlementsView({
    plan_key: "growth",
    stripe_subscription_status: "active",
    addons: { hourly_journeys: true, p1_oncall: true }
  }, "essential", { live: true });
  assert.equal(view.stripeActive, true);
  assert.equal(view.billingStatus, "Active Stripe subscription");
  assert.equal(view.addons[0].active, true);
  assert.equal(view.addons[1].active, false);
  assert.equal(view.addons[1].available, false);

  const enterprise = billing.entitlementsView({
    subscription_tier: "enterprise",
    stripe_subscription_status: "trialing",
    addons: ["p1_oncall_multisite"]
  }, "", { live: true });
  assert.equal(enterprise.addons[1].active, true);
  assert.equal(enterprise.addons[1].stateLabel, "Active multi-site retainer");
  assert.equal(enterprise.addons[1].priceLabel, "$1,500/month ex. GST multi-site retainer");
});

test("payload entitlements stay independent across products", () => {
  const view = billing.entitlementsView({
    bundle_key: "arke_complete",
    entitlements: { arke_help: true, arke_aeo: false, arke_guardian: true }
  }, "", { live: true });
  assert.equal(view.products[0].stateLabel, "Included");
  assert.equal(view.products[1].stateLabel, "Not included");
  assert.equal(view.products[2].stateLabel, "Included");
});

function backendPayload(planCode, status, extras) {
  const helpTier = planCode === "arke_complete" ? "business" : planCode.indexOf("arke_complete") === 0 ? "growth" : planCode.replace("help_", "");
  return Object.assign({
    ok: true,
    account_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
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
        enabled: status === "active" || status === "trialing",
        tier: helpTier,
        engineering_minutes_included: helpTier === "enterprise" ? 180 : helpTier === "growth" ? 60 : helpTier === "business" ? 30 : 0,
        engineering_balance_cap_minutes: helpTier === "enterprise" ? 360 : helpTier === "growth" ? 90 : helpTier === "business" ? 30 : 0
      },
      arke_aeo: { enabled: planCode.indexOf("arke_complete") === 0 && (status === "active" || status === "trialing"), implementation_included: planCode === "arke_complete_premium" },
      arke_guardian: { enabled: planCode.indexOf("arke_complete") === 0 && (status === "active" || status === "trialing") }
    }
  }, extras || {});
}

test("Backend PR 24 payloads map Business, Growth, Enterprise, Complete and Premium", () => {
  const business = billing.entitlementsView(backendPayload("help_business", "active"), "essential", { live: true });
  assert.equal(business.planLabel, "Business");
  assert.equal(business.engineeringMinutes, 30);
  assert.equal(business.stripeActive, true);
  assert.equal(business.products[0].active, true);
  assert.equal(business.products[1].active, false);

  const growth = billing.entitlementsView(backendPayload("help_growth", "active", {
    add_ons: [{ code: "addon_hourly_journeys", active: true }]
  }), "", { live: true });
  assert.equal(growth.planLabel, "Growth");
  assert.equal(growth.engineeringMinutes, 60);
  assert.equal(growth.rolloverCapMinutes, 90);
  assert.equal(growth.addons[0].active, true);

  const enterprise = billing.entitlementsView(backendPayload("help_enterprise", "trialing", {
    add_ons: [{ code: "addon_p1_oncall_multisite", active: true }]
  }), "", { live: true });
  assert.equal(enterprise.planLabel, "Enterprise");
  assert.equal(enterprise.engineeringMinutes, 180);
  assert.equal(enterprise.addons[1].stateLabel, "Active multi-site retainer");

  const complete = billing.entitlementsView(backendPayload("arke_complete", "active"), "", { live: true });
  assert.equal(complete.planLabel, "Arke Complete");
  assert.deepEqual(complete.products.map((row) => row.active), [true, true, true]);

  const premium = billing.entitlementsView(backendPayload("arke_complete_premium", "active"), "", { live: true });
  assert.equal(premium.planLabel, "Arke Complete Premium");
  assert.equal(premium.aeoImplementation, true);
});

test("canceled and missing backend subscriptions fall back without inventing Stripe state", () => {
  const canceled = billing.entitlementsView(backendPayload("help_growth", "canceled"), "business", { live: true });
  assert.equal(canceled.planLabel, "Growth");
  assert.equal(canceled.stripeActive, false);
  assert.equal(canceled.billingStatus, billing.FALLBACK_BILLING);
  assert.equal(canceled.products[0].active, false);

  const missing = { ok: true, account_id: null, plan: null, subscription: null };
  assert.equal(billing.hasEntitlementPayload(missing), false);
  const fallback = billing.entitlementsView(missing, "business", { live: true });
  assert.equal(fallback.live, false);
  assert.equal(fallback.planLabel, "Business");
  assert.equal(fallback.billingStatus, billing.FALLBACK_BILLING);
});

test("plan key and subscription status also accept the documented fallbacks", () => {
  const keyed = billing.entitlementsView({
    plan: { key: "arke_complete_pro", name: "Arke Complete Pro" },
    subscription: { status: "active" }
  }, "", { live: true });
  assert.equal(keyed.planLabel, "Arke Complete Pro");
  assert.equal(keyed.stripeActive, true);

  const legacy = billing.entitlementsView({
    plan_key: "growth",
    subscription_status: "active"
  }, "", { live: true });
  assert.equal(legacy.planLabel, "Growth");
  assert.equal(legacy.stripeActive, true);
});

test("billing entitlements URL encodes the service id", () => {
  assert.equal(
    billing.entitlementsUrl("https://otzizwvltiiaaimjnwzd.supabase.co", "svc 1"),
    "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/billing-entitlements?service_id=svc%201"
  );
});

test("billing copy uses Australian English and avoids dash punctuation", () => {
  const lines = [
    billing.FALLBACK_BILLING,
    billing.entitlementsView(null, "growth").engineeringLabel,
    billing.entitlementsView(null, "enterprise").enterpriseNote,
    billing.entitlementsView(null, "arke_complete").readOnlyNote
  ].join(" ");
  assert.equal(lines.includes("\u2014"), false);
  assert.equal(lines.includes("\u2013"), false);
  assert.equal(/Optimal DX/i.test(lines), false);
  billing.summaryLines(billing.entitlementsView(null, "business")).forEach((line) => {
    assert.equal(line.includes("\u2014"), false);
    assert.equal(line.includes("\u2013"), false);
  });
});

function completeEcosystemPayload() {
  const payload = backendPayload("arke_complete", "active");
  payload.bundle = {
    is_bundle: true,
    components: [
      { product: "arke_help", plan_code: "help_business" },
      { product: "arke_aeo", plan_code: "aeo_standard" },
      { product: "arke_guardian", plan_code: "guardian_business" }
    ]
  };
  payload.ecosystem = {
    unified: true,
    products: {
      arke_help: { included: true },
      arke_aeo: { included: true, url: "https://arkeaeo.com", score: 88, visibility_score: 91 },
      arke_guardian: { included: true, url: "https://evil.example", reputation_score: 77 }
    }
  };
  return payload;
}

test("ecosystem view uses live Help health and never copies AEO or Guardian scores", () => {
  const view = billing.ecosystemView(completeEcosystemPayload(), "business", { live: true }, {
    score: 96,
    statusLabel: "All Systems Operational",
    bandLabel: "Healthy"
  });
  assert.equal(view.bundled, true);
  assert.equal(view.products[0].score, 96);
  assert.equal(view.products[0].scoreLabel, "96 / 100");
  assert.equal(view.products[0].statusLabel, "All Systems Operational");
  assert.equal(view.products[1].entitlementLabel, "Included in your bundle");
  assert.equal(view.products[2].entitlementLabel, "Included in your bundle");
  assert.equal(view.products[1].score, null);
  assert.equal(view.products[2].score, null);
  assert.equal(view.products[1].metricsNote, "Live metrics not yet wired");
  assert.equal(view.products[2].metricsNote, "Live metrics not yet wired");
  assert.equal(view.products[1].href, "https://arkeaeo.com");
  assert.equal(view.products[2].href, "https://arkeguardian.com");
  assert.equal(JSON.stringify(view).includes("88"), false);
  assert.equal(JSON.stringify(view).includes("91"), false);
  assert.equal(JSON.stringify(view).includes("77"), false);
});

test("standalone live plans mark AEO and Guardian as not included", () => {
  const view = billing.ecosystemView(backendPayload("help_business", "active"), "business", { live: true }, {
    score: 96,
    statusLabel: "All Systems Operational",
    bandLabel: "Healthy"
  });
  assert.equal(view.bundled, false);
  assert.equal(view.products[0].entitlementLabel, "Included");
  assert.equal(view.products[1].entitlementLabel, "Not included");
  assert.equal(view.products[2].entitlementLabel, "Not included");
  assert.equal(view.products[1].upgradeNote, "Available on Arke Complete bundles.");
  assert.equal(view.products[0].scoreLabel, "96 / 100");
});

test("canceled, missing and unreachable entitlements keep invoice card fallback without fake scores", () => {
  const canceled = billing.ecosystemView(backendPayload("arke_complete", "canceled"), "business", { live: true }, {
    score: 81,
    statusLabel: "Degraded",
    bandLabel: "Needs attention"
  });
  assert.equal(canceled.products[1].entitlementLabel, "Not included");
  assert.equal(canceled.products[2].entitlementLabel, "Not included");
  assert.equal(canceled.products[1].score, null);
  assert.equal(canceled.products[0].score, 81);

  const missing = { ok: true, account_id: null, plan: null, subscription: null };
  const fallback = billing.ecosystemView(missing, "business", { live: true }, {
    score: 96,
    statusLabel: "All Systems Operational",
    bandLabel: "Healthy"
  });
  assert.equal(fallback.live, false);
  assert.equal(fallback.products[0].scoreLabel, "96 / 100");
  assert.equal(fallback.products[1].entitlementLabel, billing.INVOICE_CARD);
  assert.equal(fallback.products[2].entitlementLabel, billing.INVOICE_CARD);
  assert.equal(fallback.products[1].metricsNote, billing.UNWIRED_METRICS);

  const unreachable = billing.ecosystemView(null, "growth", { live: false }, { score: 70, statusLabel: "Unverified" });
  assert.equal(unreachable.products[1].entitlementLabel, "Billing managed by invoice");
  assert.equal(unreachable.products[2].score, null);
});

test("ecosystem view falls back to entitlements and bundle fields when the ecosystem block is absent", () => {
  const payload = backendPayload("arke_complete_pro", "active");
  payload.bundle = { is_bundle: true, components: [{ product: "arke_help" }, { product: "arke_aeo" }, { product: "arke_guardian" }] };
  const view = billing.ecosystemView(payload, "", { live: true }, { score: 90, statusLabel: "All Systems Operational" });
  assert.equal(view.bundled, true);
  assert.deepEqual(view.products.map((row) => row.entitlementLabel), [
    "Included in your bundle",
    "Included in your bundle",
    "Included in your bundle"
  ]);
});

test("ecosystem copy uses Australian English and avoids dash punctuation", () => {
  const lines = [
    billing.INVOICE_CARD,
    billing.INCLUDED_BUNDLE,
    billing.INCLUDED_INACTIVE,
    billing.UNWIRED_METRICS,
    billing.UNAVAILABLE_METRICS,
    billing.SSO_LINK_LABEL,
    billing.ecosystemView(null, "business", { live: false }, {}).products[1].upgradeNote
  ].join(" ");
  assert.equal(lines.includes("\u2014"), false);
  assert.equal(lines.includes("\u2013"), false);
});

function wiredMetricsPayload(extras) {
  const payload = completeEcosystemPayload();
  payload.ecosystem.products.arke_aeo = Object.assign({
    included: true,
    url: "https://arkeaeo.com",
    metrics_wired: true,
    metrics_status: "ok",
    metrics: {
      score: 88,
      status_label: "Visible in answers",
      checked_at: "2026-12-22T01:00:00.000Z",
      summary_text: "AEO visibility is holding steady."
    }
  }, extras && extras.arke_aeo);
  payload.ecosystem.products.arke_guardian = Object.assign({
    included: true,
    url: "https://arkeguardian.com",
    metrics_wired: true,
    metrics_status: "ok",
    metrics: {
      score: 77,
      status_label: "Reputation stable",
      checked_at: "2026-12-22T02:00:00.000Z",
      summary_text: "Guardian checks completed."
    }
  }, extras && extras.arke_guardian);
  return payload;
}

test("wired ecosystem cards render live summary metrics from the backend payload", () => {
  const view = billing.ecosystemView(wiredMetricsPayload(), "business", { live: true }, {
    score: 96,
    statusLabel: "All Systems Operational",
    bandLabel: "Healthy"
  });
  assert.equal(view.products[1].liveMetrics, true);
  assert.equal(view.products[1].score, 88);
  assert.equal(view.products[1].scoreLabel, "88 / 100");
  assert.equal(view.products[1].statusLabel, "Visible in answers");
  assert.equal(view.products[1].summaryText, "AEO visibility is holding steady.");
  assert.match(view.products[1].checkedLabel, /AEST$/);
  assert.equal(view.products[2].score, 77);
  assert.equal(view.products[2].statusLabel, "Reputation stable");
  assert.equal(view.products[1].metricsNote, "");
});

test("unwired, unconfigured, missing and invoice fallback metrics never invent scores", () => {
  const unwired = billing.ecosystemView(completeEcosystemPayload(), "business", { live: true }, { score: 96 });
  assert.equal(unwired.products[1].liveMetrics, false);
  assert.equal(unwired.products[1].metricsNote, billing.UNWIRED_METRICS);
  assert.equal(unwired.products[1].score, null);

  const unconfigured = billing.ecosystemView(wiredMetricsPayload({
    arke_aeo: { metrics_wired: true, metrics_status: "unconfigured" }
  }), "business", { live: true }, { score: 96 });
  assert.equal(unconfigured.products[1].liveMetrics, false);
  assert.equal(unconfigured.products[1].metricsNote, billing.UNWIRED_METRICS);
  assert.equal(unconfigured.products[1].score, null);

  const missing = billing.ecosystemView(wiredMetricsPayload({
    arke_aeo: { metrics_wired: true, metrics: null }
  }), "business", { live: true }, { score: 96 });
  assert.equal(missing.products[1].metricsNote, billing.UNWIRED_METRICS);
  assert.equal(missing.products[1].score, null);

  const invoice = billing.ecosystemView(null, "business", { live: false }, { score: 96 });
  assert.equal(invoice.products[1].metricsNote, billing.UNWIRED_METRICS);
  assert.equal(invoice.products[2].score, null);
});

test("unavailable upstream metrics stay truthful without mock scores", () => {
  const view = billing.ecosystemView(wiredMetricsPayload({
    arke_aeo: { metrics_wired: true, metrics_status: "unavailable" },
    arke_guardian: { metrics_wired: false, metrics_status: "unavailable" }
  }), "business", { live: true }, { score: 96 });
  assert.equal(view.products[1].liveMetrics, false);
  assert.equal(view.products[1].metricsNote, billing.UNAVAILABLE_METRICS);
  assert.equal(view.products[1].score, null);
  assert.equal(view.products[2].metricsNote, billing.UNAVAILABLE_METRICS);
  assert.equal(JSON.stringify(view.products[1]).includes("88"), false);
});

test("SSO handoff accepts only the product HTTPS origin and otherwise falls back", () => {
  assert.equal(billing.safeSsoUrl("arke_aeo", "https://arkeaeo.com/sso?token=abc"), "https://arkeaeo.com/sso?token=abc");
  assert.equal(billing.safeSsoUrl("arke_guardian", "https://arkeguardian.com/handoff"), "https://arkeguardian.com/handoff");
  assert.equal(billing.safeSsoUrl("arke_aeo", "https://arkeguardian.com/sso"), "");
  assert.equal(billing.safeSsoUrl("arke_aeo", "http://arkeaeo.com/sso"), "");
  assert.equal(billing.safeSsoUrl("arke_aeo", "https://evil.example/sso"), "");
  assert.equal(billing.safeSsoUrl("arke_aeo", "https://arkeaeo.com.evil.example/sso"), "");
  assert.equal(billing.safeSsoUrl("arke_guardian", ["java", "script:alert(1)"].join("")), "");

  const accepted = billing.ecosystemView(wiredMetricsPayload({
    arke_aeo: { sso_ready: true, sso_url: "https://arkeaeo.com/sso?token=live" },
    arke_guardian: { sso_ready: true, sso_url: "https://arkeguardian.com/sso?token=live" }
  }), "business", { live: true }, { score: 96 });
  assert.equal(accepted.products[1].sso, true);
  assert.equal(accepted.products[1].href, "https://arkeaeo.com/sso?token=live");
  assert.equal(accepted.products[1].linkLabel, "Open with SSO");
  assert.equal(accepted.products[2].href, "https://arkeguardian.com/sso?token=live");

  const rejected = billing.ecosystemView(wiredMetricsPayload({
    arke_aeo: { sso_ready: true, sso_url: "https://evil.example/phish" },
    arke_guardian: { sso_ready: true, sso_url: "http://arkeguardian.com/sso" }
  }), "business", { live: true }, { score: 96 });
  assert.equal(rejected.products[1].sso, false);
  assert.equal(rejected.products[1].href, "https://arkeaeo.com");
  assert.equal(rejected.products[1].linkLabel, "Open Arke AEO");
  assert.equal(rejected.products[2].href, "https://arkeguardian.com");
});

test("included but inactive ecosystem status reads Included, inactive", () => {
  const payload = backendPayload("arke_complete", "canceled");
  payload.ecosystem = {
    unified: true,
    products: {
      arke_help: { included: true, enabled: false, status: "inactive" },
      arke_aeo: { included: true, enabled: false, status: "inactive" },
      arke_guardian: { included: true, enabled: false, status: "inactive" }
    }
  };
  const view = billing.ecosystemView(payload, "business", { live: true }, { score: 81, statusLabel: "Degraded" });
  assert.equal(view.products[0].entitlementLabel, "Included, inactive");
  assert.equal(view.products[1].entitlementLabel, "Included, inactive");
  assert.equal(view.products[2].entitlementLabel, "Included, inactive");
  assert.equal(view.products[1].included, true);
  assert.equal(view.products[1].inactive, true);

  const standalone = backendPayload("help_business", "active");
  standalone.ecosystem = {
    products: {
      arke_aeo: { enabled: false, status: "not_included" },
      arke_guardian: { enabled: false, status: "not_included" }
    }
  };
  const standaloneView = billing.ecosystemView(standalone, "business", { live: true }, { score: 96 });
  assert.equal(standaloneView.products[1].entitlementLabel, "Not included");
  assert.equal(standaloneView.products[2].entitlementLabel, "Not included");
});

test("portal loadBilling ignores stale responses after the selected service changes", () => {
  const portalJs = fs.readFileSync(path.join(__dirname, "..", "portal/portal.js"), "utf8");
  assert.match(portalJs, /async function loadBilling\(serviceId, overview\)/);
  assert.match(portalJs, /if \(serviceId !== currentId\) return;/);
  const loadBilling = portalJs.slice(portalJs.indexOf("async function loadBilling"));
  const guards = loadBilling.match(/if \(serviceId !== currentId\) return;/g) || [];
  assert.equal(guards.length >= 3, true);
});

test("shipped billing files contain no unsafe HTML sinks, Stripe hosts or billing mutations", () => {
  shipped.forEach((rel) => {
    const text = fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
    assert.equal(text.includes("innerHTML"), false, rel);
    assert.equal(text.includes("outerHTML"), false, rel);
    assert.equal(text.includes("insertAdjacentHTML"), false, rel);
    assert.equal(text.includes("document.write"), false, rel);
    assert.equal(text.includes("eval("), false, rel);
    assert.equal(/stripe\.com/i.test(text), false, rel);
    assert.equal(/checkout\.stripe/i.test(text), false, rel);
    assert.equal(text.includes("Optimal DX"), false, rel);
    assert.equal(text.includes("client_billing_entitlements"), false, rel);
    assert.equal(text.includes("staff_billing_entitlements"), false, rel);
  });
  const portalJs = fs.readFileSync(path.join(__dirname, "..", "portal/portal.js"), "utf8");
  const adminJs = fs.readFileSync(path.join(__dirname, "..", "admin/dashboard.js"), "utf8");
  assert.match(portalJs, /billing\.entitlementsUrl/);
  assert.match(adminJs, /billing\.entitlementsUrl/);
  assert.match(portalJs, /apikey: SB_KEY/);
  assert.match(adminJs, /apikey: SB_KEY/);
});
