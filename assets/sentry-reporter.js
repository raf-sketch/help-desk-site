/* Self-hosted Sentry envelope reporter. Errors only, no PII, CSP-safe. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.hdSentry = api;
    api.autoInit(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var MAX_EVENTS = 10;
  var SDK = { name: "arke.help.sentry-reporter", version: "1.0.0" };
  var QUERY_KEYS = "access_token|refresh_token|api_key|apikey|signature|password|session|secret|token|email|auth|code|sig|key";
  var state = { ready: false, sent: 0, dsn: null, parsed: null, fetchImpl: null, win: null };

  function isLocalHost(hostname) {
    var host = String(hostname || "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  }

  function isLocalUrl(value) {
    if (!value) return false;
    try {
      return isLocalHost(new URL(String(value)).hostname);
    } catch (e) {
      return false;
    }
  }

  function eventFrames(event) {
    var frames = [];
    var values = event && event.exception && event.exception.values;
    (values || []).forEach(function (item) {
      var list = item && item.stacktrace && item.stacktrace.frames;
      (list || []).forEach(function (frame) { frames.push(frame); });
    });
    if (event && event.stacktrace && event.stacktrace.frames) {
      event.stacktrace.frames.forEach(function (frame) { frames.push(frame); });
    }
    return frames;
  }

  function isMeaningfulFrame(frame) {
    if (!frame) return false;
    var filename = String(frame.filename || frame.abs_path || "").trim();
    if (!filename || filename === "<anonymous>" || filename === "?" || filename === "undefined") return false;
    return Number(frame.lineno) > 0;
  }

  function hasMeaningfulFrames(event) {
    return eventFrames(event).some(isMeaningfulFrame);
  }

  function isScriptErrorText(value) {
    return /^Script error\.?$/i.test(String(value || "").trim());
  }

  function isStacklessScriptError(event) {
    var matched = isScriptErrorText(event && event.message);
    var values = event && event.exception && event.exception.values;
    (values || []).forEach(function (item) {
      if (item && isScriptErrorText(item.value)) matched = true;
    });
    return matched && !hasMeaningfulFrames(event);
  }

  function isLocalEvent(event) {
    if (!event) return false;
    if (event.request && isLocalUrl(event.request.url)) return true;
    return eventFrames(event).some(function (frame) {
      return frame && (isLocalUrl(frame.filename) || isLocalUrl(frame.abs_path));
    });
  }

  function parseDsn(dsn) {
    if (!dsn || typeof dsn !== "string") return null;
    try {
      var url = new URL(dsn.trim());
      var projectId = url.pathname.replace(/^\/+/, "").split("/")[0];
      if (!url.username || !url.host || !projectId || !/^https?:$/.test(url.protocol)) return null;
      return {
        publicKey: url.username,
        projectId: projectId,
        envelopeUrl: url.protocol + "//" + url.host + "/api/" + projectId + "/envelope/?sentry_version=7&sentry_key=" + encodeURIComponent(url.username) + "&sentry_client=" + encodeURIComponent(SDK.name + "/" + SDK.version)
      };
    } catch (e) {
      return null;
    }
  }

  function scrubText(value) {
    var text = String(value);
    text = text.replace(new RegExp("([?&#](?:" + QUERY_KEYS + ")=)[^&#]*", "gi"), "$1[Filtered]");
    text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[Filtered]");
    text = text.replace(/Bearer\s+[A-Za-z0-9._\-+=\/]+/gi, "Bearer [Filtered]");
    text = text.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9._-]+\.[A-Za-z0-9._-]+\b/g, "[Filtered]");
    text = text.replace(/\b(?:sb_|sk_|sntrys_|ghp_|gho_|ghu_|ghs_|ghr_)[A-Za-z0-9_\-]+/g, "[Filtered]");
    return text;
  }

  function scrubValue(value, depth) {
    if (value == null || typeof value === "number" || typeof value === "boolean") return value;
    if (typeof value === "string") return scrubText(value);
    if (typeof value !== "object" || depth > 8) return value;
    if (Array.isArray(value)) return value.map(function (item) { return scrubValue(item, depth + 1); });
    var out = {};
    Object.keys(value).forEach(function (key) { out[key] = scrubValue(value[key], depth + 1); });
    return out;
  }

  function collectText(event) {
    var parts = [];
    if (!event) return "";
    if (event.message) parts.push(String(event.message));
    var values = event.exception && event.exception.values;
    (values || []).forEach(function (item) {
      if (item && item.type) parts.push(String(item.type));
      if (item && item.value) parts.push(String(item.value));
      var frames = item && item.stacktrace && item.stacktrace.frames;
      (frames || []).forEach(function (frame) {
        if (frame && frame.filename) parts.push(String(frame.filename));
        if (frame && frame.abs_path) parts.push(String(frame.abs_path));
      });
    });
    if (event.request && event.request.url) parts.push(String(event.request.url));
    (event.breadcrumbs || []).forEach(function (crumb) {
      if (crumb && crumb.message) parts.push(String(crumb.message));
      if (crumb && crumb.data) parts.push(JSON.stringify(crumb.data));
    });
    return parts.join("\n");
  }

  function shouldDrop(event) {
    var text = collectText(event);
    if (/ResizeObserver loop/i.test(text)) return true;
    if (/\bAbortError\b/.test(text)) return true;
    if (/chrome-extension:\/\//i.test(text) || /moz-extension:\/\//i.test(text)) return true;
    if (isLocalEvent(event)) return true;
    if (isStacklessScriptError(event)) return true;
    return false;
  }

  function beforeSend(event) {
    if (!event || typeof event !== "object") return null;
    if (shouldDrop(event)) return null;
    var next = scrubValue(event, 0);
    if (next.user && typeof next.user === "object") {
      delete next.user.email;
      delete next.user.ip_address;
      delete next.user.ip;
      delete next.user.username;
      delete next.user.name;
      if (!Object.keys(next.user).length) delete next.user;
    }
    return next;
  }

  function eventId() {
    var bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  function framesFromStack(stack) {
    if (!stack) return [];
    return String(stack).split("\n").slice(1).map(function (line) {
      var chrome = line.match(/^\s*at\s+(?:(.+?)\s+\()?(.*?):(\d+):(\d+)\)?\s*$/);
      var moz = !chrome && line.match(/^\s*(?:(.*?)@)?(.*?):(\d+):(\d+)\s*$/);
      var match = chrome || moz;
      if (!match) return { filename: scrubText(line.trim()) };
      return {
        function: match[1] || "?",
        filename: match[2] || "",
        lineno: Number(match[3]) || 0,
        colno: Number(match[4]) || 0
      };
    }).reverse();
  }

  function pageUrl() {
    try { return state.win && state.win.location ? String(state.win.location.href) : ""; }
    catch (e) { return ""; }
  }

  function buildEvent(type, value, stack, filename) {
    var frames = framesFromStack(stack);
    if (!frames.length && filename) frames = [{ filename: filename, function: "?" }];
    return {
      event_id: eventId(),
      timestamp: Date.now() / 1000,
      platform: "javascript",
      level: "error",
      sdk: SDK,
      message: value,
      exception: { values: [{ type: type || "Error", value: value || "Error", stacktrace: { frames: frames } }] },
      request: { url: pageUrl() },
      tags: { source: "browser" }
    };
  }

  function envelope(event) {
    return JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() }) + "\n" +
      JSON.stringify({ type: "event" }) + "\n" +
      JSON.stringify(event);
  }

  function sendEvent(event) {
    if (!state.ready || !state.parsed) return false;
    var clean = beforeSend(event);
    if (!clean) return false;
    if (state.sent >= MAX_EVENTS) return false;
    state.sent += 1;
    var fetchImpl = state.fetchImpl;
    if (typeof fetchImpl !== "function") return false;
    try {
      fetchImpl(state.parsed.envelopeUrl, {
        method: "POST",
        body: envelope(clean),
        keepalive: true,
        credentials: "omit",
        headers: { "Content-Type": "application/x-sentry-envelope" }
      }).catch(function () {});
    } catch (e) {}
    return true;
  }

  function captureException(error, extra) {
    var err = error || {};
    var type = err.name || (extra && extra.type) || "Error";
    var value = err.message || (typeof error === "string" ? error : "Error");
    var stack = err.stack || (extra && extra.stack) || "";
    var filename = (extra && extra.filename) || "";
    return sendEvent(buildEvent(type, value, stack, filename));
  }

  function onError(ev) {
    if (!ev) return;
    if (ev.error) captureException(ev.error, { filename: ev.filename, stack: ev.error && ev.error.stack });
    else captureException({ name: "Error", message: ev.message || "Error", stack: "" }, { filename: ev.filename });
  }

  function onRejection(ev) {
    var reason = ev && ev.reason;
    if (reason && typeof reason === "object") captureException(reason);
    else captureException({ name: "UnhandledRejection", message: String(reason || "Unhandled rejection"), stack: "" });
  }

  function init(options) {
    var opts = options || {};
    var win = opts.window || (typeof window !== "undefined" ? window : null);
    var hostname = opts.hostname || (win && win.location && win.location.hostname) || "";
    var parsed = parseDsn(opts.dsn);
    state = {
      ready: false,
      sent: 0,
      dsn: opts.dsn || "",
      parsed: parsed,
      fetchImpl: opts.fetchImpl || (win && win.fetch ? win.fetch.bind(win) : (typeof fetch === "function" ? fetch : null)),
      win: win
    };
    if (!parsed) return false;
    if (!opts.allowLocal && isLocalHost(hostname)) return false;
    state.ready = true;
    if (win && typeof win.addEventListener === "function" && !opts.skipListeners) {
      win.addEventListener("error", onError);
      win.addEventListener("unhandledrejection", onRejection);
    }
    return true;
  }

  function autoInit(win) {
    if (!win || !win.document) return false;
    var cfg = win.HD_SENTRY_CONFIG || {};
    return init({ dsn: cfg.dsn, window: win });
  }

  function resetForTests() {
    state = { ready: false, sent: 0, dsn: null, parsed: null, fetchImpl: null, win: null };
  }

  return {
    sendDefaultPii: false,
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    MAX_EVENTS: MAX_EVENTS,
    parseDsn: parseDsn,
    scrubText: scrubText,
    beforeSend: beforeSend,
    shouldDrop: shouldDrop,
    init: init,
    autoInit: autoInit,
    captureException: captureException,
    resetForTests: resetForTests,
    sentCount: function () { return state.sent; },
    isReady: function () { return state.ready; }
  };
});
