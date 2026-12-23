/* Optional lead capture after a public health check. Posts to health-check-lead. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeHealthCheckLead = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var API_URL = "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/health-check-lead";
  var SB_KEY = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
  var TURNSTILE_SITEKEY = "0x4AAAAAAFZpcIJ9aiQbkdvD";
  var TURNSTILE_SLOT = "ts-health-check-lead";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var widgetId;

  function asString(value) {
    return value == null ? "" : String(value).trim();
  }

  function validateLead(input) {
    var src = input && typeof input === "object" ? input : {};
    var email = asString(src.email).toLowerCase();
    var name = asString(src.name);
    if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address.", email: "", name: name };
    if (name.length > 120) return { ok: false, error: "Name must be 120 characters or fewer.", email: email, name: name };
    return { ok: true, error: "", email: email, name: name };
  }

  function leadStatus(payload, httpStatus) {
    var src = payload && typeof payload === "object" ? payload : {};
    if (httpStatus && httpStatus !== 200) {
      return { ok: false, message: asString(src.message || src.error) || "Could not send the report just now. Your scan is still on this page." };
    }
    if (src.email_sent === false) {
      return {
        ok: true,
        emailed: false,
        message: asString(src.message) || "We saved your request in Arke Help. Email delivery is not configured yet, so the health-check summary was not sent."
      };
    }
    if (src.ok === false) {
      return { ok: false, message: asString(src.message || src.error) || "Could not send the report just now." };
    }
    return { ok: true, emailed: true, message: asString(src.message) || "We emailed a health-check summary and logged your request with Arke Help." };
  }

  function readTurnstileToken(form) {
    if (!form) return "";
    var input = form.querySelector('[name="cf-turnstile-response"]');
    return input && input.value ? String(input.value) : "";
  }

  function turnstileConfigured() {
    return typeof window !== "undefined" && window.turnstile && typeof window.turnstile.render === "function";
  }

  function renderTurnstile(doc) {
    var slot = doc.getElementById(TURNSTILE_SLOT);
    if (!slot) return true;
    if (widgetId !== undefined) return true;
    if (!turnstileConfigured()) return false;
    widgetId = window.turnstile.render(slot, { sitekey: TURNSTILE_SITEKEY });
    return true;
  }

  function initTurnstile(doc) {
    if (!renderTurnstile(doc)) setTimeout(function () { initTurnstile(doc); }, 50);
  }

  function bindCard(doc, getContext) {
    var card = doc.getElementById("hc-lead");
    var form = doc.getElementById("hc-lead-form");
    if (!card || !form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var status = doc.getElementById("hc-lead-status");
      var check = validateLead({
        email: doc.getElementById("hc-lead-email") && doc.getElementById("hc-lead-email").value,
        name: doc.getElementById("hc-lead-name") && doc.getElementById("hc-lead-name").value
      });
      if (!check.ok) {
        if (status) status.textContent = check.error;
        return;
      }
      var ctx = typeof getContext === "function" ? getContext() || {} : {};
      var token = readTurnstileToken(form);
      if (doc.getElementById(TURNSTILE_SLOT) && turnstileConfigured() && !token) {
        if (status) status.textContent = "Please complete the verification check before sending.";
        return;
      }
      if (status) status.textContent = "Sending...";
      var body = {
        email: check.email,
        name: check.name || null,
        url: ctx.url || "",
        score: ctx.score,
        turnstile_token: token || null
      };
      fetch(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: SB_KEY },
        body: JSON.stringify(body)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (payload) {
          return { status: res.status, payload: payload };
        });
      }).then(function (result) {
        var view = leadStatus(result.payload, result.status);
        if (status) status.textContent = view.message;
        if (typeof window !== "undefined" && window.turnstile && typeof window.turnstile.reset === "function" && widgetId !== undefined) {
          window.turnstile.reset(widgetId);
        }
      }).catch(function () {
        if (status) status.textContent = "Could not send the report just now. Your scan is still on this page.";
      });
    });
  }

  function showCard(doc, visible) {
    var card = doc.getElementById("hc-lead");
    if (card) card.hidden = !visible;
    if (visible) initTurnstile(doc);
  }

  return {
    API_URL: API_URL,
    TURNSTILE_SITEKEY: TURNSTILE_SITEKEY,
    TURNSTILE_SLOT: TURNSTILE_SLOT,
    validateLead: validateLead,
    leadStatus: leadStatus,
    bindCard: bindCard,
    showCard: showCard,
    readTurnstileToken: readTurnstileToken
  };
});
