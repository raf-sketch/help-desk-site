/* Pure helpers for Batch 3 staff UI: incidents, maintenance windows,
   visual regression, backups, restore requests, plans and white-label.
   No DOM writes. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.hdBatch3 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var SB_URL = "https://otzizwvltiiaaimjnwzd.supabase.co";
  var SB_KEY = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
  var INCIDENT_SEVERITIES = ["minor", "major", "critical"];
  var INCIDENT_STATUSES = ["investigating", "identified", "monitoring", "resolved"];
  var BACKUP_TARGET_TYPES = ["database", "storage", "full_site", "config"];
  var DRILL_STATUSES = ["passed", "failed"];
  var RESTORE_STATUSES = ["pending", "approved", "in_progress", "completed", "declined"];
  var PLAN_TIERS = ["essential", "business", "growth", "enterprise"];
  var BILLING_MODES = ["manual_invoice", "complimentary", "internal", "reseller"];
  var COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  var TITLE_MAX = 160;
  var SUMMARY_MAX = 4000;
  var NOTE_MAX = 2000;
  var NAME_MAX = 120;
  var URL_MAX = 500;
  var POINT_MAX = 120;
  var REASON_MAX = 2000;
  var brisbaneFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asRows(value) {
    if (Array.isArray(value)) return value.filter(function (row) { return row && typeof row === "object"; });
    if (value && typeof value === "object") {
      if (Array.isArray(value.rows)) return asRows(value.rows);
      if (Array.isArray(value.items)) return asRows(value.items);
      if (Array.isArray(value.incidents)) return asRows(value.incidents);
      if (Array.isArray(value.windows)) return asRows(value.windows);
      if (Array.isArray(value.pages)) return asRows(value.pages);
      if (Array.isArray(value.runs)) return asRows(value.runs);
      if (Array.isArray(value.targets)) return asRows(value.targets);
      if (Array.isArray(value.requests)) return asRows(value.requests);
      if (Array.isArray(value.assignments)) return asRows(value.assignments);
      if (Array.isArray(value.tenants)) return asRows(value.tenants);
    }
    return [];
  }

  function asString(value) {
    return value == null ? "" : String(value).trim();
  }

  function asBool(value) {
    return value === true;
  }

  function asNumber(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function formatBrisbane(value) {
    if (value == null || value === "") return "-";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return brisbaneFmt.format(d);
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

  function pinnedStorageUrl(value, base) {
    var raw = asString(value);
    var origin = String(base || SB_URL).replace(/\/+$/, "");
    var prefix = origin + "/storage/v1/";
    if (!raw || raw.indexOf(prefix) !== 0) return "";
    return raw;
  }

  function signedUrlFromPayload(payload, base) {
    var src = asObject(payload);
    return pinnedStorageUrl(src.url || src.signedUrl || src.signed_url || src.download_url || "", base || SB_URL);
  }

  function functionUrl(name) {
    return SB_URL.replace(/\/+$/, "") + "/functions/v1/" + String(name || "");
  }

  function hexColor(value) {
    var raw = asString(value);
    if (!raw) return "";
    return COLOR_RE.test(raw) ? raw : "";
  }

  function logoUrl(value) {
    var raw = asString(value);
    if (!raw) return "";
    return httpsUrl(raw);
  }

  function s3Badge(configured) {
    return configured === true ? "Configured" : "Ready for Sydney S3";
  }

  function s3StatusCopy(configured) {
    if (configured === true) {
      return "Sydney S3 (ap-southeast-2) is configured for this target.";
    }
    return "Sydney S3 (ap-southeast-2) is ready to connect. Live S3 backups are not active yet.";
  }

  function incidentSeverityOk(value) {
    return INCIDENT_SEVERITIES.indexOf(asString(value)) >= 0;
  }

  function incidentStatusOk(value) {
    return INCIDENT_STATUSES.indexOf(asString(value)) >= 0;
  }

  function listIncidentsArgs(serviceId, status, limit) {
    var n = asNumber(limit, 50);
    if (n < 1) n = 50;
    if (n > 100) n = 100;
    return {
      p_service_id: serviceId || null,
      p_status: status || null,
      p_limit: n
    };
  }

  function incidentRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      serviceCode: asString(src.service_code),
      serviceName: asString(src.service_name),
      title: asString(src.title) || "Incident",
      summary: src.summary == null ? "" : String(src.summary),
      severity: incidentSeverityOk(src.severity) ? asString(src.severity) : "minor",
      status: incidentStatusOk(src.status) ? asString(src.status) : "investigating",
      isPublic: src.is_public === true,
      startedAt: asString(src.started_at),
      resolvedAt: asString(src.resolved_at),
      createdByEmail: asString(src.created_by_email),
      updatedAt: asString(src.updated_at)
    };
  }

  function incidentList(value) {
    return asRows(value).map(incidentRow);
  }

  function upsertIncidentArgs(input) {
    var src = asObject(input);
    var title = asString(src.title);
    var summary = src.summary == null ? "" : String(src.summary).trim();
    var severity = asString(src.severity) || "minor";
    var status = asString(src.status) || "investigating";
    if (!asString(src.serviceId) && !asString(src.service_id)) {
      return { ok: false, error: "Choose a service." };
    }
    if (!title) return { ok: false, error: "Enter an incident title." };
    if (title.length > TITLE_MAX) return { ok: false, error: "Incident title is too long." };
    if (!summary) return { ok: false, error: "Enter an incident summary." };
    if (summary.length > SUMMARY_MAX) return { ok: false, error: "Incident summary must be 4000 characters or fewer." };
    if (!incidentSeverityOk(severity)) return { ok: false, error: "Choose a valid severity." };
    if (!incidentStatusOk(status)) return { ok: false, error: "Choose a valid incident status." };
    return {
      ok: true,
      args: {
        p_id: asString(src.id) || null,
        p_service_id: asString(src.serviceId || src.service_id),
        p_title: title,
        p_summary: summary,
        p_severity: severity,
        p_status: status,
        p_is_public: src.isPublic === true || src.is_public === true,
        p_update_note: asString(src.updateNote || src.update_note) || null
      }
    };
  }

  function notifyIncidentBody(incidentId, message) {
    var id = asString(incidentId);
    var text = asString(message);
    if (!id) return { ok: false, error: "Choose an incident to notify." };
    if (!text) return { ok: false, error: "Enter a client notification message." };
    if (text.length > NOTE_MAX) return { ok: false, error: "Notification message is too long." };
    return { ok: true, body: { incident_id: id, message: text } };
  }

  function notifyIncidentStatus(payload) {
    var src = asObject(payload);
    var mode = asString(src.mode);
    var sent = asNumber(src.sent_count, 0);
    var skipped = asNumber(src.skipped_count, 0);
    if (mode === "unconfigured") {
      return {
        ok: false,
        unconfigured: true,
        message: "Client incident email is not configured. No messages were sent."
      };
    }
    if (src.ok === true || mode === "sent") {
      return {
        ok: true,
        unconfigured: false,
        message: "Notified " + sent + " client" + (sent === 1 ? "" : "s") + (skipped ? (". Skipped " + skipped + ".") : ".")
      };
    }
    return { ok: false, unconfigured: false, message: "Could not notify clients." };
  }

  function listMaintenanceArgs(serviceId, activeOnly) {
    return { p_service_id: serviceId || null, p_active_only: activeOnly === true };
  }

  function maintenanceRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      serviceCode: asString(src.service_code),
      serviceName: asString(src.service_name),
      title: asString(src.title) || "Maintenance",
      startsAt: asString(src.starts_at),
      endsAt: asString(src.ends_at),
      suppressAlerts: src.suppress_alerts === true,
      notes: src.notes == null ? "" : String(src.notes)
    };
  }

  function maintenanceList(value) {
    return asRows(value).map(maintenanceRow);
  }

  function toIso(value) {
    var raw = asString(value);
    if (!raw) return "";
    var d = new Date(raw);
    if (isNaN(d.getTime())) return "";
    return d.toISOString();
  }

  function upsertMaintenanceArgs(input) {
    var src = asObject(input);
    var title = asString(src.title);
    var starts = toIso(src.startsAt || src.starts_at);
    var ends = toIso(src.endsAt || src.ends_at);
    if (!asString(src.serviceId) && !asString(src.service_id)) {
      return { ok: false, error: "Choose a service." };
    }
    if (!title) return { ok: false, error: "Enter a maintenance title." };
    if (title.length > TITLE_MAX) return { ok: false, error: "Maintenance title is too long." };
    if (!starts || !ends) return { ok: false, error: "Enter a start and end time." };
    if (!(Date.parse(ends) > Date.parse(starts))) {
      return { ok: false, error: "Maintenance must end after it starts." };
    }
    return {
      ok: true,
      args: {
        p_id: asString(src.id) || null,
        p_service_id: asString(src.serviceId || src.service_id),
        p_title: title,
        p_starts_at: starts,
        p_ends_at: ends,
        p_suppress_alerts: src.suppressAlerts === true || src.suppress_alerts === true,
        p_notes: src.notes == null ? "" : String(src.notes)
      }
    };
  }

  function listVisualPagesArgs(serviceId) {
    return { p_service_id: serviceId || null };
  }

  function visualPageRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      serviceCode: asString(src.service_code),
      serviceName: asString(src.service_name),
      name: asString(src.name) || "Watched page",
      url: asString(src.url),
      viewportWidth: asNumber(src.viewport_width, 1280),
      viewportHeight: asNumber(src.viewport_height, 800),
      diffThresholdPct: asNumber(src.diff_threshold_pct, 0),
      active: src.active !== false,
      baselineStoragePath: asString(src.baseline_storage_path),
      lastRunStatus: asString(src.last_run_status),
      lastDiffPct: src.last_diff_pct == null || src.last_diff_pct === "" ? null : asNumber(src.last_diff_pct, null),
      lastRunAt: asString(src.last_run_at)
    };
  }

  function visualPageList(value) {
    return asRows(value).map(visualPageRow);
  }

  function viewportOk(value) {
    var n = Number(value);
    return isFinite(n) && n >= 320 && n <= 3840 && Math.floor(n) === n;
  }

  function thresholdOk(value) {
    var n = Number(value);
    return isFinite(n) && n >= 0 && n <= 100;
  }

  function upsertVisualPageArgs(input) {
    var src = asObject(input);
    var name = asString(src.name);
    var url = httpsUrl(src.url);
    var width = Number(src.viewportWidth != null ? src.viewportWidth : src.viewport_width);
    var height = Number(src.viewportHeight != null ? src.viewportHeight : src.viewport_height);
    var threshold = Number(src.diffThresholdPct != null ? src.diffThresholdPct : src.diff_threshold_pct);
    if (!asString(src.serviceId) && !asString(src.service_id)) {
      return { ok: false, error: "Choose a service." };
    }
    if (!name) return { ok: false, error: "Enter a page name." };
    if (name.length > NAME_MAX) return { ok: false, error: "Page name is too long." };
    if (!url) return { ok: false, error: "Enter an https:// page URL." };
    if (url.length > URL_MAX) return { ok: false, error: "Page URL is too long." };
    if (!viewportOk(width) || !viewportOk(height)) {
      return { ok: false, error: "Viewport width and height must be whole numbers from 320 to 3840." };
    }
    if (!thresholdOk(threshold)) return { ok: false, error: "Diff threshold must be between 0 and 100." };
    return {
      ok: true,
      args: {
        p_id: asString(src.id) || null,
        p_service_id: asString(src.serviceId || src.service_id),
        p_name: name,
        p_url: url,
        p_viewport_width: width,
        p_viewport_height: height,
        p_diff_threshold_pct: threshold,
        p_active: src.active !== false
      }
    };
  }

  function listVisualRunsArgs(pageId, limit) {
    var n = asNumber(limit, 20);
    if (n < 1) n = 20;
    if (n > 100) n = 100;
    return { p_page_id: pageId || null, p_limit: n };
  }

  function visualRunRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id || src.run_id),
      pageId: asString(src.page_id),
      status: asString(src.status) || "unknown",
      diffPct: src.diff_pct == null || src.diff_pct === "" ? null : asNumber(src.diff_pct, null),
      createdAt: asString(src.created_at || src.run_at),
      baselinePath: asString(src.baseline_storage_path),
      currentPath: asString(src.current_storage_path),
      diffPath: asString(src.diff_storage_path)
    };
  }

  function visualRunList(value) {
    return asRows(value).map(visualRunRow);
  }

  function visualEvidenceBody(runId, kind) {
    var id = asString(runId);
    var which = asString(kind);
    if (!id) return { ok: false, error: "Choose a visual regression run." };
    if (which !== "baseline" && which !== "current" && which !== "diff") {
      return { ok: false, error: "Choose baseline, current or diff." };
    }
    return { ok: true, body: { run_id: id, kind: which } };
  }

  function backupTargetTypeOk(value) {
    return BACKUP_TARGET_TYPES.indexOf(asString(value)) >= 0;
  }

  function listBackupTargetsArgs(serviceId) {
    return { p_service_id: serviceId || null };
  }

  function backupTargetRow(row) {
    var src = asObject(row);
    var configured = src.s3_configured === true;
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      serviceCode: asString(src.service_code),
      serviceName: asString(src.service_name),
      targetType: backupTargetTypeOk(src.target_type) ? asString(src.target_type) : asString(src.target_type),
      scheduleLabel: asString(src.schedule_label),
      retentionDays: asNumber(src.retention_days, 0),
      storageRegion: asString(src.storage_region) || "ap-southeast-2",
      enabled: src.enabled !== false,
      s3Configured: configured,
      s3Badge: s3Badge(configured),
      s3Copy: s3StatusCopy(configured)
    };
  }

  function backupTargetList(value) {
    return asRows(value).map(backupTargetRow);
  }

  function retentionOk(value) {
    var n = Number(value);
    return isFinite(n) && n >= 1 && n <= 3650 && Math.floor(n) === n;
  }

  function upsertBackupTargetArgs(input) {
    var src = asObject(input);
    var type = asString(src.targetType || src.target_type);
    var schedule = asString(src.scheduleLabel || src.schedule_label);
    var retention = Number(src.retentionDays != null ? src.retentionDays : src.retention_days);
    if (!asString(src.serviceId) && !asString(src.service_id)) {
      return { ok: false, error: "Choose a service." };
    }
    if (!backupTargetTypeOk(type)) return { ok: false, error: "Choose a valid backup target type." };
    if (!schedule) return { ok: false, error: "Enter a backup schedule label." };
    if (!retentionOk(retention)) return { ok: false, error: "Retention must be a whole number of days from 1 to 3650." };
    return {
      ok: true,
      args: {
        p_id: asString(src.id) || null,
        p_service_id: asString(src.serviceId || src.service_id),
        p_target_type: type,
        p_schedule_label: schedule,
        p_retention_days: retention,
        p_storage_region: asString(src.storageRegion || src.storage_region) || "ap-southeast-2",
        p_enabled: src.enabled !== false
      }
    };
  }

  function listBackupRunsArgs(targetId, serviceId, limit) {
    var n = asNumber(limit, 50);
    if (n < 1) n = 50;
    if (n > 100) n = 100;
    return { p_target_id: targetId || null, p_service_id: serviceId || null, p_limit: n };
  }

  function backupRunRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      targetId: asString(src.target_id),
      serviceId: asString(src.service_id),
      status: asString(src.status) || "unknown",
      startedAt: asString(src.started_at || src.created_at),
      finishedAt: asString(src.finished_at),
      sizeBytes: src.size_bytes == null ? null : asNumber(src.size_bytes, null),
      notes: src.notes == null ? "" : String(src.notes)
    };
  }

  function backupRunList(value) {
    return asRows(value).map(backupRunRow);
  }

  function logBackupDrillArgs(input) {
    var src = asObject(input);
    var status = asString(src.status);
    if (!asString(src.targetId || src.target_id)) return { ok: false, error: "Choose a backup target." };
    if (DRILL_STATUSES.indexOf(status) < 0) return { ok: false, error: "Drill status must be passed or failed." };
    var size = src.sizeBytes != null ? src.sizeBytes : src.size_bytes;
    var bytes = size == null || size === "" ? null : Number(size);
    if (bytes != null && (!isFinite(bytes) || bytes < 0)) return { ok: false, error: "Enter a valid backup size in bytes." };
    return {
      ok: true,
      args: {
        p_target_id: asString(src.targetId || src.target_id),
        p_status: status,
        p_notes: src.notes == null ? "" : String(src.notes),
        p_size_bytes: bytes
      }
    };
  }

  function restoreStatusOk(value) {
    return RESTORE_STATUSES.indexOf(asString(value)) >= 0;
  }

  function listRestoreRequestsArgs(status, limit) {
    var n = asNumber(limit, 50);
    if (n < 1) n = 50;
    if (n > 100) n = 100;
    return { p_status: status || null, p_limit: n };
  }

  function restoreRequestRow(row) {
    var src = asObject(row);
    return {
      id: asString(src.id),
      serviceId: asString(src.service_id),
      serviceName: asString(src.service_name),
      targetType: asString(src.target_type),
      pointInTimeLabel: asString(src.point_in_time_label),
      reason: src.reason == null ? "" : String(src.reason),
      status: restoreStatusOk(src.status) ? asString(src.status) : asString(src.status) || "pending",
      staffNotes: src.staff_notes == null ? "" : String(src.staff_notes),
      createdAt: asString(src.created_at),
      updatedAt: asString(src.updated_at)
    };
  }

  function restoreRequestList(value) {
    return asRows(value).map(restoreRequestRow);
  }

  function updateRestoreRequestArgs(input) {
    var src = asObject(input);
    var status = asString(src.status);
    if (!asString(src.id)) return { ok: false, error: "Choose a restore request." };
    if (!restoreStatusOk(status)) return { ok: false, error: "Choose a valid restore request status." };
    return {
      ok: true,
      args: {
        p_id: asString(src.id),
        p_status: status,
        p_staff_notes: src.staffNotes != null ? String(src.staffNotes) : (src.staff_notes == null ? "" : String(src.staff_notes))
      }
    };
  }

  function planTierOk(value) {
    return PLAN_TIERS.indexOf(asString(value)) >= 0;
  }

  function billingModeOk(value) {
    return BILLING_MODES.indexOf(asString(value)) >= 0;
  }

  function planCodeValue(row) {
    var src = asObject(row);
    if (Object.prototype.hasOwnProperty.call(src, "plan_code")) return asString(src.plan_code);
    if (Object.prototype.hasOwnProperty.call(src, "planCode")) return asString(src.planCode);
    return null;
  }

  function planAssignmentUnassigned(row, assignedIds) {
    var src = asObject(row);
    var serviceId = asString(src.service_id || src.serviceId || src.id);
    var mode = asString(src.billing_mode != null ? src.billing_mode : src.billingMode).toLowerCase();
    var planCode = planCodeValue(src);
    if (src.assigned === false || src.has_assignment === false || src.hasAssignment === false) return true;
    if (assignedIds && serviceId && assignedIds[serviceId] !== true) return true;
    if (planCode !== null && !planCode) return true;
    if (!mode || mode === "unassigned") return true;
    return false;
  }

  function planAssignmentRow(row, assignedIds) {
    var src = asObject(row);
    var unassigned = planAssignmentUnassigned(src, assignedIds);
    var billingMode = asString(src.billing_mode);
    return {
      serviceId: asString(src.service_id || src.id),
      serviceCode: asString(src.service_code || src.code),
      serviceName: asString(src.service_name || src.name),
      planCode: asString(src.plan_code || src.planCode),
      subscriptionTier: unassigned ? "" : asString(src.subscription_tier),
      billingMode: unassigned ? "" : billingMode,
      billingModeLabel: unassigned ? "Unassigned" : billingMode,
      unassigned: unassigned,
      invoiceReference: unassigned ? "" : asString(src.invoice_reference),
      monthlyPriceAud: unassigned || src.monthly_price_aud == null || src.monthly_price_aud === "" ? null : asNumber(src.monthly_price_aud, null),
      renewalDate: unassigned ? "" : asString(src.renewal_date),
      entitlements: entitlementsObject(src.entitlements_json != null ? src.entitlements_json : src.entitlements)
    };
  }

  function assignedPlanIds(rows) {
    var ids = {};
    asRows(rows).forEach(function (row) {
      var id = asString(row.service_id || row.serviceId || row.id);
      if (id) ids[id] = true;
    });
    return ids;
  }

  function planAssignmentList(value, assignedRows) {
    var assignedIds = assignedRows == null ? null : assignedPlanIds(assignedRows);
    return asRows(value).map(function (row) { return planAssignmentRow(row, assignedIds); });
  }

  function entitlementsObject(value) {
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
    if (typeof value === "string" && value.trim()) {
      try {
        var parsed = JSON.parse(value);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
      } catch (err) {
        return {};
      }
    }
    return {};
  }

  function parseEntitlements(value) {
    if (value && typeof value === "object" && !Array.isArray(value)) return { ok: true, value: value };
    var raw = asString(value);
    if (!raw) return { ok: true, value: {} };
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "Entitlements must be a JSON object." };
      }
      return { ok: true, value: parsed };
    } catch (err) {
      return { ok: false, error: "Entitlements must be valid JSON." };
    }
  }

  function assignManualPlanArgs(input) {
    var src = asObject(input);
    var tier = asString(src.subscriptionTier || src.subscription_tier);
    var mode = asString(src.billingMode || src.billing_mode);
    var entitlements = parseEntitlements(src.entitlements);
    var price = src.monthlyPriceAud != null ? src.monthlyPriceAud : src.monthly_price_aud;
    var amount = price == null || price === "" ? null : Number(price);
    if (!asString(src.serviceId || src.service_id)) return { ok: false, error: "Choose a service." };
    if (!planTierOk(tier)) return { ok: false, error: "Choose a valid subscription tier." };
    if (!billingModeOk(mode)) return { ok: false, error: "Choose a valid billing mode." };
    if (amount != null && (!isFinite(amount) || amount < 0)) return { ok: false, error: "Enter a valid monthly price in AUD." };
    if (!entitlements.ok) return entitlements;
    return {
      ok: true,
      args: {
        p_service_id: asString(src.serviceId || src.service_id),
        p_subscription_tier: tier,
        p_billing_mode: mode,
        p_invoice_reference: asString(src.invoiceReference || src.invoice_reference) || null,
        p_monthly_price_aud: amount,
        p_renewal_date: asString(src.renewalDate || src.renewal_date) || null,
        p_entitlements: entitlements.value
      }
    };
  }

  function tenantBrandingRow(row) {
    var src = asObject(row);
    return {
      tenantId: asString(src.tenant_id || src.id),
      tenantName: asString(src.tenant_name || src.name),
      isReseller: src.is_reseller === true,
      brandName: asString(src.brand_name),
      logoUrl: logoUrl(src.logo_url),
      supportDomain: asString(src.support_domain),
      primaryColor: hexColor(src.primary_color),
      showPoweredByArke: src.show_powered_by_arke === true
    };
  }

  function tenantBrandingList(value) {
    return asRows(value).map(tenantBrandingRow);
  }

  function upsertTenantBrandingArgs(input) {
    var src = asObject(input);
    var brand = asString(src.brandName || src.brand_name);
    var domain = asString(src.supportDomain || src.support_domain);
    var logoRaw = asString(src.logoUrl || src.logo_url);
    var colorRaw = asString(src.primaryColor || src.primary_color);
    if (!asString(src.tenantId || src.tenant_id)) return { ok: false, error: "Choose a tenant." };
    if (brand.length > NAME_MAX) return { ok: false, error: "Brand name must be 120 characters or fewer." };
    if (domain.length > NAME_MAX) return { ok: false, error: "Support domain must be 120 characters or fewer." };
    if (logoRaw && !httpsUrl(logoRaw)) return { ok: false, error: "Logo URL must be empty or start with https://." };
    if (colorRaw && !hexColor(colorRaw)) return { ok: false, error: "Primary colour must be empty or a 6-digit hex value such as #F26A1B." };
    return {
      ok: true,
      args: {
        p_tenant_id: asString(src.tenantId || src.tenant_id),
        p_is_reseller: src.isReseller === true || src.is_reseller === true,
        p_brand_name: brand || null,
        p_logo_url: logoRaw ? httpsUrl(logoRaw) : null,
        p_support_domain: domain || null,
        p_primary_color: colorRaw ? hexColor(colorRaw) : null,
        p_show_powered_by_arke: src.showPoweredByArke === true || src.show_powered_by_arke === true
      }
    };
  }

  function clientRestoreArgs(input) {
    var src = asObject(input);
    var type = asString(src.targetType || src.target_type);
    var point = asString(src.pointInTimeLabel || src.point_in_time_label);
    var reason = src.reason == null ? "" : String(src.reason).trim();
    if (!asString(src.serviceId || src.service_id)) return { ok: false, error: "Choose a service." };
    if (!backupTargetTypeOk(type)) return { ok: false, error: "Choose a valid restore target type." };
    if (!point) return { ok: false, error: "Enter a point-in-time label." };
    if (point.length > POINT_MAX) return { ok: false, error: "Point-in-time label must be 120 characters or fewer." };
    if (!reason) return { ok: false, error: "Enter a reason for the restore request." };
    if (reason.length > REASON_MAX) return { ok: false, error: "Reason must be 2000 characters or fewer." };
    return {
      ok: true,
      args: {
        p_service_id: asString(src.serviceId || src.service_id),
        p_target_type: type,
        p_point_in_time_label: point,
        p_reason: reason
      }
    };
  }

  function portalBrandingView(payload) {
    var src = asObject(payload);
    var nested = asObject(src.data);
    var body = Object.keys(nested).length ? nested : src;
    return {
      brandName: asString(body.brand_name),
      logoUrl: logoUrl(body.logo_url),
      supportDomain: asString(body.support_domain),
      primaryColor: hexColor(body.primary_color),
      showPoweredByArke: body.show_powered_by_arke === true
    };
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

  function sizeLabel(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n < 0) return "-";
    if (n < 1024) return String(Math.round(n)) + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  return {
    SB_URL: SB_URL,
    SB_KEY: SB_KEY,
    INCIDENT_SEVERITIES: INCIDENT_SEVERITIES,
    INCIDENT_STATUSES: INCIDENT_STATUSES,
    BACKUP_TARGET_TYPES: BACKUP_TARGET_TYPES,
    DRILL_STATUSES: DRILL_STATUSES,
    RESTORE_STATUSES: RESTORE_STATUSES,
    PLAN_TIERS: PLAN_TIERS,
    BILLING_MODES: BILLING_MODES,
    COLOR_RE: COLOR_RE,
    asRows: asRows,
    formatBrisbane: formatBrisbane,
    httpsUrl: httpsUrl,
    pinnedStorageUrl: pinnedStorageUrl,
    signedUrlFromPayload: signedUrlFromPayload,
    functionUrl: functionUrl,
    hexColor: hexColor,
    logoUrl: logoUrl,
    s3Badge: s3Badge,
    s3StatusCopy: s3StatusCopy,
    listIncidentsArgs: listIncidentsArgs,
    incidentList: incidentList,
    upsertIncidentArgs: upsertIncidentArgs,
    notifyIncidentBody: notifyIncidentBody,
    notifyIncidentStatus: notifyIncidentStatus,
    listMaintenanceArgs: listMaintenanceArgs,
    maintenanceList: maintenanceList,
    upsertMaintenanceArgs: upsertMaintenanceArgs,
    listVisualPagesArgs: listVisualPagesArgs,
    visualPageList: visualPageList,
    upsertVisualPageArgs: upsertVisualPageArgs,
    listVisualRunsArgs: listVisualRunsArgs,
    visualRunList: visualRunList,
    visualEvidenceBody: visualEvidenceBody,
    listBackupTargetsArgs: listBackupTargetsArgs,
    backupTargetList: backupTargetList,
    upsertBackupTargetArgs: upsertBackupTargetArgs,
    listBackupRunsArgs: listBackupRunsArgs,
    backupRunList: backupRunList,
    logBackupDrillArgs: logBackupDrillArgs,
    listRestoreRequestsArgs: listRestoreRequestsArgs,
    restoreRequestList: restoreRequestList,
    updateRestoreRequestArgs: updateRestoreRequestArgs,
    planAssignmentList: planAssignmentList,
    planAssignmentUnassigned: planAssignmentUnassigned,
    assignedPlanIds: assignedPlanIds,
    assignManualPlanArgs: assignManualPlanArgs,
    tenantBrandingList: tenantBrandingList,
    upsertTenantBrandingArgs: upsertTenantBrandingArgs,
    clientRestoreArgs: clientRestoreArgs,
    portalBrandingView: portalBrandingView,
    rpcMissing: rpcMissing,
    honestError: honestError,
    sizeLabel: sizeLabel
  };
});
