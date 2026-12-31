/* Pure helpers for the read-only client health portal.
   Score bands, caps, AEST formatting, and signed-URL checks follow
   the Phase 2 client dashboard specification. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.portal = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var DAY = 24 * 60 * 60 * 1000;
  var STORAGE_KEY = "arke-portal-auth";
  var REDIRECT = "https://arkehelp.com/portal/";
  var SB_URL = "https://otzizwvltiiaaimjnwzd.supabase.co";
  var OUTAGE_CAP = 25;
  var PILLAR_ORDER = ["uptime", "latency", "ssl_domain", "backups", "security_headers", "journeys"];
  var PILLAR_LABELS = {
    uptime: "Uptime",
    latency: "Latency p95",
    ssl_domain: "SSL / Domain",
    backups: "Off-Site Backups",
    security_headers: "Security / Headers",
    journeys: "Playwright Journey Pass Rate"
  };
  var PILLAR_WEIGHTS = {
    uptime: 25,
    latency: 10,
    ssl_domain: 10,
    backups: 15,
    security_headers: 15,
    journeys: 25
  };
  var STATE_LABELS = {
    passing: "Passing",
    degraded: "Degraded",
    failing: "Failing",
    untested: "Pending initial check",
    not_included: "Not included"
  };
  var BAND_LABELS = {
    healthy: "Healthy",
    needs_attention: "Needs attention",
    at_risk: "At risk",
    critical: "Critical"
  };
  var SECURITY_CHECKS = [
    { key: "spf_ok", label: "SPF email authentication" },
    { key: "dmarc_ok", label: "DMARC email authentication" },
    { key: "caa_ok", label: "CAA certificate policy" },
    { key: "hsts_ok", label: "HSTS header" },
    { key: "csp_ok", label: "Content Security Policy header" },
    { key: "content_type_options_ok", label: "X-Content-Type-Options header" },
    { key: "referrer_policy_ok", label: "Referrer-Policy header" },
    { key: "frame_protection_ok", label: "Frame protection" }
  ];
  var CLIENT_RPCS = [
    "client_portal_session",
    "client_list_services",
    "client_service_overview",
    "client_list_incidents",
    "client_list_journeys",
    "client_uptime_series",
    "client_list_monthly_reports"
  ];
  var brisbaneFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  var monthFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    month: "long",
    year: "numeric"
  });

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asRows(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (typeof data === "object") return [data];
    return [];
  }

  function asNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function asCount(value) {
    var n = asNumber(value);
    return n == null ? 0 : n;
  }

  function formatBrisbane(value) {
    if (value == null || value === "") return "-";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return brisbaneFmt.format(d) + " AEST";
  }

  function formatMonth(value) {
    if (value == null || value === "") return "-";
    var raw = String(value);
    var d = /^\d{4}-\d{2}-\d{2}/.test(raw) ? new Date(raw.slice(0, 10) + "T00:00:00+10:00") : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return monthFmt.format(d);
  }

  function roundHalfUp(value) {
    var n = asNumber(value);
    if (n == null) return null;
    return Math.floor(n + 0.5);
  }

  function clampScore(value) {
    var n = roundHalfUp(value);
    if (n == null) return null;
    if (n < 0) return 0;
    if (n > 100) return 100;
    return n;
  }

  function scoreBand(score) {
    var n = clampScore(score);
    if (n == null) return "critical";
    if (n >= 85) return "healthy";
    if (n >= 60) return "needs_attention";
    if (n >= 26) return "at_risk";
    return "critical";
  }

  function bandLabel(band) {
    var key = String(band || "").trim();
    return BAND_LABELS[key] || "Critical";
  }

  function bandClass(band) {
    var key = String(band || "").trim();
    if (key === "healthy") return "band-healthy";
    if (key === "needs_attention") return "band-attention";
    if (key === "at_risk") return "band-risk";
    return "band-critical";
  }

  function capLabels(caps) {
    var labels = [];
    (Array.isArray(caps) ? caps : []).forEach(function (item) {
      if (item == null) return;
      if (typeof item === "string" && item.trim()) labels.push(item.trim());
      else if (typeof item === "object") {
        var label = item.label || item.name || item.reason;
        if (label) labels.push(String(label));
      }
    });
    return labels;
  }

  function serviceIsDown(row) {
    return String((row && row.health_status) || "").toLowerCase() === "down";
  }

  function hasOutageCap(caps) {
    return capLabels(caps).some(function (label) {
      return label.toLowerCase().indexOf("outage") >= 0;
    });
  }

  function applyScoreCap(score, cap) {
    var n = clampScore(score);
    var limit = clampScore(cap);
    if (n == null) return null;
    if (limit == null) return n;
    return n > limit ? limit : n;
  }

  function displayScore(overview) {
    var src = asObject(overview);
    var nested = asObject(src.score);
    var raw = nested.score != null ? nested.score : src.score;
    var caps = nested.caps_applied || src.caps_applied || [];
    var n = clampScore(raw);
    if (n == null) return null;
    if (hasOutageCap(caps) || serviceIsDown(src)) {
      return applyScoreCap(n, OUTAGE_CAP);
    }
    return n;
  }

  function scoreView(overview) {
    var src = asObject(overview);
    var nested = typeof src.score === "object" && src.score ? src.score : src;
    var caps = nested.caps_applied || src.caps_applied || [];
    var score = displayScore(src.score && typeof src.score === "object" ? Object.assign({}, src, src.score) : src);
    var band = score == null ? (nested.band || src.score_band || src.band || "critical") : scoreBand(score);
    var included = asCount(nested.pillars_included != null ? nested.pillars_included : src.pillars_included);
    var pillars = normalizePillars(nested.pillars || src.pillars);
    if (!included) {
      included = pillars.filter(function (row) { return row.state !== "not_included"; }).length;
    }
    return {
      score: score,
      rawScore: clampScore(nested.raw_score != null ? nested.raw_score : src.raw_score),
      band: band,
      bandLabel: bandLabel(band),
      bandClass: bandClass(band),
      caps: capLabels(caps),
      outageCapped: hasOutageCap(caps) || serviceIsDown(src) || serviceIsDown(nested),
      pillarsIncluded: included || 0,
      pillarsNote: included ? ("Score reflects " + included + " of 6 monitoring pillars") : "",
      pillars: pillars,
      paused: isPaused(src)
    };
  }

  function isPaused(row) {
    var src = asObject(row);
    var state = String(src.score_state || src.account_status || "").toLowerCase();
    return state === "paused" || state === "client_managed" || src.monitoring_paused === true;
  }

  function pillarStateLabel(state) {
    var key = String(state || "").trim();
    return STATE_LABELS[key] || "Pending initial check";
  }

  function pillarReason(pillar) {
    var src = asObject(pillar);
    if (src.reason) return String(src.reason);
    var state = String(src.state || "");
    if (state === "untested") return "Pending initial check";
    if (state === "not_included") return "Not included in this service's monitoring.";
    if (state === "passing") return "This pillar is meeting its target.";
    if (state === "degraded") return "This pillar is below target and needs attention.";
    if (state === "failing") return "This pillar is failing and is pulling the score down.";
    return "Pending initial check";
  }

  function normalizePillars(list) {
    var byKey = {};
    (Array.isArray(list) ? list : []).forEach(function (row) {
      if (row && row.key) byKey[row.key] = row;
    });
    return PILLAR_ORDER.map(function (key) {
      var src = asObject(byKey[key]);
      var state = src.state || "untested";
      return {
        key: key,
        label: PILLAR_LABELS[key],
        weight: src.weight == null ? PILLAR_WEIGHTS[key] : asCount(src.weight),
        state: state,
        stateLabel: pillarStateLabel(state),
        fraction: src.fraction == null ? null : asNumber(src.fraction),
        reason: pillarReason(src)
      };
    });
  }

  function statusPill(overview) {
    var src = asObject(overview);
    if (isPaused(src)) return { key: "paused", label: "Monitoring paused" };
    if (asCount(src.open_incidents != null ? src.open_incidents : src.open_incident_count) > 0) return { key: "incident", label: "Incident Active" };
    var health = String(src.health_status || "").toLowerCase();
    if (health === "down") return { key: "incident", label: "Incident Active" };
    if (health === "degraded") return { key: "degraded", label: "Degraded" };
    if (health === "unknown" || !health) return { key: "unverified", label: "Unverified" };
    return { key: "ok", label: "All Systems Operational" };
  }

  function formatPercent(value) {
    var n = asNumber(value);
    if (n == null) return "-";
    var rounded = Math.round(n * 10) / 10;
    return String(rounded) + "%";
  }

  function formatMs(value) {
    var n = asNumber(value);
    if (n == null) return "-";
    return String(Math.round(n)) + " ms";
  }

  function daysLeftLabel(days, expiresAt, now) {
    var n = asNumber(days);
    if (n == null && expiresAt) {
      var at = new Date(expiresAt).getTime();
      var current = typeof now === "number" ? now : Date.now();
      if (!isNaN(at)) n = Math.floor((at - current) / DAY);
    }
    if (n == null) return "Unknown";
    if (n < 0) return "Expired";
    if (n === 0) return "Expires today";
    if (n === 1) return "1 day left";
    return String(Math.floor(n)) + " days left";
  }

  function formatBytes(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n < 0) return "0 B";
    if (n < 1024) return Math.round(n) + " B";
    if (n < 1024 * 1024) {
      var kb = n / 1024;
      return (kb >= 10 ? Math.round(kb) : Math.round(kb * 10) / 10) + " KB";
    }
    var mb = n / (1024 * 1024);
    return (mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10) + " MB";
  }

  function httpsUrl(value) {
    var v = String(value == null ? "" : value).trim();
    if (!v || v.indexOf("https://") !== 0 || /\s/.test(v)) return "";
    return v;
  }

  function signedFileUrl(base, value) {
    var url = httpsUrl(value);
    var prefix = String(base || SB_URL).replace(/\/+$/, "") + "/storage/v1/";
    if (!url || url.indexOf(prefix) !== 0) return "";
    return url;
  }

  function signedUrlFromPayload(payload) {
    var src = asObject(payload);
    return signedFileUrl(SB_URL, src.url || src.signedUrl || src.signed_url || "");
  }

  function rpcErrorKind(error) {
    var blob;
    if (!error) return "";
    if (typeof error === "string") blob = error;
    else blob = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" ");
    var lower = String(blob).toLowerCase();
    if (lower.indexOf("not_found") >= 0 || lower.indexOf("p0002") >= 0) return "not_found";
    if (lower.indexOf("forbidden") >= 0 || lower.indexOf("42501") >= 0) return "forbidden";
    return "error";
  }

  function notFoundMessage() {
    return "This service is not available.";
  }

  function noAccessMessage() {
    return "This account does not have portal access.";
  }

  function staffHintMessage() {
    return "Staff should sign in at /admin/.";
  }

  function validateEmail(value) {
    var email = String(value == null ? "" : value).trim().toLowerCase();
    if (!email) return { ok: false, error: "Enter the email address you were invited with.", email: "" };
    if (email.length > 254 || email.indexOf("@") < 1 || email.indexOf(" ") >= 0) {
      return { ok: false, error: "Enter a valid email address.", email: email };
    }
    return { ok: true, error: "", email: email };
  }

  function otpArgs(email) {
    var check = validateEmail(email);
    return {
      email: check.email,
      options: {
        emailRedirectTo: REDIRECT,
        shouldCreateUser: false
      }
    };
  }

  function sessionView(data) {
    var src = asObject(data);
    return {
      client: src.client === true,
      displayName: src.display_name ? String(src.display_name) : "",
      services: asCount(src.services)
    };
  }

  function serviceList(data) {
    return asRows(data).map(function (row) {
      var src = asObject(row);
      return {
        serviceId: src.service_id || src.id || "",
        code: src.code || "",
        name: src.name || src.code || "Service",
        liveUrl: httpsUrl(src.live_url),
        tier: src.subscription_tier || "",
        healthStatus: src.health_status || "unknown",
        lastCheckAt: src.last_health_check_at || null,
        score: clampScore(src.score),
        scoreBand: src.score_band || (src.score == null ? "" : scoreBand(src.score)),
        scoreState: src.score_state || "",
        paused: isPaused(src),
        uptimeIntervalSeconds: uptimeIntervalSeconds(src)
      };
    }).filter(function (row) { return !!row.serviceId; });
  }

  function incidentList(data) {
    return asRows(data).map(function (row) {
      var src = asObject(row);
      return {
        id: src.incident_id || src.id || "",
        category: src.category || "Monitoring",
        status: src.status || "",
        openedAt: src.opened_at || null,
        updatedAt: src.last_updated_at || null
      };
    }).filter(function (row) { return !!row.id; });
  }

  function journeyList(data) {
    return asRows(data).map(function (row) {
      var src = asObject(row);
      return {
        key: src.journey_key || "",
        name: src.name || src.journey_key || "Journey",
        template: src.template || "",
        critical: src.is_critical === true,
        lastStatus: src.last_status || "",
        lastPassedAt: src.last_passed_at || null,
        passRate: src.pass_rate_30d,
        avgDurationMs: src.avg_duration_ms,
        screenshotRunId: src.latest_screenshot_run_id || ""
      };
    }).filter(function (row) { return !!row.key; });
  }

  function reportList(data) {
    return asRows(data).map(function (row) {
      var src = asObject(row);
      return {
        id: src.report_id || src.id || "",
        periodMonth: src.period_month || "",
        generatedAt: src.generated_at || null,
        sizeBytes: src.size_bytes
      };
    }).filter(function (row) { return !!row.id; });
  }

  function uptimeSeries(data) {
    return asRows(data).map(function (row) {
      var src = asObject(row);
      var checks = asCount(src.checks);
      var healthy = asCount(src.healthy);
      var pct = checks > 0 ? (healthy / checks) * 100 : null;
      return {
        day: src.day || "",
        checks: checks,
        healthy: healthy,
        p95Ms: asNumber(src.p95_ms),
        uptimePct: pct
      };
    });
  }

  function securityRows(security) {
    var src = asObject(security);
    return SECURITY_CHECKS.map(function (item) {
      var value = src[item.key];
      var state = value === true ? "pass" : value === false ? "fail" : "unknown";
      var label = state === "pass" ? "Pass" : state === "fail" ? "Fail" : "Pending initial check";
      return { key: item.key, name: item.label, state: state, label: label };
    });
  }

  function backupView(backup) {
    var src = asObject(backup);
    var included = src.included !== false && src.state !== "not_included";
    return {
      included: included,
      lastSuccessAt: src.last_success_at || null,
      lastSuccessLabel: src.last_success_at ? formatBrisbane(src.last_success_at) : "No successful backup recorded",
      runs30d: asCount(src.runs_30d),
      success30d: asCount(src.success_30d),
      region: "Sydney"
    };
  }

  function restoreDrillAt(row) {
    var src = asObject(row);
    return src.drilled_at || src.created_at || null;
  }

  function restoreDrillTime(row) {
    var at = restoreDrillAt(row);
    var ms = at ? new Date(at).getTime() : NaN;
    return isNaN(ms) ? -Infinity : ms;
  }

  function latestRestoreDrill(rows) {
    var best = null;
    var bestAt = -Infinity;
    asRows(rows).forEach(function (row) {
      var at;
      if (!row || typeof row !== "object") return;
      at = restoreDrillTime(row);
      if (!best || at > bestAt || (at === bestAt && String(row.id || "") > String(best.id || ""))) {
        best = row;
        bestAt = at;
      }
    });
    return best;
  }

  function validTimestamp(value) {
    if (value == null || value === "") return false;
    var d = value instanceof Date ? value : new Date(value);
    return !isNaN(d.getTime());
  }

  function restoreDrillView(rows, options) {
    var opts = asObject(options);
    var latest = opts.unavailable === true ? null : latestRestoreDrill(rows);
    var status = latest ? String(latest.status || "").trim().toLowerCase() : "";
    var checksumOk = !!(latest && latest.checksum_matched === true);
    var at = latest ? restoreDrillAt(latest) : null;
    var dateLabel = at ? formatBrisbane(at) : "";
    var mode = latest ? String(latest.verification_mode || "").trim() : "";
    var isolatedOk = !!(latest && latest.isolated_db_restored === true);
    var pitrAt = latest ? latest.pitr_earliest_recoverable_at : null;
    var pitrOk = !!(latest && latest.pitr_verified === true && validTimestamp(pitrAt));
    var view = {
      kind: "unverified",
      tone: "neutral",
      verified: false,
      label: "Restore Drill: Not yet verified",
      pill: "Restore unverified",
      at: at,
      status: status,
      checksumMatched: checksumOk,
      verificationMode: mode,
      isolatedDbRestored: isolatedOk,
      pitrActive: false,
      pitrLabel: "",
      pitrEarliestRecoverableAt: null
    };
    if (opts.unavailable === true || !latest) return view;
    if (status === "passed" && checksumOk) {
      view.kind = "verified";
      view.tone = "ok";
      view.verified = true;
      if (mode === "isolated_db_restore" && isolatedOk) {
        view.label = "Last Verified Restore (Isolated DB): " + (dateLabel || "-");
        view.pill = "Restore verified";
      } else {
        view.label = "Backup Integrity Verified (SHA-256): " + (dateLabel || "-");
        view.pill = "Integrity verified";
      }
      if (pitrOk) {
        view.pitrActive = true;
        view.pitrEarliestRecoverableAt = pitrAt;
        view.pitrLabel = "Restore to a chosen time: earliest recoverable " + formatBrisbane(pitrAt);
      }
      return view;
    }
    if (status === "failed") {
      view.kind = "failed";
      view.tone = "bad";
      view.label = "Last Restore Drill: Failed (" + (dateLabel || "-") + ")";
      view.pill = "Restore failed";
      return view;
    }
    return view;
  }

  var UPTIME_INTERVAL_DEFAULT = 300;
  var UPTIME_INTERVAL_ENTERPRISE = 60;

  function uptimeIntervalSeconds(row) {
    var src = asObject(row);
    var raw = src.uptime_interval_seconds;
    var n;
    if (raw == null || raw === "") return UPTIME_INTERVAL_DEFAULT;
    n = Number(raw);
    if (!isFinite(n)) return UPTIME_INTERVAL_DEFAULT;
    if (n === UPTIME_INTERVAL_ENTERPRISE) return UPTIME_INTERVAL_ENTERPRISE;
    return UPTIME_INTERVAL_DEFAULT;
  }

  function uptimeCadence(row) {
    var seconds = uptimeIntervalSeconds(row);
    var enterprise = seconds === UPTIME_INTERVAL_ENTERPRISE;
    return {
      seconds: seconds,
      enterprise: enterprise,
      label: enterprise ? "1-min Enterprise checks" : "5-min checks",
      className: enterprise ? "cadence-enterprise" : "cadence-standard"
    };
  }

  function overviewMetrics(overview) {
    var src = asObject(overview);
    var cadence = uptimeCadence(src);
    return {
      uptime: formatPercent(src.uptime_30d != null ? src.uptime_30d : src.uptime_pct),
      p95: formatMs(src.p95_latency_ms != null ? src.p95_latency_ms : (src.p95_ms != null ? src.p95_ms : src.latency_p95_ms)),
      ssl: daysLeftLabel(src.ssl_days_left, src.ssl_expires_at),
      domain: daysLeftLabel(src.domain_days_left, src.domain_expires_at),
      openIncidents: asCount(src.open_incidents != null ? src.open_incidents : src.open_incident_count),
      backup: backupView(src.backup || src.backups),
      security: securityRows(src.security || src.security_headers),
      status: statusPill(src),
      uptimeIntervalSeconds: cadence.seconds,
      uptimeCadenceLabel: cadence.label,
      uptimeCadenceClass: cadence.className
    };
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  return {
    DAY: DAY,
    STORAGE_KEY: STORAGE_KEY,
    REDIRECT: REDIRECT,
    SB_URL: SB_URL,
    OUTAGE_CAP: OUTAGE_CAP,
    PILLAR_ORDER: PILLAR_ORDER,
    PILLAR_LABELS: PILLAR_LABELS,
    CLIENT_RPCS: CLIENT_RPCS,
    formatBrisbane: formatBrisbane,
    formatMonth: formatMonth,
    roundHalfUp: roundHalfUp,
    clampScore: clampScore,
    scoreBand: scoreBand,
    bandLabel: bandLabel,
    bandClass: bandClass,
    capLabels: capLabels,
    hasOutageCap: hasOutageCap,
    applyScoreCap: applyScoreCap,
    displayScore: displayScore,
    scoreView: scoreView,
    isPaused: isPaused,
    pillarStateLabel: pillarStateLabel,
    normalizePillars: normalizePillars,
    statusPill: statusPill,
    formatPercent: formatPercent,
    formatMs: formatMs,
    daysLeftLabel: daysLeftLabel,
    formatBytes: formatBytes,
    httpsUrl: httpsUrl,
    signedFileUrl: signedFileUrl,
    signedUrlFromPayload: signedUrlFromPayload,
    rpcErrorKind: rpcErrorKind,
    notFoundMessage: notFoundMessage,
    noAccessMessage: noAccessMessage,
    staffHintMessage: staffHintMessage,
    validateEmail: validateEmail,
    otpArgs: otpArgs,
    sessionView: sessionView,
    serviceList: serviceList,
    incidentList: incidentList,
    journeyList: journeyList,
    reportList: reportList,
    uptimeSeries: uptimeSeries,
    securityRows: securityRows,
    backupView: backupView,
    restoreDrillAt: restoreDrillAt,
    latestRestoreDrill: latestRestoreDrill,
    restoreDrillView: restoreDrillView,
    overviewMetrics: overviewMetrics,
    uptimeIntervalSeconds: uptimeIntervalSeconds,
    uptimeCadence: uptimeCadence,
    asRows: asRows,
    clearNode: clearNode
  };
});
