/* Free Arke Website Health Check page.
   Helpers stay free of DOM writes so Node tests can require this file.
   The browser UI builds every node with el() and textContent.
   Success payloads follow Backend PR #22: overall + categories.*. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeHealthCheck = api;
  if (typeof document !== "undefined" && document.getElementById("hc-form")) {
    api.bindPage(document);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var API_URL = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check";
  var TURNSTILE_SITEKEY = "0x4AAAAAAFZpcIJ9aiQbkdvD";
  var TURNSTILE_SLOT = "ts-health-check";
  var TIMEOUT_MS = 25000;
  var CONSULT_HREF = "/#contact";
  var CATEGORY_ORDER = ["availability", "speed", "ssl", "dns_email", "broken_links", "mobile"];
  var CATEGORY_TITLES = {
    availability: "Availability and HTTP status",
    speed: "Load speed",
    ssl: "SSL expiry",
    dns_email: "DNS and email authentication",
    broken_links: "Homepage broken links",
    mobile: "Mobile usability"
  };
  var PLANS = {
    essential: { key: "essential", name: "Essential", price: "A$87", cadence: "a month", tax: "" },
    business: { key: "business", name: "Business", price: "A$219", cadence: "a month", tax: "" },
    growth: { key: "growth", name: "Growth", price: "A$494", cadence: "a month", tax: "" },
    enterprise: { key: "enterprise", name: "Enterprise", price: "from A$1,099", cadence: "a month", tax: "" }
  };
  var PRICE_NOTE = "Prices in Australian dollars, all-inclusive.";
  var ERRORS = {
    invalid_url: "Enter a public HTTPS website address. You can type a bare domain and we will check it as https://.",
    blocked_host: "That address cannot be checked. Use a public website, not a private, local or blocked host.",
    rate_limited: "Too many checks from this network. Please wait a few minutes and try again.",
    missing_turnstile: "Please complete the verification check before scanning.",
    turnstile: "The verification check failed. Please try again.",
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

  function publicCopy(value) {
    return asString(value)
      .replace(/Website Health Score/g, "Site Care Score")
      .replace(/AUD ex\. GST/gi, "")
      .replace(/excluding GST/gi, "")
      .replace(/ex\. GST/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function asNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function asBool(value) {
    if (value === true || value === false) return value;
    return null;
  }

  function asList(value) {
    return Array.isArray(value) ? value : [];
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
    if (parsed.protocol !== "https:") {
      return { ok: false, error: ERRORS.invalid_url, url: "" };
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return { ok: false, error: ERRORS.invalid_url, url: "" };
    }
    parsed.hash = "";
    return { ok: true, error: "", url: parsed.toString() };
  }

  function errorCodeFromPayload(status, payload) {
    var src = asObject(payload);
    var code = asString(src.error || src.code || src.reason).toLowerCase();
    var blob = (code + " " + asString(src.message)).toLowerCase();
    if (status === 429 || code === "rate_limited" || code === "too_many_requests") return "rate_limited";
    if (status === 403 || code === "turnstile" || code === "turnstile_failed" || code === "captcha") return "turnstile";
    if (code === "blocked_url" || code === "blocked_host" || code === "private_host" || code === "blocked" || code === "ssrf" || code === "forbidden_host") {
      return "blocked_host";
    }
    if (status === 400 && /block|private|local|ssrf|rfc1918|loopback/.test(blob)) return "blocked_host";
    if (status === 400 || code === "invalid_url" || code === "invalid_json" || code === "validation" || code === "bad_request") return "invalid_url";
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
    if (kind !== "invalid_url" && kind !== "blocked_host" && kind !== "rate_limited" && kind !== "turnstile" && kind !== "unavailable" && kind !== "timeout" && kind !== "network" && kind !== "server") {
      if (status === 400) kind = "invalid_url";
      else if (status === 403) kind = "turnstile";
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

  function categoryStatus(value) {
    var raw = asString(value).toLowerCase();
    if (raw === "pass" || raw === "ok") return "pass";
    if (raw === "warn") return "warn";
    if (raw === "fail") return "fail";
    if (raw === "unknown") return "unknown";
    return raw ? raw : "unknown";
  }

  function statusLabel(status) {
    if (status === "pass") return "Pass";
    if (status === "warn") return "Needs attention";
    if (status === "fail") return "Issue found";
    return "Not measured";
  }

  function checkState(status) {
    if (status === "pass") return "ok";
    if (status === "fail") return "bad";
    return "warn";
  }

  function bandState(band, status) {
    var raw = asString(band).toLowerCase();
    if (raw === "excellent" || raw === "good") return "ok";
    if (raw === "attention required") return "warn";
    if (raw === "action required") return "bad";
    if (status === "pass") return "ok";
    if (status === "fail") return "bad";
    return "warn";
  }

  function scoreLabel(score, maxScore) {
    var n = asNumber(score);
    var max = asNumber(maxScore);
    if (n == null) return "Score unavailable";
    if (max == null) return String(Math.round(n));
    return String(Math.round(n)) + " / " + String(Math.round(max));
  }

  function daysLabel(days) {
    var n = asNumber(days);
    if (n == null) return "";
    if (n < 0) return "Expired";
    if (n === 0) return "Expires today";
    if (n === 1) return "1 day left";
    return String(Math.floor(n)) + " days left";
  }

  function authPresent(block) {
    var src = asObject(block);
    if (src.present === true) return true;
    if (src.present === false) return false;
    return null;
  }

  function detailLines(key, details) {
    var src = asObject(details);
    var lines = [];
    if (key === "availability") {
      if (asNumber(src.http_status) != null) lines.push("HTTP " + String(Math.round(asNumber(src.http_status))));
      if (asBool(src.reachable) === true) lines.push("Homepage reachable");
      if (asBool(src.reachable) === false) lines.push("Homepage did not respond");
      if (asNumber(src.redirect_hops) != null) lines.push(String(Math.round(asNumber(src.redirect_hops))) + " redirect hops");
    } else if (key === "speed") {
      if (asNumber(src.total_ms) != null) lines.push(String(Math.round(asNumber(src.total_ms))) + " ms total");
      if (asNumber(src.ttfb_ms) != null) lines.push(String(Math.round(asNumber(src.ttfb_ms))) + " ms to first byte");
    } else if (key === "ssl") {
      if (asBool(src.https_reachable) === true) lines.push("HTTPS reachable");
      if (asBool(src.https_reachable) === false) lines.push("HTTPS not reachable");
      if (asNumber(src.days_remaining) != null) lines.push(daysLabel(src.days_remaining));
    } else if (key === "dns_email") {
      var spf = asObject(src.spf);
      var dmarc = asObject(src.dmarc);
      if (authPresent(spf) === true) lines.push("SPF present" + (spf.policy ? " (" + asString(spf.policy) + ")" : ""));
      if (authPresent(spf) === false) lines.push("SPF missing");
      if (authPresent(dmarc) === true) lines.push("DMARC present" + (dmarc.policy ? " (" + asString(dmarc.policy) + ")" : ""));
      if (authPresent(dmarc) === false) lines.push("DMARC missing");
      if (asList(src.mx).length) lines.push(String(asList(src.mx).length) + " MX records");
    } else if (key === "broken_links") {
      if (asNumber(src.sampled) != null && asNumber(src.broken) != null) {
        lines.push(String(Math.round(asNumber(src.broken))) + " broken of " + String(Math.round(asNumber(src.sampled))) + " sampled");
      }
    } else if (key === "mobile") {
      if (asBool(src.viewport_present) === true) lines.push("Viewport tag present");
      if (asBool(src.viewport_present) === false) lines.push("Viewport tag missing");
      if (asBool(src.device_width) === true) lines.push("width=device-width set");
      if (asBool(src.device_width) === false && asBool(src.viewport_present) === true) lines.push("width=device-width missing");
    }
    return lines;
  }

  function readCategory(categories, key) {
    var src = asObject(asObject(categories)[key]);
    var status = categoryStatus(src.status);
    var details = asObject(src.details);
    return {
      key: key,
      title: CATEGORY_TITLES[key],
      status: status,
      statusLabel: statusLabel(status),
      score: asNumber(src.score),
      maxScore: asNumber(src.max_score),
      scoreLabel: scoreLabel(src.score, src.max_score),
      summary: asString(src.summary) || "This check did not return a summary.",
      details: details,
      detailLines: detailLines(key, details),
      state: checkState(status)
    };
  }

  function safeBookingPath(value) {
    var path = asString(value);
    if (!path || path.charAt(0) !== "/" || path.indexOf("//") === 0) return CONSULT_HREF;
    if (/[\s<>"'\\]/.test(path)) return CONSULT_HREF;
    try {
      var resolved = new URL(path, "https://arkehelp.com");
      if (resolved.origin !== "https://arkehelp.com") return CONSULT_HREF;
    } catch (err) {
      return CONSULT_HREF;
    }
    return path;
  }

  function domainFromUrl(value) {
    var raw = asString(value);
    if (!raw) return "";
    try {
      var parsed = new URL(raw.indexOf("://") >= 0 ? raw : "https://" + raw);
      return parsed.hostname || "";
    } catch (err) {
      return "";
    }
  }

  function safeQueryToken(value, maxLen) {
    var token = asString(value).toLowerCase().replace(/[^a-z0-9._-]+/g, "");
    var limit = maxLen > 0 ? maxLen : 80;
    return token.slice(0, limit);
  }

  function bookingHref(view) {
    var src = asObject(view);
    var path = safeBookingPath(asObject(src.cta).bookingPath || CONSULT_HREF);
    var hash = "";
    var base = path;
    var hashIndex = path.indexOf("#");
    if (hashIndex >= 0) {
      hash = path.slice(hashIndex);
      base = path.slice(0, hashIndex);
    }
    if (!base) base = "/";
    var domain = safeQueryToken(domainFromUrl(src.url) || src.domain, 253);
    var pack = safeQueryToken(asObject(src.recommendation).key || asObject(src.recommendation).name, 32);
    var params = [];
    if (domain) params.push("domain=" + encodeURIComponent(domain));
    if (pack) params.push("package=" + encodeURIComponent(pack));
    return base + (params.length ? "?" + params.join("&") : "") + hash;
  }

  function bookingContext(view) {
    var src = asObject(view);
    var domain = domainFromUrl(src.url) || asString(src.domain) || "this website";
    var pack = asString(asObject(src.recommendation).name) || "the recommended package";
    return "Checked domain: " + domain + ". Recommended package: " + pack + ".";
  }

  function readRecommendation(payload) {
    var src = asObject(payload);
    var block = asObject(src.recommendation);
    var key = planKey(block.plan_id || block.plan || src.plan_id || src.plan);
    if (!key) key = "business";
    var info = planInfo(key);
    var reason = asString(block.reason);
    return {
      key: info.key,
      name: asString(block.plan) || info.name,
      price: info.price,
      cadence: info.cadence,
      tax: info.tax,
      priceLabel: info.name + " " + info.price + " " + info.cadence + ". " + PRICE_NOTE,
      reason: publicCopy(reason) || (info.name + " is the recommended next step from this public snapshot.")
    };
  }

  function normalizeResult(payload) {
    var src = asObject(payload);
    var overall = asObject(src.overall);
    var categories = asObject(src.categories);
    var status = categoryStatus(overall.status);
    var band = asString(overall.band);
    var score = asNumber(overall.score);
    var maxScore = asNumber(overall.max_score);
    if (maxScore == null) maxScore = 100;
    var view = {
      url: asString(src.normalized_url || src.final_url || src.url),
      checkedAt: asString(src.checked_at),
      disclaimer: publicCopy(src.disclaimer),
      overall: {
        score: score,
        maxScore: maxScore,
        scoreLabel: scoreLabel(score, maxScore),
        band: band || "Action Required",
        status: status,
        summary: publicCopy(overall.summary) || "This public snapshot did not return an overall summary.",
        state: bandState(band, status)
      },
      categories: {},
      recommendation: readRecommendation(src),
      cta: {
        heading: asString(nested(src, ["cta"]).heading) || "Book a 15-minute consultation",
        bookingPath: safeBookingPath(nested(src, ["cta"]).booking_path)
      }
    };
    view.domain = domainFromUrl(view.url);
    view.cta.bookingHref = bookingHref(view);
    view.cta.context = bookingContext(view);
    CATEGORY_ORDER.forEach(function (key) {
      view.categories[key] = readCategory(categories, key);
    });
    view.issueCount = CATEGORY_ORDER.filter(function (key) {
      return view.categories[key].status === "fail" || view.categories[key].status === "warn";
    }).length;
    return view;
  }

  function checkCards(view) {
    return CATEGORY_ORDER.map(function (key) {
      var row = view.categories[key];
      return {
        id: key === "dns_email" ? "dns" : key === "broken_links" ? "broken-links" : key,
        title: row.title,
        value: row.scoreLabel,
        summary: row.summary,
        details: row.detailLines.join(". "),
        statusLabel: row.statusLabel,
        state: row.state
      };
    });
  }

  function readTurnstileToken(form) {
    if (!form || typeof form.querySelector !== "function") return "";
    var field = form.querySelector('[name="cf-turnstile-response"]');
    return field && field.value ? String(field.value).trim() : "";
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
    var slot = doc.getElementById(TURNSTILE_SLOT);
    var booking = doc.getElementById("hc-booking");
    var bookingContextNode = doc.getElementById("hc-booking-context");
    var bookingLink = doc.getElementById("hc-booking-link");
    var widgetId;
    var lastView = null;
    if (!form || !input || !submit) return;

    function pdfApi() {
      if (typeof window !== "undefined" && window.ArkeHealthCheckPdf) return window.ArkeHealthCheckPdf;
      return null;
    }

    function hideBooking() {
      lastView = null;
      setHidden(booking, true);
      if (bookingContextNode) bookingContextNode.textContent = "";
      if (bookingLink) bookingLink.setAttribute("href", CONSULT_HREF);
      if (typeof window !== "undefined" && window.ArkeHealthCheckLead) window.ArkeHealthCheckLead.showCard(doc, false);
    }

    function showBooking(view) {
      if (!booking) return;
      if (bookingContextNode) bookingContextNode.textContent = view.cta.context;
      if (bookingLink) {
        bookingLink.setAttribute("href", view.cta.bookingHref);
        bookingLink.textContent = "Continue to consultation booking";
      }
      booking.hidden = false;
    }

    function renderTurnstile() {
      if (!slot) return true;
      if (widgetId !== undefined) return true;
      if (typeof window !== "undefined" && window.turnstile && typeof window.turnstile.render === "function") {
        widgetId = window.turnstile.render(slot, { sitekey: TURNSTILE_SITEKEY });
        return true;
      }
      return false;
    }

    function initTurnstile() {
      if (!renderTurnstile()) setTimeout(initTurnstile, 50);
    }

    function resetTurnstile() {
      if (typeof window === "undefined" || !window.turnstile || typeof window.turnstile.reset !== "function") return;
      if (widgetId !== undefined) window.turnstile.reset(widgetId);
      else window.turnstile.reset("#" + TURNSTILE_SLOT);
    }

    initTurnstile();
    if (typeof window !== "undefined" && window.ArkeHealthCheckLead) {
      window.ArkeHealthCheckLead.bindCard(doc, function () {
        return lastView ? { url: lastView.url, score: lastView.overall && lastView.overall.score } : {};
      });
    }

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
      lastView = view;
      clearNode(results);
      var summary = el(doc, "section", null, "hc-summary");
      summary.setAttribute("aria-labelledby", "hc-summary-title");
      var kicker = el(doc, "p", view.overall.band, "hc-kicker " + view.overall.state);
      var title = el(doc, "h2", view.overall.summary);
      title.id = "hc-summary-title";
      title.tabIndex = -1;
      summary.appendChild(kicker);
      summary.appendChild(el(doc, "p", "Site Care Score", "hc-score-label"));
      summary.appendChild(el(doc, "p", view.overall.scoreLabel, "hc-score"));
      summary.appendChild(title);
      if (view.url) summary.appendChild(el(doc, "p", view.url, "hc-url"));
      if (view.disclaimer) summary.appendChild(el(doc, "p", view.disclaimer, "hc-note"));
      var actions = el(doc, "div", null, "hc-result-actions");
      var pdfBtn = el(doc, "button", "Download 1-Page PDF Report", "btn");
      pdfBtn.type = "button";
      pdfBtn.id = "hc-pdf";
      pdfBtn.addEventListener("click", function () {
        var api = pdfApi();
        if (!lastView || !api || typeof api.downloadPdf !== "function") return;
        api.downloadPdf(lastView, doc);
      });
      var jump = el(doc, "a", "Book a 15-minute consultation", "btn ghost");
      jump.href = "#hc-booking";
      actions.appendChild(pdfBtn);
      actions.appendChild(jump);
      summary.appendChild(actions);
      results.appendChild(summary);

      var kpis = el(doc, "div", null, "hc-kpis");
      kpis.setAttribute("aria-label", "Health check summary");
      var banner = el(doc, "div", null, "hc-filter-banner");
      banner.id = "hc-filter-banner";
      banner.hidden = true;
      banner.setAttribute("role", "status");
      var bannerText = el(doc, "span", "");
      bannerText.id = "hc-filter-text";
      var clearBtn = el(doc, "button", "Show all", "btn ghost");
      clearBtn.type = "button";
      clearBtn.id = "hc-filter-clear";
      banner.appendChild(bannerText);
      banner.appendChild(clearBtn);
      var selected = "";
      function applyCheckFilter(next) {
        selected = selected === next ? "" : next;
        Array.prototype.forEach.call(kpis.querySelectorAll("button"), function (btn) {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-filter") === selected ? "true" : "false");
        });
        Array.prototype.forEach.call(grid.querySelectorAll("[data-check]"), function (card) {
          var state = card.getAttribute("data-state") || "";
          var show = !selected || selected === "all" || (selected === "issues" && (state === "warn" || state === "bad")) || (selected === "passing" && state === "ok") || selected === card.getAttribute("data-check");
          card.hidden = !show;
          if (selected === card.getAttribute("data-check")) card.setAttribute("aria-pressed", "true");
          else card.setAttribute("aria-pressed", "false");
        });
        if (!selected) {
          banner.hidden = true;
          bannerText.textContent = "";
        } else {
          banner.hidden = false;
          bannerText.textContent = selected === "issues" ? "Showing checks that need attention." : selected === "passing" ? "Showing passing checks." : "Showing the selected check.";
        }
      }
      [
        ["all", "Score", view.overall.scoreLabel],
        ["issues", "Needs attention", String(view.issueCount)],
        ["passing", "Passing checks", String(CATEGORY_ORDER.length - view.issueCount)]
      ].forEach(function (item) {
        var btn = el(doc, "button", null, "hc-kpi");
        btn.type = "button";
        btn.setAttribute("data-filter", item[0]);
        btn.setAttribute("aria-pressed", "false");
        btn.appendChild(el(doc, "strong", item[2]));
        btn.appendChild(el(doc, "span", item[1]));
        btn.addEventListener("click", function () { applyCheckFilter(item[0] === "all" ? "" : item[0]); });
        kpis.appendChild(btn);
      });
      results.appendChild(kpis);
      results.appendChild(banner);

      var grid = el(doc, "div", null, "hc-grid");
      checkCards(view).forEach(function (card) {
        var article = el(doc, "button", null, "hc-check");
        article.type = "button";
        article.setAttribute("data-check", card.id);
        article.setAttribute("data-state", card.state);
        article.setAttribute("aria-pressed", "false");
        article.appendChild(el(doc, "h3", card.title));
        article.appendChild(el(doc, "p", card.value, "hc-value"));
        article.appendChild(el(doc, "p", card.summary));
        if (card.details) article.appendChild(el(doc, "p", card.details));
        article.appendChild(el(doc, "p", card.statusLabel, "hc-kicker " + card.state));
        article.addEventListener("click", function () { applyCheckFilter(card.id); });
        grid.appendChild(article);
      });
      results.appendChild(grid);
      clearBtn.addEventListener("click", function () {
        selected = "x";
        applyCheckFilter("");
      });

      var plan = el(doc, "section", null, "hc-plan");
      plan.setAttribute("aria-labelledby", "hc-plan-title");
      var planTitle = el(doc, "h2", "Recommended Arke Help Plan");
      planTitle.id = "hc-plan-title";
      plan.appendChild(planTitle);
      plan.appendChild(el(doc, "p", view.recommendation.name, "hc-value"));
      plan.appendChild(el(doc, "p", view.recommendation.priceLabel, "hc-price"));
      plan.appendChild(el(doc, "p", view.recommendation.reason));
      results.appendChild(plan);

      var cta = el(doc, "section", null, "hc-cta");
      cta.setAttribute("aria-labelledby", "hc-cta-title");
      var ctaTitle = el(doc, "h2", view.cta.heading);
      ctaTitle.id = "hc-cta-title";
      cta.appendChild(ctaTitle);
      cta.appendChild(el(doc, "p", "Talk through this snapshot with the Arke Help team. We reply to general questions within one business day. Urgent faults follow the response targets in your plan. Support Monday to Friday, 08:30 to 17:30 AEST."));
      var link = el(doc, "a", view.cta.heading, "btn");
      link.href = view.cta.bookingHref;
      cta.appendChild(el(doc, "p", view.cta.context, "hc-booking-context"));
      cta.appendChild(link);
      var jumpCta = el(doc, "a", "Review consultation options", "hc-jump");
      jumpCta.href = "#hc-booking";
      cta.appendChild(jumpCta);
      results.appendChild(cta);

      results.hidden = false;
      showBooking(view);
      if (typeof window !== "undefined" && window.ArkeHealthCheckLead) window.ArkeHealthCheckLead.showCard(doc, true);
      if (live) live.textContent = view.overall.summary;
      title.focus();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      showError("");
      setHidden(results, true);
      hideBooking();
      var checked = validateUrl(input.value);
      if (!checked.ok) {
        showFieldError(checked.error);
        input.focus();
        return;
      }
      showFieldError("");
      input.value = checked.url;
      renderTurnstile();
      var token = readTurnstileToken(form);
      if (!token) {
        showError(ERRORS.missing_turnstile);
        return;
      }
      setBusy(true);
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, TIMEOUT_MS);
      fetch(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: checked.url, turnstile_token: token }),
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
        hideBooking();
        var failure = classifyFailure(result.status, result.payload, null);
        showError(failure.message);
        if (failure.kind === "invalid_url" || failure.kind === "blocked_host") {
          showFieldError(failure.message);
          input.focus();
        }
      }).catch(function (err) {
        hideBooking();
        showError(classifyFailure(0, null, err).message);
      }).then(function () {
        clearTimeout(timer);
        setBusy(false);
        resetTurnstile();
      });
    });
  }

  return {
    API_URL: API_URL,
    TURNSTILE_SITEKEY: TURNSTILE_SITEKEY,
    TURNSTILE_SLOT: TURNSTILE_SLOT,
    TIMEOUT_MS: TIMEOUT_MS,
    CONSULT_HREF: CONSULT_HREF,
    PLANS: PLANS,
    ERRORS: ERRORS,
    CATEGORY_ORDER: CATEGORY_ORDER,
    normalizeUrl: normalizeUrl,
    validateUrl: validateUrl,
    classifyFailure: classifyFailure,
    messageForError: messageForError,
    readTurnstileToken: readTurnstileToken,
    planKey: planKey,
    planInfo: planInfo,
    normalizeResult: normalizeResult,
    checkCards: checkCards,
    domainFromUrl: domainFromUrl,
    bookingHref: bookingHref,
    bookingContext: bookingContext,
    bindPage: bindPage,
    el: el
  };
});
