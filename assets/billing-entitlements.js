/* Read-only Arke Help plan catalog and entitlements view model.
   Prices are AUD ex. GST. This module never calls Stripe and never mutates billing. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.billing = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var FALLBACK_BILLING = "Billing managed by invoice / Stripe portal not yet enabled";
  var INVOICE_CARD = "Billing managed by invoice";
  var INCLUDED_BUNDLE = "Included in your bundle";
  var INCLUDED = "Included";
  var INCLUDED_INACTIVE = "Included, inactive";
  var NOT_INCLUDED = "Not included";
  var UNWIRED_METRICS = "Live metrics not yet wired";
  var UNAVAILABLE_METRICS = "Live metrics temporarily unavailable";
  var SSO_LINK_LABEL = "Open with SSO";
  var PRODUCTS = [
    { key: "arke_help", label: "Arke Help" },
    { key: "arke_aeo", label: "Arke AEO" },
    { key: "arke_guardian", label: "Arke Guardian" }
  ];
  var PRODUCT_LINKS = {
    arke_help: "",
    arke_aeo: "https://arkeaeo.com",
    arke_guardian: "https://arkeguardian.com"
  };
  var SWITCHER = [
    { key: "overview", label: "Overview" },
    { key: "arke_help", label: "Arke Help" },
    { key: "arke_aeo", label: "Arke AEO" },
    { key: "arke_guardian", label: "Arke Guardian" }
  ];
  var PLAN_ALIASES = {
    complete: "arke_complete",
    arke_complete_bundle: "arke_complete",
    complete_pro: "arke_complete_pro",
    complete_premium: "arke_complete_premium",
    pro: "growth",
    help_essential: "essential",
    help_business: "business",
    help_growth: "growth",
    help_enterprise: "enterprise",
    help_pro: "growth",
    arke_help_essential: "essential",
    arke_help_business: "business",
    arke_help_growth: "growth",
    arke_help_enterprise: "enterprise"
  };
  var PLANS = {
    essential: {
      key: "essential",
      kind: "standalone",
      label: "Essential",
      helpTier: "essential",
      monthlyAud: 79,
      priceLabel: "$79/month ex. GST",
      engineeringMinutes: 0,
      rolloverCapMinutes: 0,
      rolloverLabel: "No rollover",
      engineeringLabel: "0 minutes included. No rollover.",
      journeyLabel: "Customer journeys are not included on Essential.",
      products: { arke_help: true, arke_aeo: false, arke_guardian: false, aeo_implementation: false },
      hourlyJourneysAvailable: false,
      onCallAvailable: false,
      consolidatedInvoice: false,
      savingsLabel: ""
    },
    business: {
      key: "business",
      kind: "standalone",
      label: "Business",
      helpTier: "business",
      monthlyAud: 199,
      priceLabel: "$199/month ex. GST",
      engineeringMinutes: 30,
      rolloverCapMinutes: 0,
      rolloverLabel: "No rollover",
      engineeringLabel: "30 minutes included. No rollover.",
      journeyLabel: "Daily contact form testing on Business.",
      products: { arke_help: true, arke_aeo: false, arke_guardian: false, aeo_implementation: false },
      hourlyJourneysAvailable: false,
      onCallAvailable: false,
      consolidatedInvoice: false,
      savingsLabel: ""
    },
    growth: {
      key: "growth",
      kind: "standalone",
      label: "Growth",
      helpTier: "growth",
      monthlyAud: 449,
      priceLabel: "$449/month ex. GST",
      engineeringMinutes: 60,
      rolloverCapMinutes: 90,
      rolloverLabel: "One-month rollover, total balance capped at 90 minutes",
      engineeringLabel: "60 minutes included. One-month rollover, total balance capped at 90 minutes.",
      journeyLabel: "Up to 3 customer journeys, tested every 4 hours.",
      products: { arke_help: true, arke_aeo: false, arke_guardian: false, aeo_implementation: false },
      hourlyJourneysAvailable: true,
      onCallAvailable: false,
      consolidatedInvoice: false,
      savingsLabel: ""
    },
    enterprise: {
      key: "enterprise",
      kind: "standalone",
      label: "Enterprise",
      helpTier: "enterprise",
      monthlyAud: 999,
      priceLabel: "From $999/month ex. GST",
      engineeringMinutes: 180,
      rolloverCapMinutes: 360,
      rolloverLabel: "One-month rollover, total balance capped at 360 minutes",
      engineeringLabel: "180 minutes included. One-month rollover, total balance capped at 360 minutes.",
      journeyLabel: "Custom customer journeys at the contracted frequency.",
      products: { arke_help: true, arke_aeo: false, arke_guardian: false, aeo_implementation: false },
      hourlyJourneysAvailable: true,
      onCallAvailable: true,
      consolidatedInvoice: false,
      savingsLabel: "",
      enterpriseNote: "From $999/month is the entry price for low-complexity Enterprise sites. Complex contracts are quoted at $1,499 to $2,499/month ex. GST."
    },
    arke_complete: {
      key: "arke_complete",
      kind: "bundle",
      label: "Arke Complete",
      helpTier: "business",
      monthlyAud: 399,
      priceLabel: "$399/month ex. GST",
      engineeringMinutes: 30,
      rolloverCapMinutes: 0,
      rolloverLabel: "No rollover",
      engineeringLabel: "30 minutes included on Arke Help Business. No rollover.",
      journeyLabel: "Daily contact form testing on Arke Help Business.",
      products: { arke_help: true, arke_aeo: true, arke_guardian: true, aeo_implementation: false },
      hourlyJourneysAvailable: false,
      onCallAvailable: false,
      consolidatedInvoice: true,
      savingsLabel: "Save $58/month ($696/year)"
    },
    arke_complete_pro: {
      key: "arke_complete_pro",
      kind: "bundle",
      label: "Arke Complete Pro",
      helpTier: "growth",
      monthlyAud: 649,
      priceLabel: "$649/month ex. GST",
      engineeringMinutes: 60,
      rolloverCapMinutes: 90,
      rolloverLabel: "One-month rollover, total balance capped at 90 minutes",
      engineeringLabel: "60 minutes included on Arke Help Growth. One-month rollover, total balance capped at 90 minutes.",
      journeyLabel: "Up to 3 customer journeys, tested every 4 hours.",
      products: { arke_help: true, arke_aeo: true, arke_guardian: true, aeo_implementation: false },
      hourlyJourneysAvailable: true,
      onCallAvailable: false,
      consolidatedInvoice: true,
      savingsLabel: "Save $58/month ($696/year)"
    },
    arke_complete_premium: {
      key: "arke_complete_premium",
      kind: "bundle",
      label: "Arke Complete Premium",
      helpTier: "growth",
      monthlyAud: 849,
      priceLabel: "$849/month ex. GST",
      engineeringMinutes: 60,
      rolloverCapMinutes: 90,
      rolloverLabel: "One-month rollover, total balance capped at 90 minutes",
      engineeringLabel: "60 minutes included on Arke Help Growth. One-month rollover, total balance capped at 90 minutes.",
      journeyLabel: "Up to 3 customer journeys, tested every 4 hours.",
      products: { arke_help: true, arke_aeo: true, arke_guardian: true, aeo_implementation: true },
      hourlyJourneysAvailable: true,
      onCallAvailable: false,
      consolidatedInvoice: true,
      savingsLabel: "Save $58/month ($696/year)"
    }
  };

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asRows(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (typeof data === "object") return [data];
    return [];
  }

  function normalizePlanKey(value) {
    var key = String(value == null ? "" : value).trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!key) return "";
    if (PLAN_ALIASES[key]) return PLAN_ALIASES[key];
    return PLANS[key] ? key : "";
  }

  function planCatalog(key) {
    var normalized = normalizePlanKey(key);
    return normalized ? PLANS[normalized] : null;
  }

  function payloadPlanKey(payload) {
    var src = asObject(payload);
    var plan = asObject(src.plan);
    var named = plan.key || plan.code || "";
    if (!named && plan.name) named = plan.name;
    return normalizePlanKey(
      named || src.plan_key || src.bundle_key || (typeof src.plan === "string" ? src.plan : "") || src.subscription_tier || src.tier || src.arke_help_tier
    );
  }

  function missingSubscription(payload) {
    var src = asObject(payload);
    if (Object.prototype.hasOwnProperty.call(src, "account_id") && src.account_id == null) return true;
    if (Object.prototype.hasOwnProperty.call(src, "plan") && src.plan == null) return true;
    return false;
  }

  function hasEntitlementPayload(data) {
    var src = asObject(asRows(data)[0]);
    if (!Object.keys(src).length) return false;
    if (src.ok === false) return false;
    if (missingSubscription(src)) return false;
    return !!(
      payloadPlanKey(src) ||
      src.billing_status ||
      src.stripe_subscription_status ||
      src.subscription_status ||
      (src.subscription && src.subscription.status) ||
      src.stripe_subscription_id ||
      src.entitlements ||
      src.addons ||
      src.add_ons
    );
  }

  function stripeActive(payload) {
    var src = asObject(payload);
    var nested = asObject(src.subscription);
    var status = String(nested.status || src.subscription_status || src.stripe_subscription_status || "").trim().toLowerCase();
    if (status === "active" || status === "trialing") return true;
    if (src.stripe_active === true) return true;
    return false;
  }

  function entitlementsUrl(base, serviceId) {
    var root = String(base || "").replace(/\/+$/, "");
    return root + "/functions/v1/billing-entitlements?service_id=" + encodeURIComponent(serviceId == null ? "" : String(serviceId));
  }

  function entitlementEnabled(value) {
    if (value === true) return true;
    if (value && typeof value === "object") return value.enabled === true;
    return false;
  }

  function productRows(plan, payload) {
    var src = asObject(payload);
    var entitlements = asObject(src.entitlements);
    var list = Array.isArray(src.entitlements) ? src.entitlements : null;
    return PRODUCTS.map(function (item) {
      var active = plan ? plan.products[item.key] === true : false;
      if (list) {
        active = list.some(function (row) {
          if (typeof row === "string") return normalizePlanKey(row) === item.key || String(row).toLowerCase().replace(/[\s-]+/g, "_") === item.key;
          var key = String((row && (row.key || row.product || row.name)) || "").toLowerCase().replace(/[\s-]+/g, "_");
          return key === item.key && row.active !== false && row.included !== false;
        });
      } else if (Object.prototype.hasOwnProperty.call(entitlements, item.key)) {
        active = entitlementEnabled(entitlements[item.key]);
      }
      return {
        key: item.key,
        label: item.label,
        active: active,
        stateLabel: active ? "Included" : "Not included"
      };
    });
  }

  function addonFlag(payload, keys) {
    var src = asObject(payload);
    var addons = src.add_ons != null ? src.add_ons : src.addons;
    var i;
    if (Array.isArray(addons)) {
      return addons.some(function (row) {
        var key = typeof row === "string" ? row : (row && (row.code || row.key || row.name || row.addon));
        var normalized = String(key || "").toLowerCase().replace(/[\s-]+/g, "_");
        var active = typeof row === "string" ? true : row && row.active === true;
        if (typeof row !== "string" && row && row.active == null) active = row.included !== false;
        return active && keys.indexOf(normalized) >= 0;
      });
    }
    addons = asObject(addons);
    for (i = 0; i < keys.length; i += 1) {
      if (addons[keys[i]] === true || src[keys[i]] === true) return true;
    }
    return false;
  }

  function addonRows(plan, payload) {
    var hourlyAvailable = !!(plan && plan.hourlyJourneysAvailable);
    var onCallAvailable = !!(plan && plan.onCallAvailable);
    var hourlyActive = hourlyAvailable && addonFlag(payload, ["hourly_journeys", "hourly_journey", "hourly", "addon_hourly_journeys"]);
    var onCallActive = onCallAvailable && addonFlag(payload, ["p1_oncall", "on_call", "p1_on_call", "oncall", "addon_p1_oncall_service"]);
    var multiSite = onCallAvailable && addonFlag(payload, ["p1_oncall_multisite", "on_call_multisite", "multisite_oncall", "addon_p1_oncall_multisite"]);
    return [
      {
        key: "hourly_journeys",
        label: "Hourly journey testing",
        available: hourlyAvailable,
        active: hourlyActive,
        priceLabel: "+$99/month ex. GST",
        stateLabel: hourlyActive ? "Active" : hourlyAvailable ? "Available as an add-on" : "Not available on this plan"
      },
      {
        key: "p1_oncall",
        label: "24/7 P1 on-call",
        available: onCallAvailable,
        active: onCallActive || multiSite,
        priceLabel: multiSite ? "$1,500/month ex. GST multi-site retainer" : "From $999/month ex. GST per service",
        stateLabel: (onCallActive || multiSite)
          ? (multiSite ? "Active multi-site retainer" : "Active")
          : onCallAvailable
            ? "Enterprise only, custom scoped"
            : "Enterprise only"
      }
    ];
  }

  function productKey(value) {
    return String(value == null ? "" : value).trim().toLowerCase().replace(/[\s-]+/g, "_");
  }

  function ecosystemBlock(payload) {
    return asObject(asObject(asRows(payload)[0]).ecosystem);
  }

  function ecosystemProduct(block, key) {
    var src = asObject(block);
    var products = src.products;
    var i;
    var row;
    var named;
    if (Array.isArray(products)) {
      for (i = 0; i < products.length; i += 1) {
        row = products[i];
        named = typeof row === "string" ? row : (row && (row.key || row.product || row.code || row.name));
        if (productKey(named) === key) return typeof row === "string" ? { key: key, included: true } : asObject(row);
      }
      return {};
    }
    products = asObject(products);
    if (Object.prototype.hasOwnProperty.call(products, key)) {
      row = products[key];
      if (row === true) return { key: key, included: true };
      if (row === false) return { key: key, included: false };
      return asObject(row);
    }
    if (Object.prototype.hasOwnProperty.call(src, key)) {
      row = src[key];
      if (row === true) return { key: key, included: true };
      if (row === false) return { key: key, included: false };
      return asObject(row);
    }
    return {};
  }

  function explicitFlag(row, keys) {
    var src = asObject(row);
    var i;
    for (i = 0; i < keys.length; i += 1) {
      if (src[keys[i]] === true) return true;
      if (src[keys[i]] === false) return false;
    }
    return null;
  }

  function bundleIncludes(payload, key) {
    var bundle = asObject(asObject(payload).bundle);
    var components = Array.isArray(bundle.components) ? bundle.components : [];
    if (bundle.is_bundle !== true && !components.length) return null;
    return components.some(function (row) {
      return productKey(row && (row.product || row.key || row.code)) === key;
    });
  }

  function ecosystemStatus(row) {
    return String(asObject(row).status == null ? "" : asObject(row).status).trim().toLowerCase();
  }

  function liveProductIncluded(key, plan, payload) {
    var src = asObject(payload);
    var ecoRow = ecosystemProduct(ecosystemBlock(src), key);
    var status = ecosystemStatus(ecoRow);
    var ecoFlag;
    var entitlements = asObject(src.entitlements);
    var list = Array.isArray(src.entitlements) ? src.entitlements : null;
    var bundled;
    if (status === "not_included" || status === "not_wired") return false;
    if (status === "inactive" || status === "active") return true;
    ecoFlag = explicitFlag(ecoRow, ["included", "enabled", "entitled", "active"]);
    if (ecoFlag != null) return ecoFlag;
    if (list) {
      return list.some(function (row) {
        if (typeof row === "string") return productKey(row) === key;
        var named = productKey(row && (row.key || row.product || row.name));
        return named === key && row.active !== false && row.included !== false && row.enabled !== false;
      });
    }
    if (Object.prototype.hasOwnProperty.call(entitlements, key)) return entitlementEnabled(entitlements[key]);
    bundled = bundleIncludes(src, key);
    if (bundled != null) return bundled;
    return !!(plan && plan.products[key] === true);
  }

  function safeProductUrl(key, candidate) {
    var allowed = PRODUCT_LINKS[key] || "";
    var url = String(candidate == null ? "" : candidate).trim();
    if (!allowed) return "";
    if (!url) return allowed;
    if (url === allowed || url === allowed + "/") return allowed;
    return allowed;
  }

  function parseHttpsUrl(candidate) {
    var url = String(candidate == null ? "" : candidate).trim();
    var parsed;
    if (!url) return null;
    try {
      parsed = new URL(url);
    } catch (e) {
      return null;
    }
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  }

  function safeSsoUrl(key, candidate) {
    var allowed = PRODUCT_LINKS[key] || "";
    var parsed = parseHttpsUrl(candidate);
    if (!allowed || !parsed) return "";
    if (parsed.origin !== allowed) return "";
    return parsed.href;
  }

  function productHandoff(key, ecoRow) {
    var row = asObject(ecoRow);
    var ssoHref = "";
    if (row.sso_ready === true) ssoHref = safeSsoUrl(key, row.sso_url);
    if (ssoHref) return { href: ssoHref, sso: true, linkLabel: SSO_LINK_LABEL };
    return {
      href: safeProductUrl(key, row.url || row.href || row.deep_link),
      sso: false,
      linkLabel: ""
    };
  }

  function clampMetricScore(value) {
    var n = value == null || value === "" ? null : Number(value);
    if (n == null || !isFinite(n)) return null;
    n = Math.floor(n + 0.5);
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n;
  }

  function formatCheckedAt(value) {
    var d;
    if (value == null || value === "") return "";
    d = new Date(value);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("en-AU", {
        timeZone: "Australia/Brisbane",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      }).format(d) + " AEST";
    } catch (e) {
      return "";
    }
  }

  function hasMetricsObject(row) {
    var metrics = asObject(row).metrics;
    return !!(metrics && typeof metrics === "object" && !Array.isArray(metrics));
  }

  function metricsStatusOf(row) {
    return String(asObject(row).metrics_status == null ? "" : asObject(row).metrics_status).trim().toLowerCase();
  }

  function unwiredMetricsView(note, statusNote) {
    return {
      liveMetrics: false,
      metricsNote: note,
      score: null,
      scoreLabel: "",
      statusLabel: "",
      bandLabel: "",
      checkedAt: "",
      checkedLabel: "",
      summaryText: "",
      statusNote: statusNote || ""
    };
  }

  function externalMetricsView(ecoRow, live) {
    var row = asObject(ecoRow);
    var status = metricsStatusOf(row);
    var statusNote = row.status_note ? String(row.status_note) : "";
    var metrics;
    var score;
    var checkedAt;
    if (!live) return unwiredMetricsView(UNWIRED_METRICS, statusNote);
    if (status === "unavailable") return unwiredMetricsView(UNAVAILABLE_METRICS, statusNote);
    if (row.metrics_wired !== true || status === "unconfigured" || !hasMetricsObject(row)) {
      return unwiredMetricsView(UNWIRED_METRICS, statusNote);
    }
    metrics = asObject(row.metrics);
    score = clampMetricScore(metrics.score);
    checkedAt = metrics.checked_at ? String(metrics.checked_at) : "";
    return {
      liveMetrics: true,
      metricsNote: "",
      score: score,
      scoreLabel: score == null ? "" : (String(score) + " / 100"),
      statusLabel: metrics.status_label ? String(metrics.status_label) : "",
      bandLabel: "",
      checkedAt: checkedAt,
      checkedLabel: formatCheckedAt(checkedAt),
      summaryText: metrics.summary_text ? String(metrics.summary_text) : "",
      statusNote: statusNote
    };
  }

  function helpHealthView(helpHealth) {
    var src = asObject(helpHealth);
    var score = src.score;
    var n = score == null || score === "" ? null : Number(score);
    if (n != null && !isFinite(n)) n = null;
    if (n != null) {
      n = Math.floor(n + 0.5);
      if (n < 0) n = 0;
      if (n > 100) n = 100;
    }
    return {
      score: n,
      scoreLabel: n == null ? "Score pending" : (String(n) + " / 100"),
      statusLabel: src.statusLabel ? String(src.statusLabel) : (src.paused ? "Monitoring paused" : "Unverified"),
      bandLabel: src.bandLabel ? String(src.bandLabel) : "",
      paused: src.paused === true
    };
  }

  function cardEntitlementLabel(key, included, bundled, live, inactive) {
    if (!live) return key === "arke_help" && included ? INCLUDED : INVOICE_CARD;
    if (included && inactive) return INCLUDED_INACTIVE;
    if (included && bundled) return INCLUDED_BUNDLE;
    if (included) return INCLUDED;
    return NOT_INCLUDED;
  }

  function ecosystemView(payload, fallbackTier, options, helpHealth) {
    var opts = asObject(options);
    var view = entitlementsView(payload, fallbackTier, opts);
    var live = view.live === true;
    var src = live ? asObject(asRows(payload)[0]) : {};
    var eco = live ? ecosystemBlock(src) : {};
    var bundle = asObject(src.bundle);
    var plan = planCatalog(view.planKey || fallbackTier);
    var bundled = view.bundleActive || bundle.is_bundle === true || eco.unified === true || eco.bundle === true || eco.is_bundle === true;
    var health = helpHealthView(helpHealth);
    var products = PRODUCTS.map(function (item) {
      var ecoRow = live ? ecosystemProduct(eco, item.key) : {};
      var included = live ? liveProductIncluded(item.key, plan, src) : (item.key === "arke_help" && !!(plan && plan.products.arke_help));
      var inactive = live && included === true && ecosystemStatus(ecoRow) === "inactive";
      var help = item.key === "arke_help";
      var metrics = help ? {
        liveMetrics: true,
        metricsNote: "",
        score: health.score,
        scoreLabel: health.scoreLabel,
        statusLabel: health.statusLabel,
        bandLabel: health.bandLabel,
        checkedAt: "",
        checkedLabel: "",
        summaryText: "",
        statusNote: ""
      } : externalMetricsView(ecoRow, live);
      var handoff = help ? { href: "", sso: false, linkLabel: "" } : productHandoff(item.key, ecoRow);
      var href = handoff.href;
      var external = !!href;
      return {
        key: item.key,
        label: item.label,
        included: included === true,
        inactive: inactive,
        entitlementLabel: cardEntitlementLabel(item.key, included === true, bundled, live, inactive),
        upgradeNote: !live || included ? "" : "Available on Arke Complete bundles.",
        href: href,
        external: external,
        sso: handoff.sso === true,
        linkLabel: handoff.sso ? SSO_LINK_LABEL : (href ? ("Open " + item.label) : ""),
        liveMetrics: metrics.liveMetrics,
        metricsNote: metrics.metricsNote,
        score: metrics.score,
        scoreLabel: metrics.scoreLabel,
        statusLabel: metrics.statusLabel,
        bandLabel: metrics.bandLabel,
        checkedAt: metrics.checkedAt,
        checkedLabel: metrics.checkedLabel,
        summaryText: metrics.summaryText,
        statusNote: metrics.statusNote,
        paused: help ? health.paused : false
      };
    });
    return {
      live: live,
      bundled: bundled,
      showSwitcher: true,
      planLabel: view.planLabel,
      billingStatus: view.billingStatus,
      fallback: view.fallback,
      products: products,
      switcher: SWITCHER.slice(),
      unwiredNote: UNWIRED_METRICS,
      unavailableNote: UNAVAILABLE_METRICS,
      invoiceCard: INVOICE_CARD,
      includedBundle: INCLUDED_BUNDLE,
      includedInactive: INCLUDED_INACTIVE
    };
  }

  function entitlementsView(payload, fallbackTier, options) {
    var opts = asObject(options);
    var live = opts.live === true && hasEntitlementPayload(payload);
    var src = live ? asObject(asRows(payload)[0]) : {};
    var planKey = payloadPlanKey(src) || normalizePlanKey(fallbackTier);
    var plan = planCatalog(planKey);
    var activeStripe = live && stripeActive(src);
    var products = productRows(plan, live ? src : null);
    var addons = addonRows(plan, live ? src : null);
    var minutes = plan ? plan.engineeringMinutes : null;
    var cap = plan ? plan.rolloverCapMinutes : null;
    var helpEntitlement = asObject(asObject(src.entitlements).arke_help);
    var aeoEntitlement = asObject(asObject(src.entitlements).arke_aeo);
    if (live && helpEntitlement.engineering_minutes_included != null && isFinite(Number(helpEntitlement.engineering_minutes_included))) {
      minutes = Number(helpEntitlement.engineering_minutes_included);
    } else if (live && src.engineering_minutes != null && isFinite(Number(src.engineering_minutes))) {
      minutes = Number(src.engineering_minutes);
    }
    if (live && helpEntitlement.engineering_balance_cap_minutes != null && isFinite(Number(helpEntitlement.engineering_balance_cap_minutes))) {
      cap = Number(helpEntitlement.engineering_balance_cap_minutes);
    } else if (live && src.rollover_cap_minutes != null && isFinite(Number(src.rollover_cap_minutes))) {
      cap = Number(src.rollover_cap_minutes);
    }
    return {
      live: live,
      stripeActive: activeStripe,
      billingStatus: activeStripe ? "Active Stripe subscription" : FALLBACK_BILLING,
      fallback: !activeStripe,
      planKey: plan ? plan.key : "",
      planLabel: plan ? plan.label : "Plan details unavailable",
      planKind: plan ? plan.kind : "",
      bundleActive: !!(plan && plan.kind === "bundle"),
      bundleLabel: plan && plan.kind === "bundle" ? plan.label : "No Arke Complete bundle",
      helpTier: plan ? plan.helpTier : "",
      priceLabel: plan ? plan.priceLabel : "",
      monthlyAud: plan ? plan.monthlyAud : null,
      engineeringMinutes: minutes,
      rolloverCapMinutes: cap,
      rolloverLabel: plan ? plan.rolloverLabel : "",
      engineeringLabel: plan ? plan.engineeringLabel : "Engineering allowance unavailable.",
      journeyLabel: plan ? plan.journeyLabel : "",
      products: products,
      addons: addons,
      aeoImplementation: live
        ? (aeoEntitlement.implementation_included === true || (aeoEntitlement.implementation_included == null && !!(plan && plan.products.aeo_implementation)))
        : !!(plan && plan.products.aeo_implementation),
      consolidatedInvoice: !!(plan && plan.consolidatedInvoice),
      invoiceLabel: plan && plan.consolidatedInvoice ? "One consolidated invoice" : "Standalone invoice",
      savingsLabel: plan ? plan.savingsLabel : "",
      enterpriseNote: plan && plan.enterpriseNote ? plan.enterpriseNote : "",
      readOnlyNote: "This view is read only. Plan changes are handled by invoice until the Stripe portal is enabled."
    };
  }

  function summaryLines(view) {
    var src = asObject(view);
    var lines = [];
    lines.push("Plan: " + (src.planLabel || "Plan details unavailable"));
    if (src.priceLabel) lines.push("Price: " + src.priceLabel);
    lines.push("Bundle: " + (src.bundleLabel || "No Arke Complete bundle"));
    if (src.engineeringLabel) lines.push(src.engineeringLabel);
    (src.products || []).forEach(function (row) {
      lines.push(row.label + ": " + row.stateLabel);
    });
    (src.addons || []).forEach(function (row) {
      lines.push(row.label + ": " + row.stateLabel);
    });
    lines.push("Billing: " + (src.billingStatus || FALLBACK_BILLING));
    return lines;
  }

  return {
    FALLBACK_BILLING: FALLBACK_BILLING,
    INVOICE_CARD: INVOICE_CARD,
    INCLUDED_BUNDLE: INCLUDED_BUNDLE,
    INCLUDED_INACTIVE: INCLUDED_INACTIVE,
    UNWIRED_METRICS: UNWIRED_METRICS,
    UNAVAILABLE_METRICS: UNAVAILABLE_METRICS,
    SSO_LINK_LABEL: SSO_LINK_LABEL,
    PRODUCTS: PRODUCTS,
    PRODUCT_LINKS: PRODUCT_LINKS,
    PLANS: PLANS,
    normalizePlanKey: normalizePlanKey,
    planCatalog: planCatalog,
    hasEntitlementPayload: hasEntitlementPayload,
    missingSubscription: missingSubscription,
    entitlementsUrl: entitlementsUrl,
    stripeActive: stripeActive,
    safeProductUrl: safeProductUrl,
    safeSsoUrl: safeSsoUrl,
    entitlementsView: entitlementsView,
    ecosystemView: ecosystemView,
    summaryLines: summaryLines
  };
});
