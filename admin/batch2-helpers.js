/* Pure helpers for Batch 2 staff UI: monthly reports, on-demand checks,
   sites and tenants, and ticket upgrades. No DOM writes. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.hdBatch2 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var SB_URL = "https://otzizwvltiiaaimjnwzd.supabase.co";
  var SB_KEY = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
  var CHECK_TYPES = ["uptime", "domain_ssl", "broken_links", "performance"];
  var CHECK_LABELS = {
    uptime: "Uptime",
    domain_ssl: "SSL and DNS",
    broken_links: "Broken links",
    performance: "Performance"
  };
  var PRIORITIES = ["low", "normal", "high", "urgent"];
  var TICKET_TYPES = ["login", "orders", "billing", "reports", "medical", "other"];
  var NOTES_MAX = 4000;
  var INTERNAL_NOTE_MAX = 4000;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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

  function asRows(value) {
    if (Array.isArray(value)) return value.filter(function (row) { return row && typeof row === "object"; });
    if (value && typeof value === "object") {
      if (Array.isArray(value.rows)) return asRows(value.rows);
      if (Array.isArray(value.items)) return asRows(value.items);
      if (Array.isArray(value.reports)) return asRows(value.reports);
      if (Array.isArray(value.checks)) return asRows(value.checks);
      if (Array.isArray(value.runs)) return asRows(value.runs);
    }
    return [];
  }

  function asString(value) {
    return value == null ? "" : String(value).trim();
  }

  function asBool(value) {
    return value === true;
  }

  function formatBrisbane(value) {
    if (value == null || value === "") return "-";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return brisbaneFmt.format(d);
  }

  function formatMonth(value) {
    if (value == null || value === "") return "-";
    var raw = String(value);
    var d = /^\d{4}-\d{2}/.test(raw) ? new Date(raw.slice(0, 10) + "T00:00:00+10:00") : new Date(raw);
    if (isNaN(d.getTime())) return "-";
    return monthFmt.format(d);
  }

  function periodMonthValue(value) {
    var raw = asString(value);
    if (/^\d{4}-\d{2}$/.test(raw)) return raw + "-01";
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw.slice(0, 8) + "01";
    return "";
  }

  function currentPeriodMonth(now) {
    var d = now instanceof Date ? now : new Date(now || Date.now());
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Australia/Brisbane",
      year: "numeric",
      month: "2-digit"
    }).formatToParts(d);
    var year = "";
    var month = "";
    parts.forEach(function (part) {
      if (part.type === "year") year = part.value;
      if (part.type === "month") month = part.value;
    });
    return year && month ? year + "-" + month : "";
  }

  function httpsUrl(value) {
    var raw = asString(value);
    if (!raw) return "";
    try {
      var parsed = new URL(raw);
      if (parsed.protocol !== "https:") return "";
      return parsed.toString();
    } catch (err) {
      return "";
    }
  }

  function signedFileUrl(base, value) {
    var url = httpsUrl(value);
    var origin = String(base || SB_URL).replace(/\/+$/, "");
    if (!url) return "";
    try {
      var parsed = new URL(url);
      var allowed = new URL(origin);
      if (parsed.origin !== allowed.origin) return "";
      if (parsed.pathname.indexOf("/storage/v1/") !== 0 && parsed.pathname.indexOf("/functions/v1/") !== 0) return "";
      return url;
    } catch (err) {
      return "";
    }
  }

  function signedUrlFromPayload(payload, base) {
    var src = asObject(payload);
    return signedFileUrl(base || SB_URL, src.url || src.signedUrl || src.signed_url || src.download_url || "");
  }

  function functionUrl(name) {
    return SB_URL.replace(/\/+$/, "") + "/functions/v1/" + String(name || "");
  }

  function listMonthlyReportsArgs(serviceId, limit) {
    var n = Number(limit);
    if (!isFinite(n) || n < 1) n = 50;
    if (n > 100) n = 100;
    return { p_service_id: serviceId || null, p_limit: n };
  }

  function monthlyReportRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id || src.report_id),
      serviceId: asString(src.service_id),
      serviceName: asString(src.service_name || src.name),
      periodMonth: asString(src.period_month),
      notes: src.staff_summary_notes == null ? "" : String(src.staff_summary_notes),
      clientVisible: src.client_visible === true,
      generatedAt: src.generated_at || "",
      sizeBytes: src.size_bytes,
      sha256: asString(src.sha256)
    };
  }

  function monthlyReportList(value) {
    return asRows(value).map(monthlyReportRow).filter(function (row) { return row.id; });
  }

  function generateReportBody(serviceId, periodMonth) {
    return {
      action: "generate",
      service_id: asString(serviceId),
      period_month: periodMonthValue(periodMonth)
    };
  }

  function downloadReportBody(reportId) {
    return { action: "download_url", report_id: asString(reportId) };
  }

  function parseRecipientEmails(value) {
    var raw = Array.isArray(value) ? value.join(",") : String(value == null ? "" : value);
    var seen = {};
    var out = [];
    raw.split(/[\s,;]+/).forEach(function (part) {
      var email = part.trim().toLowerCase();
      if (!email || seen[email]) return;
      if (!EMAIL_RE.test(email)) return;
      seen[email] = true;
      out.push(email);
    });
    return out;
  }

  function emailClientsBody(reportId, emails) {
    return {
      action: "email_clients",
      report_id: asString(reportId),
      recipient_emails: parseRecipientEmails(emails)
    };
  }

  function emailClientsStatus(payload) {
    var src = asObject(payload);
    if (src.email_sent === false) {
      return {
        ok: false,
        sent: false,
        message: asString(src.message) || "The report was not emailed. Email delivery is not configured, or the send failed."
      };
    }
    if (src.ok === false) {
      return { ok: false, sent: false, message: asString(src.message || src.error) || "Could not email the report." };
    }
    return { ok: true, sent: src.email_sent !== false, message: asString(src.message) || "Report emailed to the selected clients." };
  }

  function notesValue(value) {
    var text = value == null ? "" : String(value);
    if (text.length > NOTES_MAX) return { ok: false, error: "Notes must be 4000 characters or fewer.", notes: text.slice(0, NOTES_MAX) };
    return { ok: true, error: "", notes: text };
  }

  function checkTypeOk(value) {
    return CHECK_TYPES.indexOf(asString(value)) >= 0;
  }

  function runCheckBody(serviceId, checkType) {
    return { service_id: asString(serviceId), check_type: asString(checkType) };
  }

  function runCheckStatus(payload) {
    var src = asObject(payload);
    var unconfigured = src.unconfigured === true || src.status === "unconfigured" || src.error === "unconfigured" || src.error_code === "unconfigured";
    if (unconfigured) {
      return {
        ok: false,
        unconfigured: true,
        message: asString(src.warning || src.message) || "This check is not configured yet. Set GOOGLE_PAGESPEED_API_KEY or the matching worker secret, then try again."
      };
    }
    if (src.ok === false) {
      return { ok: false, unconfigured: false, message: asString(src.message || src.error || src.warning) || "Could not run that check." };
    }
    return { ok: true, unconfigured: false, message: asString(src.message) || "Check finished." };
  }

  function boolLabel(value) {
    if (value === true) return "Pass";
    if (value === false) return "Fail";
    return "Unknown";
  }

  function domainCheckRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      checkedAt: src.checked_at || "",
      sslExpiresAt: src.ssl_expires_at || "",
      domainExpiresAt: src.domain_expires_at || "",
      spfOk: src.spf_ok,
      dmarcOk: src.dmarc_ok,
      caaOk: src.caa_ok,
      hstsOk: src.hsts_ok,
      cspOk: src.csp_ok,
      contentTypeOptionsOk: src.content_type_options_ok,
      referrerPolicyOk: src.referrer_policy_ok,
      frameProtectionOk: src.frame_protection_ok,
      source: asString(src.source)
    };
  }

  function domainCheckList(value) {
    return asRows(value).map(domainCheckRow);
  }

  function brokenLinkFinding(row) {
    var src = asObject(row);
    return {
      url: asString(src.url || src.href),
      reason: asString(src.reason || src.error || src.status_text),
      status: src.status == null ? "" : String(src.status)
    };
  }

  function brokenLinkRunRow(row) {
    var src = asObject(row);
    var findings = Array.isArray(src.findings) ? src.findings.map(brokenLinkFinding) : [];
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      status: asString(src.status) || "unknown",
      discovered: Number(src.links_discovered) || 0,
      checked: Number(src.links_checked) || 0,
      broken: Number(src.links_broken) || 0,
      findings: findings,
      errorMessage: asString(src.error_message),
      startedAt: src.started_at || src.created_at || "",
      completedAt: src.completed_at || ""
    };
  }

  function brokenLinkRunList(value) {
    return asRows(value).map(brokenLinkRunRow);
  }

  function performanceRunRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      status: asString(src.status) || "unknown",
      errorCode: asString(src.error_code),
      mobileScore: src.mobile_score,
      desktopScore: src.desktop_score,
      mobileLcp: src.mobile_lcp_ms,
      desktopLcp: src.desktop_lcp_ms,
      mobileInp: src.mobile_inp_ms,
      desktopInp: src.desktop_inp_ms,
      mobileCls: src.mobile_cls,
      desktopCls: src.desktop_cls,
      startedAt: src.started_at || src.created_at || "",
      completedAt: src.completed_at || ""
    };
  }

  function performanceRunList(value) {
    return asRows(value).map(performanceRunRow);
  }

  function performanceEmptyState(rows, unconfigured) {
    if (unconfigured) {
      return "Performance checks are not configured. GOOGLE_PAGESPEED_API_KEY is not set, so no scores are shown.";
    }
    if (!rows || !rows.length) return "No performance runs recorded yet.";
    return "";
  }

  function scoreLabel(value) {
    if (value == null || value === "") return "-";
    var n = Number(value);
    return isFinite(n) ? String(n) : "-";
  }

  function msLabel(value) {
    if (value == null || value === "") return "-";
    var n = Number(value);
    return isFinite(n) ? Math.round(n) + " ms" : "-";
  }

  function clsLabel(value) {
    if (value == null || value === "") return "-";
    var n = Number(value);
    return isFinite(n) ? String(n) : "-";
  }

  function splitList(value) {
    if (Array.isArray(value)) {
      return value.map(function (item) { return asString(item); }).filter(Boolean);
    }
    return String(value == null ? "" : value).split(/[\n,;]+/).map(function (item) { return item.trim(); }).filter(Boolean);
  }

  function sitesAndTenantsView(payload) {
    var src = asObject(payload);
    var tenants = asRows(src.tenants || (Array.isArray(payload) ? payload.filter(function (row) { return row && row.slug && !row.code; }) : []));
    var sites = asRows(src.sites || (Array.isArray(payload) ? payload.filter(function (row) { return row && row.code; }) : []));
    if (!tenants.length && Array.isArray(src.rows)) {
      tenants = asRows(src.rows).filter(function (row) { return row.slug && !row.code; });
      sites = asRows(src.rows).filter(function (row) { return row.code; });
    }
    return {
      tenants: tenants.map(function (row) {
        return {
          id: asString(row.id),
          name: asString(row.name),
          slug: asString(row.slug),
          status: asString(row.status) || "active"
        };
      }),
      sites: sites.map(function (row) {
        return {
          id: asString(row.id),
          tenantId: asString(row.tenant_id),
          code: asString(row.code),
          name: asString(row.name),
          ownerBot: asString(row.owner_bot),
          aliases: splitList(row.aliases),
          notifyEmails: splitList(row.notify_emails),
          isHealthcare: row.is_healthcare === true,
          attachmentsEnabled: row.attachments_enabled !== false,
          matchable: row.matchable === true
        };
      })
    };
  }

  function upsertTenantArgs(input) {
    var src = asObject(input);
    var name = asString(src.name);
    var slug = asString(src.slug).toLowerCase();
    var status = asString(src.status) || "active";
    if (!name) return { ok: false, error: "Enter a tenant name." };
    if (name.length > 120) return { ok: false, error: "Tenant name must be 120 characters or fewer." };
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 2 || slug.length > 61) {
      return { ok: false, error: "Use a lowercase slug with letters, numbers and single hyphens." };
    }
    if (status !== "active" && status !== "suspended") return { ok: false, error: "Choose active or suspended." };
    return {
      ok: true,
      args: {
        p_id: src.id || null,
        p_name: name,
        p_slug: slug,
        p_status: status
      }
    };
  }

  function upsertSiteArgs(input) {
    var src = asObject(input);
    var code = asString(src.code).toUpperCase();
    var name = asString(src.name);
    if (!src.tenantId && !src.tenant_id) return { ok: false, error: "Choose a tenant." };
    if (!/^[A-Z0-9_]{2,40}$/.test(code)) return { ok: false, error: "Use a site code with 2 to 40 letters, numbers or underscores." };
    if (!name) return { ok: false, error: "Enter a site name." };
    if (name.length > 120) return { ok: false, error: "Site name must be 120 characters or fewer." };
    return {
      ok: true,
      args: {
        p_id: src.id || null,
        p_tenant_id: src.tenantId || src.tenant_id,
        p_code: code,
        p_name: name,
        p_owner_bot: asString(src.ownerBot || src.owner_bot) || null,
        p_aliases: splitList(src.aliases),
        p_notify_emails: splitList(src.notifyEmails || src.notify_emails),
        p_is_healthcare: src.isHealthcare === true || src.is_healthcare === true,
        p_attachments_enabled: src.attachmentsEnabled !== false && src.attachments_enabled !== false,
        p_matchable: src.matchable === true
      }
    };
  }

  function createTicketArgs(input) {
    var src = asObject(input);
    var subject = asString(src.subject);
    var body = asString(src.body);
    var email = asString(src.requesterEmail || src.requester_email).toLowerCase();
    var type = asString(src.type) || "other";
    var priority = asString(src.priority) || "normal";
    if (!src.siteId && !src.site_id) return { ok: false, error: "Choose a site." };
    if (!subject) return { ok: false, error: "Enter a subject." };
    if (!body) return { ok: false, error: "Enter the ticket details." };
    if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid requester email." };
    if (TICKET_TYPES.indexOf(type) < 0) return { ok: false, error: "Choose a ticket type." };
    if (PRIORITIES.indexOf(priority) < 0) return { ok: false, error: "Choose a priority." };
    return {
      ok: true,
      args: {
        p_site_id: src.siteId || src.site_id,
        p_subject: subject,
        p_body: body,
        p_requester_name: asString(src.requesterName || src.requester_name) || null,
        p_requester_email: email,
        p_type: type,
        p_priority: priority,
        p_assigned_to: src.assignedTo || src.assigned_to || null
      }
    };
  }

  function internalNoteBody(value) {
    var text = asString(value);
    if (!text) return { ok: false, error: "Write an internal note first.", body: "" };
    if (text.length > INTERNAL_NOTE_MAX) return { ok: false, error: "Internal notes must be 4000 characters or fewer.", body: text };
    return { ok: true, error: "", body: text };
  }

  function priorityOk(value) {
    return PRIORITIES.indexOf(asString(value)) >= 0;
  }

  function slaView(ticket, now) {
    var src = asObject(ticket);
    var stamp = now == null ? Date.now() : (now instanceof Date ? now.getTime() : Number(now));
    var first = src.sla_first_response_due_at || src.slaFirstResponseDueAt || "";
    var resolution = src.sla_resolution_due_at || src.slaResolutionDueAt || "";
    function one(label, due) {
      if (!due) return { label: label, due: "", text: label + ": not set", breached: false, remainingMs: null };
      var t = new Date(due).getTime();
      if (isNaN(t)) return { label: label, due: "", text: label + ": not set", breached: false, remainingMs: null };
      var remaining = t - stamp;
      var breached = remaining < 0;
      var abs = Math.abs(remaining);
      var hours = Math.floor(abs / 3600000);
      var mins = Math.floor((abs % 3600000) / 60000);
      var span = hours > 0 ? hours + " h " + mins + " min" : mins + " min";
      return {
        label: label,
        due: due,
        remainingMs: remaining,
        breached: breached,
        text: breached ? label + " breached by " + span : label + " due in " + span
      };
    }
    var firstView = one("First response", first);
    var resolutionView = one("Resolution", resolution);
    return {
      first: firstView,
      resolution: resolutionView,
      breached: firstView.breached || resolutionView.breached,
      badge: (firstView.breached || resolutionView.breached) ? "SLA breach" : (first || resolution ? "SLA on track" : "SLA not set")
    };
  }

  function mergeConfirmText(sourceNumber, targetNumber) {
    return "Merge " + (sourceNumber || "this ticket") + " into " + (targetNumber || "the target ticket") + "? This records an audit note linking the tickets. This cannot be undone from this screen.";
  }

  function mergeArgs(sourceId, targetId, reason) {
    var source = asString(sourceId);
    var target = asString(targetId);
    var note = asString(reason);
    if (!source || !target) return { ok: false, error: "Choose a target ticket." };
    if (source === target) return { ok: false, error: "Choose a different ticket to merge into." };
    if (!note) return { ok: false, error: "Enter a merge reason." };
    return {
      ok: true,
      args: {
        p_source_ticket_id: source,
        p_target_ticket_id: target,
        p_reason: note
      }
    };
  }

  function emailReplyArgs(ticketId, body, attachmentIds) {
    var ids = Array.isArray(attachmentIds) ? attachmentIds.filter(Boolean) : [];
    var payload = { ticket_id: ticketId, body: body };
    if (ids.length) payload.attachment_ids = ids;
    return payload;
  }

  function rpcMissing(error) {
    var blob = "";
    if (!error) return false;
    if (typeof error === "string") blob = error;
    else blob = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" ");
    var lower = String(blob).toLowerCase();
    return lower.indexOf("could not find the function") >= 0 || lower.indexOf("pgrst202") >= 0 || lower.indexOf("42883") >= 0 || lower.indexOf("unknown rpc") >= 0;
  }

  function honestError(error, fallback) {
    if (rpcMissing(error)) return "This action is not available on the backend yet.";
    if (error && error.message) return String(error.message);
    return fallback || "Something went wrong.";
  }

  return {
    SB_URL: SB_URL,
    SB_KEY: SB_KEY,
    CHECK_TYPES: CHECK_TYPES,
    CHECK_LABELS: CHECK_LABELS,
    PRIORITIES: PRIORITIES,
    TICKET_TYPES: TICKET_TYPES,
    NOTES_MAX: NOTES_MAX,
    asRows: asRows,
    formatBrisbane: formatBrisbane,
    formatMonth: formatMonth,
    periodMonthValue: periodMonthValue,
    currentPeriodMonth: currentPeriodMonth,
    signedFileUrl: signedFileUrl,
    signedUrlFromPayload: signedUrlFromPayload,
    functionUrl: functionUrl,
    listMonthlyReportsArgs: listMonthlyReportsArgs,
    monthlyReportList: monthlyReportList,
    generateReportBody: generateReportBody,
    downloadReportBody: downloadReportBody,
    parseRecipientEmails: parseRecipientEmails,
    emailClientsBody: emailClientsBody,
    emailClientsStatus: emailClientsStatus,
    notesValue: notesValue,
    checkTypeOk: checkTypeOk,
    runCheckBody: runCheckBody,
    runCheckStatus: runCheckStatus,
    boolLabel: boolLabel,
    domainCheckList: domainCheckList,
    brokenLinkRunList: brokenLinkRunList,
    performanceRunList: performanceRunList,
    performanceEmptyState: performanceEmptyState,
    scoreLabel: scoreLabel,
    msLabel: msLabel,
    clsLabel: clsLabel,
    splitList: splitList,
    sitesAndTenantsView: sitesAndTenantsView,
    upsertTenantArgs: upsertTenantArgs,
    upsertSiteArgs: upsertSiteArgs,
    createTicketArgs: createTicketArgs,
    internalNoteBody: internalNoteBody,
    priorityOk: priorityOk,
    slaView: slaView,
    mergeConfirmText: mergeConfirmText,
    mergeArgs: mergeArgs,
    emailReplyArgs: emailReplyArgs,
    rpcMissing: rpcMissing,
    honestError: honestError
  };
});
