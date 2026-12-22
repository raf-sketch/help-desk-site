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

test("shipped billing files contain no unsafe HTML sinks, Stripe hosts or billing mutations", () => {
  shipped.forEach((rel) => {
    const text = fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
    assert.equal(text.includes("innerHTML"), false, rel);
    assert.equal(text.includes("outerHTML"), false, rel);
    assert.equal(text.includes("insertAdjacentHTML"), false, rel);
    assert.equal(text.includes("document.write"), false, rel);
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
