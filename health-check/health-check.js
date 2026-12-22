/* Free Arke Website Health Check page.
   Helpers stay free of DOM writes so Node tests can require this file.
   The browser UI builds every node with el() and textContent. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeHealthCheck = api;
  if (typeof document !== "undefined" && document.getElementById("hc-form")) {
    api.bindPage(document);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var API_URL = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check";
  var TIMEOUT_MS = 25000;
  var CONSULT_HREF = "/#contact";
  var PLANS = {
    essential: { key: "essential", name: "Essential", price: "$79", cadence: "per month", tax: "AUD ex. GST" },
    business: { key: "business", name: "Business", price: "$199", cadence: "per month", tax: "AUD ex. GST" },
    growth: { key: "growth", name: "Growth", price: "$449", cadence: "per month", tax: "AUD ex. GST" },
    enterprise: { key: "enterprise", name: "Enterprise", price: "from $999", cadence: "per month", tax: "AUD ex. GST" }
  };
  var ERRORS = {
    invalid_url: "Enter a public website address that starts with http:// or https://.",
    blocked_host: "That address cannot be checked. Use a public website, not a private, local or blocked host.",
    rate_limited: "Too many checks from this network. Please wait a few minutes and try again.",
    timeout: "The check took too long. Please try again in a moment.",
    network: "We could not complete the health check. The service may be unavailable, or the connection dropped. Please try again shortly.",
    unavailable: "The health check service is not available right now. Please try again shortly.",
    server: "Something went wrong while checking that website. Please try again shortly."
  };

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asString(value) {
    return value == null ? "" : String(value).trim();
  }

  function asNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function asBool(value) {
    if (value === true || value === false) return value;
    if (value == null || value === "") return null;
    var raw = String(value).trim().toLowerCase();
    if (raw === "true" || raw === "yes" || raw === "ok" || raw === "pass" || raw === "valid" || raw === "present") return true;
    if (raw === "false" || raw === "no" || raw === "fail" || raw === "invalid" || raw === "missing" || raw === "expired") return false;
    return null;
  }

  function firstValue(src, keys) {
    var obj = asObject(src);
    for (var i = 0; i < keys.length; i++) {
      if (obj[keys[i]] != null && obj[keys[i]] !== "") return obj[keys[i]];
    }
    return null;
  }

  function nested(src, keys) {
    var cur = src;
    for (var i = 0; i < keys.length; i++) {
      cur = asObject(cur)[keys[i]];
      if (cur == null) return {};
    }
    return asObject(cur);
  }

  function normalizeUrl(value) {
    var raw = asString(value);
    if (!raw) return "";
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) raw = "https://" + raw;
    return raw;
  }

  function validateUrl(value) {
    var raw = asString(value);
    if (!raw) return { ok: false, error: ERRORS.invalid_url, url: "" };
    if (raw.length > 2048) return { ok: false, error: ERRORS.invalid_url, url: "" };
    var candidate = normalizeUrl(raw);
    var parsed;
    try {
      parsed = new URL(candidate);
    } catch (err) {
      return { ok: false, error: ERRORS.invalid_url, url: "" };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, error: ERRORS.invalid_url, url: "" };
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return { ok: false, error: ERRORS.invalid_url, url: "" };
    }
    return { ok: true, error: "", url: parsed.toString() };
  }

  function errorCodeFromPayload(status, payload) {
    var src = asObject(payload);
    var code = asString(src.error || src.code || src.reason).toLowerCase();
    var blob = (code + " " + asString(src.message)).toLowerCase();
    if (status === 429 || code === "rate_limited" || code === "too_many_requests") return "rate_limited";
    if (code === "blocked_host" || code === "private_host" || code === "blocked" || code === "ssrf" || code === "forbidden_host") {
      return "blocked_host";
    }
    if (status === 400 && /block|private|local|ssrf|rfc1918|loopback/.test(blob)) return "blocked_host";
    if (status === 400 || code === "invalid_url" || code === "validation" || code === "bad_request") return "invalid_url";
    if (status === 404 || status === 503) return "unavailable";
    if (status >= 500) return "server";
    return code || "server";
  }

  function messageForError(kind) {
    return ERRORS[kind] || ERRORS.server;
  }

  function classifyFailure(status, payload, thrown) {
    if (thrown) {
      var name = thrown && thrown.name ? String(thrown.name) : "";
      var msg = thrown && thrown.message ? String(thrown.message) : String(thrown || "");
      if (name === "AbortError" || /abort|timeout/i.test(msg)) return { kind: "timeout", message: ERRORS.timeout };
      return { kind: "network", message: ERRORS.network };
    }
    var kind = errorCodeFromPayload(status, payload);
    if (kind !== "invalid_url" && kind !== "blocked_host" && kind !== "rate_limited" && kind !== "unavailable" && kind !== "timeout" && kind !== "network" && kind !== "server") {
      if (status === 400) kind = "invalid_url";
      else if (status === 429) kind = "rate_limited";
      else kind = "server";
    }
    return { kind: kind, message: messageForError(kind) };
  }

  function planKey(value) {
    var raw = asString(value).toLowerCase().replace(/[^a-z]/g, "");
    if (raw.indexOf("enterprise") >= 0) return "enterprise";
    if (raw.indexOf("growth") >= 0) return "growth";
    if (raw.indexOf("business") >= 0) return "business";
    if (raw.indexOf("essential") >= 0) return "essential";
    return "";
  }

  function planInfo(key) {
    return PLANS[key] || null;
  }

  function formatMs(value) {
    var n = asNumber(value);
    if (n == null) return "Not measured";
    return String(Math.round(n)) + " ms";
  }

  function formatHttpStatus(value) {
    var n = asNumber(value);
    if (n == null) return "No status returned";
    return "HTTP " + String(Math.round(n));
  }

  function sslLabel(ssl) {
    var src = asObject(ssl);
    if (src.ok === false && src.daysRemaining != null && src.daysRemaining < 0) return "Expired";
    if (src.status) {
      var status = asString(src.status);
      if (status) return status.charAt(0).toUpperCase() + status.slice(1);
    }
    if (src.ok === true) return "Valid";
    if (src.ok === false) return "Needs attention";
    return "Unknown";
  }

  function daysLabel(days) {
    var n = asNumber(days);
    if (n == null) return "";
    if (n < 0) return "Expired";
    if (n === 0) return "Expires today";
    if (n === 1) return "1 day left";
    return String(Math.floor(n)) + " days left";
  }

  function authLabel(value) {
    if (value === true) return "Present";
    if (value === false) return "Missing";
    return "Unknown";
  }

  function checkState(ok) {
    if (ok === true) return "ok";
    if (ok === false) return "bad";
    return "warn";
  }

  function readAvailability(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "availability"]), nested(src, ["availability"]), nested(src, ["uptime"]));
    var httpStatus = asNumber(firstValue(block, ["http_status", "status_code", "status", "code"]));
    if (httpStatus == null) httpStatus = asNumber(firstValue(src, ["http_status", "status_code"]));
    var available = asBool(firstValue(block, ["available", "ok", "up", "online"]));
    if (available == null && httpStatus != null) available = httpStatus >= 200 && httpStatus < 400;
    return {
      ok: available,
      httpStatus: httpStatus,
      label: available === true ? "Available" : available === false ? "Unavailable" : "Unknown",
      detail: formatHttpStatus(httpStatus)
    };
  }

  function readSpeed(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "speed"]), nested(src, ["speed"]), nested(src, ["performance"]), nested(src, ["load"]));
    var ms = asNumber(firstValue(block, ["load_ms", "duration_ms", "response_ms", "ttfb_ms", "ms", "elapsed_ms"]));
    if (ms == null) ms = asNumber(firstValue(src, ["load_ms", "response_ms", "duration_ms"]));
    var ok = asBool(firstValue(block, ["ok", "pass"]));
    if (ok == null && ms != null) ok = ms <= 3000;
    return {
      ok: ok,
      loadMs: ms,
      label: formatMs(ms),
      detail: ms == null ? "Load speed was not returned." : (ms <= 1500 ? "The homepage responded quickly." : ms <= 3000 ? "Load speed is acceptable for a public snapshot." : "The homepage was slower than 3 seconds.")
    };
  }

  function readSsl(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "ssl"]), nested(src, ["ssl"]), nested(src, ["tls"]));
    var days = asNumber(firstValue(block, ["days_remaining", "days_left", "days", "ssl_days_left"]));
    var expires = asString(firstValue(block, ["expires_at", "expiry", "valid_to", "not_after"]));
    var status = asString(firstValue(block, ["status", "state"]));
    var ok = asBool(firstValue(block, ["ok", "valid"]));
    if (ok == null && days != null) ok = days > 14;
    if (ok == null && /expir/i.test(status)) ok = false;
    if (ok == null && /valid|ok/i.test(status)) ok = true;
    var detailParts = [];
    if (days != null) detailParts.push(daysLabel(days));
    if (expires) detailParts.push("Expires " + expires);
    return {
      ok: ok,
      status: status,
      daysRemaining: days,
      expiresAt: expires,
      label: sslLabel({ ok: ok, status: status, daysRemaining: days }),
      detail: detailParts.join(". ") || "SSL expiry details were not returned."
    };
  }

  function readDns(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "dns"]), nested(src, ["dns"]), nested(src, ["email_auth"]), nested(src, ["email"]));
    var spf = asBool(firstValue(block, ["spf", "spf_ok", "spf_present"]));
    var dmarc = asBool(firstValue(block, ["dmarc", "dmarc_ok", "dmarc_present"]));
    if (spf == null) spf = asBool(firstValue(src, ["spf", "spf_ok"]));
    if (dmarc == null) dmarc = asBool(firstValue(src, ["dmarc", "dmarc_ok"]));
    var ok = asBool(firstValue(block, ["ok"]));
    if (ok == null && (spf != null || dmarc != null)) ok = spf !== false && dmarc !== false && (spf === true || dmarc === true);
    return {
      ok: ok,
      spf: spf,
      dmarc: dmarc,
      label: ok === true ? "Email authentication looks in place" : ok === false ? "Email authentication needs attention" : "DNS details incomplete",
      detail: "SPF: " + authLabel(spf) + ". DMARC: " + authLabel(dmarc) + "."
    };
  }

  function readBrokenLinks(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "broken_links"]), nested(src, ["broken_links"]), nested(src, ["links"]));
    var broken = asNumber(firstValue(block, ["broken", "broken_count", "count", "failures"]));
    var checked = asNumber(firstValue(block, ["checked", "sampled", "total", "scanned"]));
    if (broken == null) broken = asNumber(firstValue(src, ["broken_links", "broken_count"]));
    var ok = asBool(firstValue(block, ["ok"]));
    if (ok == null && broken != null) ok = broken === 0;
    var detail = "Homepage link sample was not returned.";
    if (checked != null && broken != null) detail = String(Math.round(broken)) + " broken of " + String(Math.round(checked)) + " homepage links checked.";
    else if (broken != null) detail = String(Math.round(broken)) + " broken homepage links found.";
    return {
      ok: ok,
      broken: broken,
      checked: checked,
      label: broken == null ? "Not measured" : (broken === 0 ? "No broken links found" : String(Math.round(broken)) + " broken"),
      detail: detail
    };
  }

  function readMobile(payload) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["checks", "mobile"]), nested(src, ["mobile"]), nested(src, ["usability"]));
    var usable = asBool(firstValue(block, ["usable", "ok", "viewport", "viewport_ok", "mobile_ok"]));
    if (usable == null) usable = asBool(firstValue(src, ["mobile_ok", "mobile_usable"]));
    var detail = asString(firstValue(block, ["detail", "summary", "reason", "note"]));
    if (!detail) {
      detail = usable === true ? "The homepage includes a mobile viewport and basic usability signals." : usable === false ? "Mobile usability needs attention on this homepage." : "Mobile usability was not returned.";
    }
    return {
      ok: usable,
      label: usable === true ? "Usable on mobile" : usable === false ? "Needs attention" : "Unknown",
      detail: detail
    };
  }

  function issueCount(view) {
    var n = 0;
    ["availability", "speed", "ssl", "dns", "brokenLinks", "mobile"].forEach(function (key) {
      if (view[key] && view[key].ok === false) n += 1;
    });
    return n;
  }

  function fallbackPlan(view) {
    if (view.availability && view.availability.ok === false) return "business";
    if (issueCount(view) >= 3) return "growth";
    if (issueCount(view) >= 1) return "business";
    return "essential";
  }

  function readRecommendation(payload, view) {
    var src = asObject(payload);
    var block = Object.assign({}, nested(src, ["recommendation"]), nested(src, ["plan"]), nested(src, ["recommended_plan"]));
    var key = planKey(firstValue(block, ["plan", "tier", "package", "key", "name", "id"]) || firstValue(src, ["recommended_plan", "plan", "tier"]));
    if (!key) key = fallbackPlan(view);
    var info = planInfo(key);
    var reason = asString(firstValue(block, ["reason", "summary", "why", "detail"]));
    if (!reason) {
      reason = issueCount(view) === 0
        ? "This public snapshot looks healthy. Essential is a practical starting plan for ongoing monitoring."
        : "This public snapshot found items worth watching. " + info.name + " is a practical next step for ongoing care.";
    }
    return {
      key: info.key,
      name: info.name,
      price: info.price,
      cadence: info.cadence,
      tax: info.tax,
      priceLabel: info.name + " " + info.price + " " + info.cadence + " (" + info.tax + ")",
      reason: reason
    };
  }

  function summaryStatus(view, payload) {
    var src = asObject(payload);
    var block = nested(src, ["summary"]);
    var raw = asString(firstValue(block, ["status", "state"]) || firstValue(src, ["status", "overall"]));
    if (/healthy|ok|pass|good/i.test(raw) && issueCount(view) === 0) return "healthy";
    if (/issue|attention|fail|degraded|warn/i.test(raw)) return issueCount(view) >= 3 ? "action" : "attention";
    if (view.availability && view.availability.ok === false) return "action";
    if (issueCount(view) >= 3) return "action";
    if (issueCount(view) >= 1) return "attention";
    return "healthy";
  }

  function summaryHeadline(status, payload) {
    var custom = asString(firstValue(nested(payload, ["summary"]), ["headline", "title", "label"]));
    if (custom) return custom;
    if (status === "healthy") return "This public snapshot looks healthy.";
    if (status === "action") return "This public snapshot found issues that need attention.";
    return "This public snapshot found a few items to review.";
  }

  function normalizeResult(payload) {
    var src = asObject(payload);
    var view = {
      url: asString(firstValue(src, ["url", "checked_url", "final_url", "target"])),
      checkedAt: asString(firstValue(src, ["checked_at", "checkedAt", "generated_at"])),
      availability: readAvailability(src),
      speed: readSpeed(src),
      ssl: readSsl(src),
      dns: readDns(src),
      brokenLinks: readBrokenLinks(src),
      mobile: readMobile(src)
    };
    view.issueCount = issueCount(view);
    view.status = summaryStatus(view, src);
    view.headline = summaryHeadline(view.status, src);
    view.recommendation = readRecommendation(src, view);
    return view;
  }

  function checkCards(view) {
    return [
      { id: "availability", title: "Availability and HTTP status", value: view.availability.label, detail: view.availability.detail, state: checkState(view.availability.ok) },
      { id: "speed", title: "Load speed", value: view.speed.label, detail: view.speed.detail, state: checkState(view.speed.ok) },
      { id: "ssl", title: "SSL expiry", value: view.ssl.label, detail: view.ssl.detail, state: checkState(view.ssl.ok) },
      { id: "dns", title: "DNS and email authentication", value: view.dns.label, detail: view.dns.detail, state: checkState(view.dns.ok) },
      { id: "broken-links", title: "Homepage broken links", value: view.brokenLinks.label, detail: view.brokenLinks.detail, state: checkState(view.brokenLinks.ok) },
      { id: "mobile", title: "Mobile usability", value: view.mobile.label, detail: view.mobile.detail, state: checkState(view.mobile.ok) }
    ];
  }

  function el(doc, tag, text, cls) {
    var node = doc.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setHidden(node, hidden) {
    if (node) node.hidden = !!hidden;
  }

  function bindPage(doc) {
    var form = doc.getElementById("hc-form");
    var input = doc.getElementById("hc-url");
    var fieldError = doc.getElementById("hc-url-error");
    var submit = doc.getElementById("hc-submit");
    var errorBox = doc.getElementById("hc-error");
    var loading = doc.getElementById("hc-loading");
    var results = doc.getElementById("hc-results");
    var live = doc.getElementById("hc-live");
    if (!form || !input || !submit) return;

    function showFieldError(message) {
      fieldError.textContent = message || "";
      fieldError.hidden = !message;
      input.classList.toggle("invalid", !!message);
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }

    function showError(message) {
      errorBox.textContent = message || "";
      errorBox.hidden = !message;
    }

    function setBusy(busy) {
      submit.disabled = !!busy;
      submit.textContent = busy ? "Checking..." : "Check website";
      form.setAttribute("aria-busy", busy ? "true" : "false");
      setHidden(loading, !busy);
    }

    function renderResults(view) {
      clearNode(results);
      var summary = el(doc, "section", null, "hc-summary");
      summary.setAttribute("aria-labelledby", "hc-summary-title");
      var kicker = el(doc, "p", view.status === "healthy" ? "Healthy snapshot" : view.status === "action" ? "Action required" : "Attention required", "hc-kicker " + (view.status === "healthy" ? "ok" : view.status === "action" ? "bad" : "warn"));
      var title = el(doc, "h2", view.headline);
      title.id = "hc-summary-title";
      title.tabIndex = -1;
      summary.appendChild(kicker);
      summary.appendChild(title);
      if (view.url) summary.appendChild(el(doc, "p", view.url, "hc-url"));
      summary.appendChild(el(doc, "p", view.issueCount === 0 ? "No issues were flagged in this lightweight public check." : String(view.issueCount) + (view.issueCount === 1 ? " check needs attention." : " checks need attention."), "hc-note"));
      results.appendChild(summary);

      var grid = el(doc, "div", null, "hc-grid");
      checkCards(view).forEach(function (card) {
        var article = el(doc, "article", null, "hc-check");
        article.setAttribute("data-check", card.id);
        article.appendChild(el(doc, "h3", card.title));
        article.appendChild(el(doc, "p", card.value, "hc-value"));
        article.appendChild(el(doc, "p", card.detail));
        var badge = el(doc, "p", card.state === "ok" ? "Pass" : card.state === "bad" ? "Issue found" : "Review", "hc-kicker " + card.state);
        article.appendChild(badge);
        grid.appendChild(article);
      });
      results.appendChild(grid);

      var plan = el(doc, "section", null, "hc-plan");
      plan.setAttribute("aria-labelledby", "hc-plan-title");
      var planTitle = el(doc, "h2", "Recommended Arke Help Plan");
      planTitle.id = "hc-plan-title";
      plan.appendChild(planTitle);
      plan.appendChild(el(doc, "p", view.recommendation.name, "hc-value"));
      plan.appendChild(el(doc, "p", view.recommendation.price + " " + view.recommendation.cadence + " (" + view.recommendation.tax + ")", "hc-price"));
      plan.appendChild(el(doc, "p", view.recommendation.reason));
      results.appendChild(plan);

      var cta = el(doc, "section", null, "hc-cta");
      cta.setAttribute("aria-labelledby", "hc-cta-title");
      var ctaTitle = el(doc, "h2", "Book a 15-minute consultation");
      ctaTitle.id = "hc-cta-title";
      cta.appendChild(ctaTitle);
      cta.appendChild(el(doc, "p", "Talk through this snapshot with an Arke engineer in Brisbane. We reply within one business day, Monday to Friday, 08:30 to 17:30 AEST."));
      var link = el(doc, "a", "Book a 15-minute consultation", "btn");
      link.href = CONSULT_HREF;
      cta.appendChild(link);
      results.appendChild(cta);

      results.hidden = false;
      if (live) live.textContent = view.headline;
      title.focus();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      showError("");
      setHidden(results, true);
      var checked = validateUrl(input.value);
      if (!checked.ok) {
        showFieldError(checked.error);
        input.focus();
        return;
      }
      showFieldError("");
      input.value = checked.url;
      setBusy(true);
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, TIMEOUT_MS);
      fetch(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: checked.url }),
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (payload) {
          return { status: response.status, payload: payload };
        });
      }).then(function (result) {
        if (result.status === 200) {
          renderResults(normalizeResult(result.payload));
          return;
        }
        var failure = classifyFailure(result.status, result.payload, null);
        showError(failure.message);
        if (failure.kind === "invalid_url" || failure.kind === "blocked_host") {
          showFieldError(failure.message);
          input.focus();
        }
      }).catch(function (err) {
        showError(classifyFailure(0, null, err).message);
      }).then(function () {
        clearTimeout(timer);
        setBusy(false);
      });
    });
  }

  return {
    API_URL: API_URL,
    TIMEOUT_MS: TIMEOUT_MS,
    CONSULT_HREF: CONSULT_HREF,
    PLANS: PLANS,
    ERRORS: ERRORS,
    normalizeUrl: normalizeUrl,
    validateUrl: validateUrl,
    classifyFailure: classifyFailure,
    messageForError: messageForError,
    planKey: planKey,
    planInfo: planInfo,
    normalizeResult: normalizeResult,
    checkCards: checkCards,
    bindPage: bindPage,
    el: el
  };
});
