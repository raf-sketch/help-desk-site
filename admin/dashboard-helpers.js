/* Pure helpers for the staff dashboard.
   Names match the 1217-hd-1 shared contract (17 Dec 2026),
   the 1218-hd-1 Phase 1 contract, the 1218-hd-3 Phase 2 contract,
   the Phase 5 monitoring and assignment-alert contract,
   the 1223-hd-1 maintenance package contract,
   and the 1223-hd-30 enterprise uptime cadence contract. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.hd = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var HOUR = 60 * 60 * 1000;
  var DAY = 24 * HOUR;
  var HANDOFF_MAX = 4000;
  var POLL_MS = 15000;
  var HANDOFF_BOTS = [
    "Help Desk",
    "Aliquot Ops",
    "Precisely Ops",
    "Bloodwork Ops",
    "Synaps Ops",
    "Third Spring Desk",
    "Lead Pages",
    "BTI",
    "Cass And Suzie",
    "Blocksure",
    "SupporterHub",
    "Arke Bot",
    "Arke Industries",
    "HR Desk",
    "SEO Desk",
    "Site Security",
    "Server Desk",
    "Grok Lovable",
    "Cursor Desk",
    "Repo Desk",
    "Musk",
    "Holistic Scripts",
    "Aussie Angler Desk",
    "SEO & AEO Desk",
    "Bti 2",
    "DoctorMatch Leads",
    "dr eggbot",
    "MYOSPOTS",
    "Team Messenger",
    "Deck & Video Studio",
    "Lovable Dev",
    "AEO Tracker",
    "Orient Freight Desk",
    "SWE",
    "Reuben Desk"
  ];
  var SERVICE_TYPES = ["arke_product", "client_platform", "lead_site", "shared_infra"];
  var SERVICE_CODE = /^[A-Z0-9_]{2,40}$/;
  var SENTRY_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
  var SERVICE_TYPE_LABELS = {
    arke_product: "Arke products",
    client_platform: "Client platforms",
    lead_site: "Lead and promo sites",
    shared_infra: "Shared infrastructure"
  };
  var HEALTH_STATUSES = ["healthy", "degraded", "down", "unknown"];
  var WORK_KINDS = ["feature", "bug", "change", "maintenance", "project"];
  var WORK_STATUSES = ["backlog", "in_progress", "waiting_review", "blocked", "done", "cancelled"];
  var WORK_PRIORITIES = ["low", "normal", "high", "urgent"];
  var RELEASE_ENVS = ["staging", "production"];
  var RELEASE_STATUSES = ["planned", "deployed", "verified", "rolled_back"];
  var CADENCES = ["weekly", "fortnightly", "monthly", "quarterly"];
  var MAINTENANCE_PACKAGES = ["full_monitoring", "uptime_only", "paused", "client_managed"];
  var MAINTENANCE_PACKAGE_LABELS = {
    full_monitoring: "Full Monitoring",
    uptime_only: "Uptime Only",
    paused: "Paused",
    client_managed: "Client-Managed"
  };
  var MAINTENANCE_NOTES_MAX = 4000;
  var ACCOUNT_STATUSES = ["active", "client_managed", "paused"];
  var ACCOUNT_STATUS_LABELS = {
    active: "Active",
    client_managed: "Client-managed",
    paused: "Paused"
  };
  var SUBSCRIPTION_TIERS = ["essential", "business", "growth", "enterprise", "pro", "internal", "standard"];
  var SUBSCRIPTION_TIER_LABELS = {
    essential: "Essential",
    business: "Business",
    growth: "Growth",
    enterprise: "Enterprise",
    pro: "Pro",
    internal: "Internal",
    standard: "Standard"
  };
  var SERVICE_EDITOR_TIERS = ["essential", "business", "growth", "enterprise"];
  var UPTIME_INTERVALS = [60, 300];
  var JOURNEY_TEMPLATES = [
    "tpl01_contact_form",
    "tpl02_auth_login",
    "tpl03_booking_flow",
    "tpl04_checkout_connectivity",
    "tpl05_api_webhook_health",
    "tpl06_dom_console_smoke"
  ];
  var JOURNEY_KEY = /^[a-z0-9][a-z0-9-]{1,60}$/;
  var CLIENT_STATUSES = ["invited", "active", "suspended"];
  var ALERT_STATUSES = ["queued", "sending", "sent", "failed", "skipped", "dismissed"];
  var BACKUP_OVERDUE_MS = 26 * HOUR;
  var CADENCE_LABELS = {
    weekly: "Weekly",
    fortnightly: "Fortnightly",
    monthly: "Monthly",
    quarterly: "Quarterly"
  };
  var ATTACHMENT_MIMES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "text/csv", "application/json"];
  var ATTACHMENT_MAX = 10485760;
  var RESULT_LINK_FIELDS = [
    { key: "pr_url", label: "Pull request" },
    { key: "deploy_url", label: "Deploy" },
    { key: "lovable_url", label: "Lovable" },
    { key: "cloudflare_url", label: "Cloudflare" }
  ];
  var HANDOFF_STATUSES = ["queued", "sent", "in_progress", "proposed", "approved", "rejected", "done", "cancelled", "failed"];
  var WITH_BOT = ["queued", "sent", "in_progress"];
  var REQUEUE_FROM = ["rejected", "failed", "cancelled"];
  var CANCEL_FROM = ["queued", "sent", "in_progress"];
  var REALTIME_TABLES = ["tickets", "messages", "ticket_assignments", "ticket_handoffs"];
  var WAKE_NOTE = "A website cannot wake a bot and Help Desk relays queued requests.";
  var DESTRUCTIVE_NOTE = "Destructive actions still need Raf's own yes in the bot's chat.";
  var DESTRUCTIVE_CONFIRM = "This does not authorise the action; Raf confirms in the bot chat";
  var HANDOFF_CLOSE_TICKET = "This ticket still has open handoffs. Close it anyway?";
  var HANDOFF_CLOSE_WORK = "This work item still has open handoffs. Close it anyway?";
  var STALE_COUNTS = "Counts may be out of date";
  var LIVE_LABEL = "Live";
  var VIEWER_LIVE_LABEL = "Auto-refreshing";
  var PROJECT_STATUSES = ["planned", "active", "on_hold", "done", "cancelled"];
  var RPC_ERRORS = {
    forbidden: "You do not have permission to do that.",
    not_proposed: "This handoff is not waiting for a decision.",
    invalid_assignee: "Choose an active staff member.",
    invalid_transition: "That status change is not allowed.",
    target_closed: "That ticket or work item is already closed.",
    last_owner: "You need to keep at least one active owner.",
    cannot_deactivate_self: "You cannot disable your own access."
  };
  var COUNT_FIELDS = [
    { id: "count-new", label: "New", key: "new" },
    { id: "count-assigned", label: "Assigned", key: "assigned" },
    { id: "count-with-bot", label: "With a bot", key: "with_bot" },
    { id: "count-awaiting", label: "Awaiting approval", key: "awaiting_approval" },
    { id: "count-overdue", label: "Overdue", key: "overdue" },
    { id: "count-stale", label: "Stale", key: "stale_handoffs" }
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

  function formatBrisbane(value) {
    if (value == null || value === "") return "-";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return brisbaneFmt.format(d);
  }

  var monitorCheckFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  function formatMonitorCheck(value) {
    if (value == null || value === "") return "No automated checks recorded yet";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "No automated checks recorded yet";
    var bag = {};
    monitorCheckFmt.formatToParts(d).forEach(function (part) {
      bag[part.type] = part.value;
    });
    var hour = String(Number(bag.hour));
    var minute = bag.minute || "";
    var period = String(bag.dayPeriod || "").toLowerCase();
    if (!bag.day || !bag.month || !bag.year || !hour || !minute || !period) {
      return "No automated checks recorded yet";
    }
    return bag.day + " " + bag.month + " " + bag.year + ", " + hour + ":" + minute + " " + period + " AEST";
  }

  function monitorStaleState(summary) {
    var src = summary && typeof summary === "object" && !Array.isArray(summary) ? summary : {};
    var stale = src.monitor_stale === true;
    var lastCheckLabel = formatMonitorCheck(src.last_check_at);
    return {
      stale: stale,
      lastCheckLabel: lastCheckLabel,
      message: "Automated uptime checks are stale (>15 min) and may be paused or missing the Vault secret. Last check: " + lastCheckLabel + "."
    };
  }

  function isChat(ticket) {
    return String((ticket && ticket.channel) || "").toLowerCase() === "chat";
  }

  function customerReplied(ticket) {
    return !!(ticket && ticket.customer_replied === true);
  }

  function isOverdueTicket(ticket, now) {
    if (!ticket || ticket.status !== "open") return false;
    var created = new Date(ticket.created_at).getTime();
    if (isNaN(created)) return false;
    return (typeof now === "number" ? now : Date.now()) - created >= DAY;
  }

  function applyCountFilter(tickets, key, now) {
    var list = tickets || [];
    if (key === "new") return list.filter(function (ticket) { return ticket.status === "new"; });
    if (key === "assigned") return list.filter(function (ticket) { return !!ticket.assigned_to; });
    if (key === "overdue") return list.filter(function (ticket) { return isOverdueTicket(ticket, now); });
    return list;
  }

  function countValue(row, key) {
    if (!row || row[key] == null || row[key] === "") return 0;
    var n = Number(row[key]);
    return isNaN(n) ? 0 : n;
  }

  function countModel(data) {
    var row = data && !Array.isArray(data) && typeof data === "object" ? data : {};
    return COUNT_FIELDS.map(function (field) {
      return { id: field.id, label: field.label, key: field.key, value: countValue(row, field.key) };
    });
  }

  function isAssignedToMe(ticket, me) {
    return !!(ticket && me && me.staffId && ticket.assigned_to && ticket.assigned_to === me.staffId);
  }

  function matchesAge(ticket, age, now) {
    if (!age || age === "any") return true;
    var created = new Date(ticket && ticket.created_at).getTime();
    if (isNaN(created)) return false;
    var ms = now - created;
    if (age === "under_1h") return ms >= 0 && ms < HOUR;
    if (age === "under_24h") return ms >= 0 && ms < DAY;
    if (age === "under_7d") return ms >= 0 && ms < 7 * DAY;
    if (age === "over_7d") return ms >= 7 * DAY;
    return true;
  }

  function filterTickets(tickets, opts) {
    var o = opts || {};
    var now = typeof o.now === "number" ? o.now : Date.now();
    var q = String(o.q || "").toLowerCase().trim();
    var view = o.view || "tickets";
    return (tickets || []).filter(function (ticket) {
      var chat = isChat(ticket);
      if (view === "chats") {
        if (!chat) return false;
      } else if (chat) return false;
      if (o.site && ticket.site_tag !== o.site) return false;
      if (o.type && ticket.type !== o.type) return false;
      if (o.status && ticket.status !== o.status) return false;
      if (o.assignedToMe && !isAssignedToMe(ticket, o.me)) return false;
      if (!matchesAge(ticket, o.age, now)) return false;
      if (q) {
        var hay = [ticket.number, ticket.requester_email, ticket.customer_email, ticket.requester_name, ticket.subject, ticket.site_name, ticket.site_text, ticket.site_code].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function canDecideHandoff(role) {
    return role === "owner";
  }

  function isProposed(status) {
    return String(status || "").toLowerCase() === "proposed";
  }

  function validateHandoff(input) {
    var src = input || {};
    var errors = [];
    var bot = String(src.bot || "").trim();
    var ask = String(src.ask == null ? "" : src.ask).trim();
    if (!bot || HANDOFF_BOTS.indexOf(bot) < 0) errors.push("Choose a bot.");
    if (!ask) errors.push("What needs fixing is required.");
    else if (ask.length > HANDOFF_MAX) errors.push("What needs fixing must be 4000 characters or fewer.");
    return { ok: errors.length === 0, errors: errors, bot: bot, ask: ask };
  }

  function charCountLabel(length) {
    return String(length) + " of 4000 characters";
  }

  function channelNeedsPoll(status) {
    return status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED";
  }

  function assignTicketArgs(ticketId, staffId) {
    return { p_ticket_id: ticketId, p_staff_id: staffId || null };
  }

  function createHandoffArgs(input) {
    var src = input || {};
    return {
      p_ticket_id: src.ticketId,
      p_bot: src.bot,
      p_ask: src.ask,
      p_priority: src.priority === true,
      p_destructive: src.destructive === true
    };
  }

  function decideHandoffArgs(handoffId, decision, note) {
    return {
      p_handoff_id: handoffId,
      p_decision: decision,
      p_note: note == null || String(note).trim() === "" ? null : String(note).trim()
    };
  }

  function timelineArgs(ticketId) {
    return { p_ticket_id: ticketId };
  }

  function botOptions() {
    return HANDOFF_BOTS.slice();
  }

  function statusLabel(status) {
    var s = String(status || "").toLowerCase();
    if (s === "in_progress") return "In progress";
    if (s === "waiting_review") return "Waiting review";
    if (s === "rolled_back") return "Rolled back";
    if (s === "on_hold") return "On hold";
    if (!s) return "Update";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function serviceTypeLabel(type) {
    return SERVICE_TYPE_LABELS[type] || "Other";
  }

  function healthClass(status) {
    var s = String(status || "unknown").toLowerCase();
    if (HEALTH_STATUSES.indexOf(s) < 0) s = "unknown";
    return "b-" + s;
  }

  function asCount(value) {
    if (value == null || value === "") return 0;
    var n = Number(value);
    return isNaN(n) ? 0 : n;
  }

  function countPhrase(count, singular, plural) {
    var n = asCount(count);
    return String(n) + " " + (n === 1 ? singular : plural);
  }

  function serviceNeedsAttention(row, now) {
    var n, sslAt, domainAt;
    if (!row) return false;
    if (row.needs_attention === true) return true;
    if (row.needs_attention === false) return false;
    if (row.health_status === "degraded" || row.health_status === "down") return true;
    if (asCount(row.pending_approvals) > 0) return true;
    if (asCount(row.overdue_maintenance) > 0) return true;
    n = typeof now === "number" ? now : Date.now();
    sslAt = row.ssl_expires_at ? new Date(row.ssl_expires_at).getTime() : NaN;
    domainAt = row.domain_expires_at ? new Date(row.domain_expires_at).getTime() : NaN;
    if (!isNaN(sslAt) && sslAt < n + 14 * DAY) return true;
    if (!isNaN(domainAt) && domainAt < n + 30 * DAY) return true;
    return false;
  }

  function filterServices(rows, opts) {
    var o = opts || {};
    return (rows || []).filter(function (row) {
      if (row.active === false) return false;
      if (o.serviceType && row.service_type !== o.serviceType) return false;
      if (o.needsAttention && !serviceNeedsAttention(row, o.now)) return false;
      return true;
    });
  }

  function groupServices(rows) {
    var buckets = {};
    SERVICE_TYPES.forEach(function (key) { buckets[key] = []; });
    (rows || []).forEach(function (row) {
      if (buckets[row.service_type]) buckets[row.service_type].push(row);
    });
    return SERVICE_TYPES.filter(function (key) { return buckets[key].length; }).map(function (key) {
      return { type: key, label: SERVICE_TYPE_LABELS[key], services: buckets[key] };
    });
  }

  function lastReleaseLabel(row) {
    var parts;
    if (!row || !row.last_release_at) return "None";
    parts = [formatBrisbane(row.last_release_at)];
    if (row.last_release_env) parts.push(statusLabel(row.last_release_env));
    if (row.last_release_status) parts.push(statusLabel(row.last_release_status));
    return parts.join(", ");
  }

  function serviceRollup(row) {
    var src = row || {};
    return [
      countPhrase(src.open_tickets, "open ticket", "open tickets"),
      countPhrase(src.open_work_items, "open work item", "open work items"),
      countPhrase(src.active_handoffs, "active bot handoff", "active bot handoffs"),
      countPhrase(src.pending_approvals, "pending approval", "pending approvals"),
      countPhrase(src.overdue_maintenance, "overdue maintenance item", "overdue maintenance items")
    ].join(", ");
  }

  function expiryPhrase(value, soonDays, now) {
    var formatted, at, current, windowMs;
    formatted = formatBrisbane(value);
    if (formatted === "-") return "-";
    at = new Date(value).getTime();
    current = typeof now === "number" ? now : Date.now();
    windowMs = (soonDays || 0) * DAY;
    if (at < current) return formatted + " (expired)";
    if (windowMs && at < current + windowMs) return formatted + " (due soon)";
    return formatted;
  }

  function httpsUrl(value) {
    var v = String(value == null ? "" : value).trim();
    if (!v || v.indexOf("https://") !== 0 || /\s/.test(v)) return "";
    return v;
  }

  function optionalHttps(value, label) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return { ok: true, value: null, error: "" };
    if (!httpsUrl(raw)) return { ok: false, value: null, error: (label || "Link") + " must start with https://." };
    return { ok: true, value: raw, error: "" };
  }

  function brisbaneInputToIso(value) {
    var raw, match, parsed, utc;
    if (value == null || value === "") return null;
    raw = String(value).trim();
    if (!raw) return null;
    if (/[zZ]$/.test(raw) || /[+-]\d{2}:\d{2}$/.test(raw)) {
      parsed = new Date(raw);
      return isNaN(parsed.getTime()) ? null : parsed.toISOString();
    }
    match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(raw);
    if (!match) return null;
    utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]) - 10, Number(match[5]));
    return new Date(utc).toISOString();
  }

  function listServicesArgs(serviceType, needsAttention) {
    return {
      p_service_type: serviceType || null,
      p_needs_attention: needsAttention === true
    };
  }

  function monitoringPaused(row) {
    return !!(row && row.monitoring_paused === true);
  }

  function sentryPillText(row) {
    var slug = row && row.sentry_project_slug;
    if (slug == null) return "";
    var text = String(slug).trim();
    if (!text) return "";
    return "Sentry: " + text;
  }

  function serviceDetailArgs(serviceId) {
    return { p_service_id: serviceId || null };
  }

  function validateServiceEditor(input) {
    var src = input || {};
    var errors = [];
    var code = String(src.code == null ? "" : src.code).trim().toUpperCase();
    var name = String(src.name == null ? "" : src.name).trim();
    var serviceType = String(src.serviceType || src.service_type || "").trim();
    var ownerBot = String(src.ownerBot == null ? (src.owner_bot == null ? "" : src.owner_bot) : src.ownerBot).trim();
    var slugRaw = src.sentryProjectSlug;
    if (slugRaw == null) slugRaw = src.sentry_project_slug;
    var slug = String(slugRaw == null ? "" : slugRaw).trim().toLowerCase();
    var previous = String(src.previousSentrySlug == null ? "" : src.previousSentrySlug).trim();
    var liveUrl = optionalHttps(src.liveUrl == null ? src.live_url : src.liveUrl, "Live URL");
    var stagingUrl = optionalHttps(src.stagingUrl == null ? src.staging_url : src.stagingUrl, "Staging URL");
    var repoUrl = optionalHttps(src.repoUrl == null ? src.repo_url : src.repoUrl, "Repository URL");
    var dnsHost = String(src.dnsHost == null ? (src.dns_host == null ? "" : src.dns_host) : src.dnsHost).trim();
    var supabaseRef = String(src.supabaseProjectRef == null ? (src.supabase_project_ref == null ? "" : src.supabase_project_ref) : src.supabaseProjectRef).trim();
    var notes = String(src.notes == null ? "" : src.notes).trim();
    var tier = String(src.subscriptionTier == null ? (src.subscription_tier == null ? "" : src.subscription_tier) : src.subscriptionTier).trim().toLowerCase();
    var intervalRaw = src.uptimeIntervalSeconds == null ? src.uptime_interval_seconds : src.uptimeIntervalSeconds;
    var intervalParsed = parseOptionalInt(intervalRaw);
    var interval = intervalParsed.value;
    var degradedParsed = parseOptionalInt(src.degradedMsThreshold == null ? src.degraded_ms_threshold : src.degradedMsThreshold);
    var downParsed = parseOptionalInt(src.downMsThreshold == null ? src.down_ms_threshold : src.downMsThreshold);
    var degraded = degradedParsed.value;
    var down = downParsed.value;
    var active = src.active;
    if (active == null) active = src.activeFlag;
    if (!SERVICE_CODE.test(code)) errors.push("Service code must be 2 to 40 letters, numbers or underscores.");
    if (!name || name.length > 200) errors.push("Name must be between 1 and 200 characters.");
    if (SERVICE_TYPES.indexOf(serviceType) < 0) errors.push("Choose a service type.");
    if (HANDOFF_BOTS.indexOf(ownerBot) < 0) errors.push("Choose an owner bot.");
    if (slug && !SENTRY_SLUG.test(slug)) errors.push("Sentry project slug must be lowercase letters, numbers and hyphens.");
    if (!liveUrl.ok) errors.push(liveUrl.error);
    if (!stagingUrl.ok) errors.push(stagingUrl.error);
    if (!repoUrl.ok) errors.push(repoUrl.error);
    if (dnsHost.length > 200) errors.push("DNS host must be 200 characters or fewer.");
    if (supabaseRef.length > 80) errors.push("Supabase project ref must be 80 characters or fewer.");
    if (notes.length > 8000) errors.push("Notes must be 8000 characters or fewer.");
    if (tier && SERVICE_EDITOR_TIERS.indexOf(tier) < 0 && tier !== "standard" && tier !== "internal" && tier !== "pro") {
      errors.push("Choose a subscription tier.");
    }
    if (intervalRaw != null && String(intervalRaw).trim() !== "") {
      if (!intervalParsed.ok || UPTIME_INTERVALS.indexOf(interval) < 0) errors.push("Uptime interval must be 60 or 300 seconds.");
    } else {
      interval = null;
    }
    if ((src.degradedMsThreshold != null && String(src.degradedMsThreshold).trim() !== "") || (src.degraded_ms_threshold != null && String(src.degraded_ms_threshold).trim() !== "")) {
      if (!degradedParsed.ok || degraded < 100 || degraded > 60000) errors.push("Degraded threshold must be between 100 and 60000 ms.");
    } else {
      degraded = null;
    }
    if ((src.downMsThreshold != null && String(src.downMsThreshold).trim() !== "") || (src.down_ms_threshold != null && String(src.down_ms_threshold).trim() !== "")) {
      if (!downParsed.ok || down < 500 || down > 120000) errors.push("Down threshold must be between 500 and 120000 ms.");
    } else {
      down = null;
    }
    if (degraded != null && down != null && down <= degraded) errors.push("Down threshold must be greater than the degraded threshold.");
    return {
      ok: errors.length === 0,
      errors: errors,
      id: src.id || null,
      code: code || null,
      name: name || null,
      serviceType: serviceType || null,
      ownerBot: ownerBot || null,
      monitoringPaused: src.monitoringPaused === true || src.monitoring_paused === true,
      sentryProjectSlug: slug || null,
      clearSentryProjectSlug: !slug && previous !== "",
      active: src.active == null ? true : src.active === true,
      liveUrl: liveUrl.value,
      stagingUrl: stagingUrl.value,
      repoUrl: repoUrl.value,
      dnsHost: dnsHost,
      supabaseProjectRef: supabaseRef,
      notes: notes,
      subscriptionTier: tier || null,
      uptimeIntervalSeconds: interval,
      isHealthcare: src.isHealthcare === true || src.is_healthcare === true,
      attachmentsEnabled: src.attachmentsEnabled == null && src.attachments_enabled == null ? true : (src.attachmentsEnabled === true || src.attachments_enabled === true),
      degradedMsThreshold: degraded,
      downMsThreshold: down
    };
  }

  function optionalEditorUrl(value, label) {
    return optionalHttps(value, label);
  }

  function parseOptionalInt(value) {
    if (value == null || String(value).trim() === "") return { ok: true, value: null };
    if (!/^\d+$/.test(String(value).trim())) return { ok: false, value: null };
    return { ok: true, value: Number(String(value).trim()) };
  }

  function upsertServiceArgs(item) {
    var src = item || {};
    var clear = src.clearSentryProjectSlug === true;
    var paused = src.monitoringPaused;
    var args = {
      p_monitoring_paused: paused == null ? null : paused === true,
      p_sentry_project_slug: clear ? null : (src.sentryProjectSlug || null),
      p_clear_sentry_project_slug: clear
    };
    if (src.id) args.p_id = src.id;
    if (src.code) args.p_code = src.code;
    if (src.name) args.p_name = src.name;
    if (src.serviceType) args.p_service_type = src.serviceType;
    if (src.ownerBot) args.p_owner_bot = src.ownerBot;
    if (src.active != null) args.p_active = src.active === true;
    if (src.liveUrl !== undefined) args.p_live_url = src.liveUrl;
    if (src.stagingUrl !== undefined) args.p_staging_url = src.stagingUrl;
    if (src.repoUrl !== undefined) args.p_repo_url = src.repoUrl;
    if (src.dnsHost !== undefined) args.p_dns_host = src.dnsHost;
    if (src.supabaseProjectRef !== undefined) args.p_supabase_project_ref = src.supabaseProjectRef;
    if (src.notes !== undefined) args.p_notes = src.notes;
    if (src.subscriptionTier) args.p_subscription_tier = src.subscriptionTier;
    if (src.uptimeIntervalSeconds != null) args.p_uptime_interval_seconds = src.uptimeIntervalSeconds;
    if (src.isHealthcare != null) args.p_is_healthcare = src.isHealthcare === true;
    if (src.attachmentsEnabled != null) args.p_attachments_enabled = src.attachmentsEnabled === true;
    if (src.degradedMsThreshold != null) args.p_degraded_ms_threshold = src.degradedMsThreshold;
    if (src.downMsThreshold != null) args.p_down_ms_threshold = src.downMsThreshold;
    return args;
  }

  function validateHealth(input) {
    var src = input || {};
    var status = String(src.healthStatus || src.health_status || "").trim().toLowerCase();
    var notes = String(src.notes == null ? "" : src.notes).trim();
    var httpRaw = src.httpStatus == null ? src.http_status : src.httpStatus;
    var msRaw = src.responseMs == null ? src.response_ms : src.responseMs;
    var httpStatus = null;
    var responseMs = null;
    var errors = [];
    if (HEALTH_STATUSES.indexOf(status) < 0) errors.push("Choose a health status.");
    if (notes.length > 2000) errors.push("Notes must be 2000 characters or fewer.");
    if (httpRaw != null && String(httpRaw).trim() !== "") {
      if (!/^\d+$/.test(String(httpRaw).trim())) errors.push("HTTP status must be a whole number.");
      else {
        httpStatus = Number(String(httpRaw).trim());
        if (httpStatus < 100 || httpStatus > 599) errors.push("HTTP status must be between 100 and 599.");
      }
    }
    if (msRaw != null && String(msRaw).trim() !== "") {
      if (!/^\d+$/.test(String(msRaw).trim())) errors.push("Response time must be a whole number.");
      else responseMs = Number(String(msRaw).trim());
    }
    return {
      ok: errors.length === 0,
      errors: errors,
      healthStatus: status,
      httpStatus: httpStatus,
      responseMs: responseMs,
      notes: notes || null,
      sslExpiresAt: brisbaneInputToIso(src.sslExpiresAt || src.ssl_expires_at || null),
      domainExpiresAt: brisbaneInputToIso(src.domainExpiresAt || src.domain_expires_at || null)
    };
  }

  function recordHealthArgs(serviceId, check) {
    var src = check || {};
    return {
      p_service_id: serviceId,
      p_health_status: src.healthStatus,
      p_http_status: src.httpStatus == null ? null : src.httpStatus,
      p_response_ms: src.responseMs == null ? null : src.responseMs,
      p_ssl_expires_at: src.sslExpiresAt || null,
      p_domain_expires_at: src.domainExpiresAt || null,
      p_notes: src.notes || null
    };
  }

  function listWorkItemsArgs(filters) {
    var src = filters || {};
    return {
      p_service_id: src.serviceId || null,
      p_status: src.status || null,
      p_assigned_to: src.assignedTo || null,
      p_kind: src.kind || null
    };
  }

  function filterWorkItems(rows, opts) {
    var o = opts || {};
    return (rows || []).filter(function (row) {
      if (o.serviceId && row.service_id !== o.serviceId) return false;
      if (o.status && row.status !== o.status) return false;
      if (o.kind && row.kind !== o.kind) return false;
      if (o.assignedTo && row.assigned_to !== o.assignedTo) return false;
      return true;
    });
  }

  function validateWorkItem(input) {
    var src = input || {};
    var errors = [];
    var title = String(src.title == null ? "" : src.title).trim();
    var description = String(src.description == null ? "" : src.description).trim();
    var kind = String(src.kind || "").trim();
    var priority = String(src.priority || "normal").trim();
    var status = src.status == null || src.status === "" ? null : String(src.status).trim();
    if (!src.serviceId) errors.push("Choose a service.");
    if (WORK_KINDS.indexOf(kind) < 0) errors.push("Choose a kind.");
    if (!title) errors.push("Title is required.");
    else if (title.length > 300) errors.push("Title must be 300 characters or fewer.");
    if (description.length > 8000) errors.push("Description must be 8000 characters or fewer.");
    if (WORK_PRIORITIES.indexOf(priority) < 0) errors.push("Choose a priority.");
    if (status && WORK_STATUSES.indexOf(status) < 0) errors.push("Choose a status.");
    return {
      ok: errors.length === 0,
      errors: errors,
      serviceId: src.serviceId || null,
      kind: kind,
      title: title,
      description: description || null,
      priority: priority,
      status: status,
      assignedTo: src.assignedTo || null,
      clearAssignee: src.clearAssignee === true,
      dueAt: src.dueAt ? brisbaneInputToIso(src.dueAt) : null,
      clearDueAt: src.clearDueAt === true,
      ticketId: src.ticketId || null,
      projectId: src.projectId || null,
      checklist: Array.isArray(src.checklist) ? src.checklist : []
    };
  }

  function createWorkItemArgs(item) {
    var src = item || {};
    var args = {
      p_service_id: src.serviceId,
      p_kind: src.kind,
      p_title: src.title,
      p_description: src.description || null,
      p_priority: src.priority || "normal",
      p_assigned_to: src.assignedTo || null,
      p_due_at: src.dueAt || null,
      p_checklist: src.checklist || [],
      p_ticket_id: src.ticketId || null
    };
    if (src.projectId) args.p_project_id = src.projectId;
    return args;
  }

  function updateWorkItemArgs(item) {
    var src = item || {};
    var args = {
      p_id: src.id,
      p_status: src.status || null,
      p_priority: src.priority || null,
      p_assigned_to: src.assignedTo || null,
      p_clear_assignee: src.clearAssignee === true,
      p_due_at: src.dueAt || null,
      p_clear_due_at: src.clearDueAt === true,
      p_title: src.title || null,
      p_description: src.description == null ? null : src.description,
      p_checklist: src.checklist == null ? null : src.checklist
    };
    if (src.projectId) args.p_project_id = src.projectId;
    if (src.clearProject) args.p_clear_project = true;
    return args;
  }

  function checklistId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return "chk-" + Math.random().toString(16).slice(2) + Date.now().toString(16);
  }

  function addChecklistItem(list, text) {
    var label = String(text == null ? "" : text).trim();
    var next = (list || []).map(function (item) {
      return { id: item.id, text: item.text, done: item.done === true };
    });
    if (!label) return { ok: false, error: "Checklist step is required.", items: next };
    if (label.length > 300) return { ok: false, error: "Checklist step must be 300 characters or fewer.", items: next };
    next.push({ id: checklistId(), text: label, done: false });
    return { ok: true, error: "", items: next };
  }

  function toggleChecklistItem(list, id) {
    return (list || []).map(function (item) {
      return { id: item.id, text: item.text, done: item.id === id ? item.done !== true : item.done === true };
    });
  }

  function validateComment(text) {
    var body = String(text == null ? "" : text).trim();
    if (!body) return { ok: false, error: "Comment is required.", body: "" };
    if (body.length > 4000) return { ok: false, error: "Comment must be 4000 characters or fewer.", body: body };
    return { ok: true, error: "", body: body };
  }

  function addCommentArgs(workItemId, body) {
    return { p_work_item_id: workItemId, p_body: body };
  }

  function safeFileName(name) {
    var base = String(name || "").split(/[/\\]/).pop();
    base = base.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+/, "").replace(/^\.+/, "");
    if (!base || base === "." || base === ".." || base.length > 255 || base.indexOf("..") >= 0) return "";
    return base;
  }

  function safeTargetId(id) {
    var v = String(id || "");
    if (!v || /[\\/]/.test(v) || v.indexOf("..") >= 0 || v.length > 80) return "";
    return v;
  }

  function validateAttachment(file, target) {
    var src = file || {};
    var where = target || {};
    var mime = String(src.type || src.mime || "");
    var size = Number(src.size);
    var name = safeFileName(src.name);
    var ticketId = where.ticketId ? safeTargetId(where.ticketId) : "";
    var workItemId = where.workItemId ? safeTargetId(where.workItemId) : "";
    var path;
    if (ATTACHMENT_MIMES.indexOf(mime) < 0) return { ok: false, error: "This file type is not allowed." };
    if (!size || size < 1 || size > ATTACHMENT_MAX) return { ok: false, error: "File must be 10 MB or smaller." };
    if (!name) return { ok: false, error: "File name is not valid." };
    if ((ticketId && workItemId) || (!ticketId && !workItemId)) return { ok: false, error: "Choose a ticket or a work item." };
    path = (ticketId ? "tickets/" + ticketId + "/" : "work-items/" + workItemId + "/") + name;
    if (path.indexOf("..") >= 0) return { ok: false, error: "File path is not valid." };
    return { ok: true, error: "", path: path, fileName: name, mime: mime, size: size, ticketId: ticketId || null, workItemId: workItemId || null };
  }

  function registerAttachmentArgs(file) {
    var src = file || {};
    return {
      p_storage_path: src.path,
      p_file_name: src.fileName,
      p_mime_type: src.mime,
      p_size_bytes: src.size,
      p_ticket_id: src.ticketId || null,
      p_work_item_id: src.workItemId || null
    };
  }

  function listAttachmentsArgs(target) {
    var src = target || {};
    return { p_ticket_id: src.ticketId || null, p_work_item_id: src.workItemId || null };
  }

  var TICKET_ATTACHMENT_SELECT = "id, ticket_id, original_filename, mime_type, size_bytes, created_at";
  var TICKET_ATTACHMENT_BADGES = {
    "image/png": "PNG",
    "image/jpeg": "JPEG",
    "image/webp": "WebP",
    "application/pdf": "PDF"
  };

  function displayAttachmentName(name) {
    return String(name == null ? "" : name);
  }

  function formatFileSize(bytes) {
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

  function ticketAttachmentBadge(mime) {
    return TICKET_ATTACHMENT_BADGES[String(mime || "")] || "File";
  }

  function ticketAttachmentRows(data) {
    return asRows(data).map(function (row) {
      var src = row || {};
      return {
        id: src.id || "",
        ticketId: src.ticket_id || "",
        name: displayAttachmentName(src.original_filename || "File"),
        mime: src.mime_type || "",
        badge: ticketAttachmentBadge(src.mime_type),
        size: src.size_bytes,
        sizeLabel: formatFileSize(src.size_bytes),
        createdAt: src.created_at || ""
      };
    }).filter(function (row) { return !!row.id; });
  }

  function staffAttachmentUrl(base) {
    var root = String(base || "").replace(/\/+$/, "");
    return root + "/functions/v1/staff-attachment-url";
  }

  function staffSignedDownloadUrl(base, value) {
    var url = httpsUrl(value);
    var prefix = String(base || "").replace(/\/+$/, "") + "/storage/v1/";
    if (!url || url.indexOf(prefix) !== 0) return "";
    return url;
  }

  function workloadRows(data) {
    return asRows(data).map(function (row) {
      var src = row || {};
      return {
        staffId: src.staff_id,
        email: src.email || "",
        role: src.role || "",
        openTickets: asCount(src.open_tickets),
        overdueTickets: asCount(src.overdue_tickets),
        openWorkItems: asCount(src.open_work_items),
        overdueWorkItems: asCount(src.overdue_work_items)
      };
    });
  }

  function listReleasesArgs(filters) {
    var src = filters || {};
    return { p_service_id: src.serviceId || null, p_environment: src.environment || null };
  }

  function validateRelease(input) {
    var src = input || {};
    var errors = [];
    var environment = String(src.environment || "").trim();
    var status = String(src.status || "planned").trim();
    var notes = String(src.releaseNotes == null ? "" : src.releaseNotes).trim();
    var rollback = String(src.rollbackNote == null ? "" : src.rollbackNote).trim();
    var sha = String(src.commitSha == null ? "" : src.commitSha).trim();
    var pr = optionalHttps(src.prUrl, "Pull request link");
    var deploy = optionalHttps(src.deployUrl, "Deploy link");
    if (!src.serviceId) errors.push("Choose a service.");
    if (RELEASE_ENVS.indexOf(environment) < 0) errors.push("Choose an environment.");
    if (RELEASE_STATUSES.indexOf(status) < 0) errors.push("Choose a status.");
    if (!pr.ok) errors.push(pr.error);
    if (!deploy.ok) errors.push(deploy.error);
    if (notes.length > 8000) errors.push("Release notes must be 8000 characters or fewer.");
    if (rollback.length > 4000) errors.push("Rollback note must be 4000 characters or fewer.");
    if (sha.length > 64) errors.push("Commit SHA must be 64 characters or fewer.");
    return {
      ok: errors.length === 0,
      errors: errors,
      serviceId: src.serviceId || null,
      environment: environment,
      status: status,
      workItemId: src.workItemId || null,
      prUrl: pr.value,
      commitSha: sha || null,
      deployUrl: deploy.value,
      releaseNotes: notes || null,
      verificationChecklist: Array.isArray(src.verificationChecklist) ? src.verificationChecklist : [],
      rollbackNote: rollback || null,
      deployedAt: src.deployedAt ? brisbaneInputToIso(src.deployedAt) : null
    };
  }

  function createReleaseArgs(item) {
    var src = item || {};
    return {
      p_service_id: src.serviceId,
      p_environment: src.environment,
      p_status: src.status || "planned",
      p_work_item_id: src.workItemId || null,
      p_pr_url: src.prUrl || null,
      p_commit_sha: src.commitSha || null,
      p_deploy_url: src.deployUrl || null,
      p_release_notes: src.releaseNotes || null,
      p_verification_checklist: src.verificationChecklist || [],
      p_rollback_note: src.rollbackNote || null,
      p_deployed_at: src.deployedAt || null
    };
  }

  function updateReleaseArgs(item) {
    var src = item || {};
    return {
      p_id: src.id,
      p_status: src.status || null,
      p_pr_url: src.prUrl || null,
      p_commit_sha: src.commitSha || null,
      p_deploy_url: src.deployUrl || null,
      p_release_notes: src.releaseNotes || null,
      p_verification_checklist: src.verificationChecklist == null ? null : src.verificationChecklist,
      p_rollback_note: src.rollbackNote || null,
      p_deployed_at: src.deployedAt || null
    };
  }

  function validateMaintenance(input) {
    var src = input || {};
    var errors = [];
    var title = String(src.title == null ? "" : src.title).trim();
    var cadence = String(src.cadence || "").trim();
    var owner = String(src.ownerBot || "").trim();
    var due = src.nextDueAt ? brisbaneInputToIso(src.nextDueAt) : null;
    if (!src.serviceId) errors.push("Choose a service.");
    if (!title) errors.push("Title is required.");
    else if (title.length > 300) errors.push("Title must be 300 characters or fewer.");
    if (CADENCES.indexOf(cadence) < 0) errors.push("Choose a cadence.");
    if (!owner || HANDOFF_BOTS.indexOf(owner) < 0) errors.push("Choose an owner bot.");
    if (!due) errors.push("Next due is required.");
    return {
      ok: errors.length === 0,
      errors: errors,
      id: src.id || null,
      serviceId: src.serviceId || null,
      title: title,
      cadence: cadence,
      checklist: Array.isArray(src.checklist) ? src.checklist : [],
      defaultAssignee: src.defaultAssignee || null,
      ownerBot: owner,
      nextDueAt: due,
      enabled: src.enabled !== false
    };
  }

  function upsertMaintenanceArgs(item) {
    var src = item || {};
    return {
      p_id: src.id || null,
      p_service_id: src.serviceId || null,
      p_title: src.title || null,
      p_cadence: src.cadence || null,
      p_checklist: src.checklist || [],
      p_default_assignee: src.defaultAssignee || null,
      p_owner_bot: src.ownerBot || null,
      p_next_due_at: src.nextDueAt || null,
      p_enabled: src.enabled !== false
    };
  }

  function maintenanceResultLabel(count) {
    var n = Number(count);
    if (isNaN(n) || n < 0) n = 0;
    if (n === 1) return "Created 1 maintenance work item.";
    return "Created " + n + " maintenance work items.";
  }

  function validateStep(value) {
    var raw = value == null || value === "" ? "1" : String(value).trim();
    var n;
    if (!/^\d+$/.test(raw)) return { ok: false, error: "Step must be between 1 and 20.", value: null };
    n = Number(raw);
    if (n < 1 || n > 20) return { ok: false, error: "Step must be between 1 and 20.", value: null };
    return { ok: true, error: "", value: n };
  }

  function createWorkItemHandoffArgs(input) {
    var src = input || {};
    return {
      p_work_item_id: src.workItemId,
      p_bot: src.bot,
      p_ask: src.ask,
      p_priority: src.priority === true,
      p_destructive: src.destructive === true,
      p_parent_handoff_id: src.parentHandoffId || null,
      p_step_order: src.stepOrder == null ? 1 : src.stepOrder
    };
  }

  function resultLinkItems(links) {
    var src = links && typeof links === "object" ? links : {};
    var items = [];
    RESULT_LINK_FIELDS.forEach(function (field) {
      var href = httpsUrl(src[field.key]);
      if (href) items.push({ key: field.key, label: field.label, href: href });
    });
    var evidence = [];
    if (Array.isArray(src.evidence_paths)) {
      src.evidence_paths.forEach(function (value) {
        var href = httpsUrl(value);
        if (href) evidence.push(href);
      });
    }
    evidence.forEach(function (href, index) {
      items.push({ key: "evidence_paths", label: evidence.length === 1 ? "Evidence" : "Evidence " + (index + 1), href: href });
    });
    return items;
  }

  function handoffTargetLabel(handoff) {
    if (!handoff) return "";
    if (handoff.workItemId) return "Work item: " + (handoff.workItemTitle || "Work item");
    if (handoff.ticketNumber) return "Ticket: " + handoff.ticketNumber;
    if (handoff.ticketId) return "Ticket";
    return "";
  }

  function ownerBotFor(ticket, siteBots) {
    if (!ticket) return "";
    if (ticket.owner_bot) return ticket.owner_bot;
    if (siteBots && ticket.site_tag && siteBots[ticket.site_tag]) return siteBots[ticket.site_tag];
    return "";
  }

  function assigneeValue(ticket) {
    if (!ticket || !ticket.assigned_to) return "";
    return ticket.assigned_to;
  }

  function assigneeChoices(staff, ticket) {
    var list = (staff || []).slice();
    var seen = {};
    var i;
    for (i = 0; i < list.length; i++) seen[list[i].id] = true;
    if (ticket && ticket.assigned_to && !seen[ticket.assigned_to]) {
      list.push({ id: ticket.assigned_to, email: ticket.assigned_to_email || "Assigned" });
    }
    return list;
  }

  function assigneeLabel(ticket, staff) {
    var list, i;
    if (!ticket || !ticket.assigned_to) return "Unassigned";
    list = staff || [];
    for (i = 0; i < list.length; i++) {
      if (list[i].id === ticket.assigned_to && list[i].email) return list[i].email;
    }
    if (ticket.assigned_to_email) return ticket.assigned_to_email;
    return "Assigned";
  }

  function asRows(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (typeof data === "object") return [data];
    return [];
  }

  function handoffView(row) {
    var src = row || {};
    return {
      id: src.id,
      bot: src.bot || "",
      status: src.status || "",
      botNote: src.bot_note || "",
      destructive: src.destructive === true,
      priority: src.priority === true,
      ask: src.ask || "",
      at: src.created_at || null,
      ticketId: src.ticket_id || null,
      ticketNumber: src.ticket_number || "",
      decidedBy: src.decided_by_email || "",
      decidedAt: src.decided_at || null,
      decisionNote: src.decision_note || "",
      stale: src.is_stale === true,
      ageMinutes: src.age_minutes == null || src.age_minutes === "" ? null : Number(src.age_minutes),
      workItemId: src.work_item_id || null,
      workItemTitle: src.work_item_title || "",
      serviceId: src.service_id || null,
      serviceName: src.service_name || "",
      resultLinks: src.result_links && typeof src.result_links === "object" ? src.result_links : {},
      parentHandoffId: src.parent_handoff_id || null,
      stepOrder: src.step_order == null || src.step_order === "" ? null : Number(src.step_order),
      progressNote: src.progress_note || ""
    };
  }

  function handoffItems(data) {
    return asRows(data).map(handoffView);
  }

  function timelineText(value) {
    if (value == null) return "";
    return String(value).trim();
  }

  function timelineChannelLabel(value) {
    var text = timelineText(value).toLowerCase();
    if (!text) return "";
    if (/^(inbound|outbound|internal|system)(\s+[a-z0-9_-]+)?$/.test(text)) return text;
    return "";
  }

  function timelineMessageBody(row) {
    var src = row || {};
    var fields = [src.body_text, src.body, src.message];
    var i, text;
    for (i = 0; i < fields.length; i++) {
      text = timelineText(fields[i]);
      if (text) return text;
    }
    return "";
  }

  function timelineSourceLabel(row) {
    var src = row || {};
    var fromSummary = timelineChannelLabel(src.summary);
    var direction = timelineText(src.direction).toLowerCase();
    var channel = timelineText(src.channel).toLowerCase();
    if (fromSummary) return fromSummary;
    if (direction && channel) return direction + " " + channel;
    if (timelineText(src.kind).toLowerCase() === "message" && channel) return "inbound " + channel;
    return "";
  }

  function timelineDisplayText(row) {
    var src = row || {};
    var body = timelineMessageBody(src);
    var summary = timelineText(src.summary);
    if (body) return body;
    if (timelineChannelLabel(summary)) return summary;
    return summary;
  }

  function timelineView(row) {
    var src = row || {};
    var source = timelineSourceLabel(src);
    return {
      at: src.at || null,
      kind: src.kind || "",
      actor: src.actor || "",
      summary: timelineDisplayText(src),
      source: source,
      refId: src.ref_id || src.refId || null
    };
  }

  function timelineMessageMap(messages) {
    var map = {};
    asRows(messages).forEach(function (row) {
      var id = row && (row.id || row.ref_id);
      if (id) map[String(id)] = row;
    });
    return map;
  }

  function mergeTimelineMessage(row, messagesById) {
    var src = row || {};
    var message = messagesById && src.ref_id ? messagesById[String(src.ref_id)] : null;
    var merged;
    if (!message) return src;
    merged = {};
    Object.keys(src).forEach(function (key) { merged[key] = src[key]; });
    if (!timelineMessageBody(merged)) {
      if (message.body_text != null) merged.body_text = message.body_text;
      if (message.body != null) merged.body = message.body;
      if (message.message != null) merged.message = message.message;
    }
    if (!merged.direction && message.direction) merged.direction = message.direction;
    if (!merged.channel && message.channel) merged.channel = message.channel;
    return merged;
  }

  function timelineItems(data, messages) {
    var messagesById = timelineMessageMap(messages);
    return asRows(data).map(function (row) {
      return timelineView(mergeTimelineMessage(row, messagesById));
    });
  }

  function formatAge(ageMinutes) {
    var minutes, hours, days;
    if (ageMinutes == null || isNaN(Number(ageMinutes))) return "";
    minutes = Math.max(0, Math.floor(Number(ageMinutes)));
    if (minutes < 60) return minutes === 1 ? "1 minute" : String(minutes) + " minutes";
    hours = Math.floor(minutes / 60);
    if (hours < 48) return hours === 1 ? "1 hour" : String(hours) + " hours";
    days = Math.floor(hours / 24);
    return days === 1 ? "1 day" : String(days) + " days";
  }

  function validateReason(text) {
    var reason = String(text == null ? "" : text).trim();
    if (!reason) return { ok: false, error: "A reason is required.", reason: "" };
    if (reason.length > HANDOFF_MAX) return { ok: false, error: "Reason must be 4000 characters or fewer.", reason: reason };
    return { ok: true, error: "", reason: reason };
  }

  function validateReplyBody(text, max) {
    var body = String(text == null ? "" : text).trim();
    var limit = max || 4000;
    if (!body) return { ok: false, error: "Write a reply first.", body: "" };
    if (body.length > limit) return { ok: false, error: "Reply must be " + limit + " characters or fewer.", body: body };
    return { ok: true, error: "", body: body };
  }

  function requeuePrefill(handoff) {
    return handoff && handoff.ask ? String(handoff.ask) : "";
  }

  function canCancelHandoff(role, status) {
    return (role === "owner" || role === "agent") && CANCEL_FROM.indexOf(String(status || "").toLowerCase()) >= 0;
  }

  function canRequeueHandoff(role, status) {
    return (role === "owner" || role === "agent") && REQUEUE_FROM.indexOf(String(status || "").toLowerCase()) >= 0;
  }

  function ownerBotWarning(ownerBot) {
    if (!ownerBot) return "";
    if (HANDOFF_BOTS.indexOf(ownerBot) >= 0) return "";
    return "This site's owner bot is not in the bot list.";
  }

  function inboundAlert(table, payload, tickets) {
    var row, eventType, i, ticket;
    if (table !== "messages" || !payload) return null;
    eventType = String(payload.eventType || "").toUpperCase();
    if (eventType !== "INSERT") return null;
    row = payload.new;
    if (!row || String(row.direction || "").toLowerCase() !== "inbound" || !row.ticket_id) return null;
    ticket = null;
    for (i = 0; i < (tickets || []).length; i++) {
      if (tickets[i].id === row.ticket_id) ticket = tickets[i];
    }
    if (!ticket) return null;
    return { ticketId: ticket.id, number: ticket.number || "this ticket" };
  }

  function listHandoffsArgs(statuses) {
    return { p_status: statuses || null };
  }

  function cancelHandoffArgs(handoffId, reason) {
    return { p_handoff_id: handoffId, p_reason: reason };
  }

  function requeueHandoffArgs(handoffId, ask) {
    return { p_handoff_id: handoffId, p_ask: ask };
  }

  function chatReplyArgs(ticketId, body) {
    return { p_ticket_id: ticketId, p_body: body };
  }

  function emailReplyArgs(ticketId, body) {
    return { ticket_id: ticketId, body: body };
  }

  function invokeMessage(result) {
    var message;
    if (!result || !result.error) return "";
    message = result.error.message || result.error;
    return typeof message === "string" && message ? message : "Could not send the reply.";
  }

  function blankText(value) {
    var v = value == null ? "" : String(value).trim();
    return v ? v : null;
  }

  function clampLimit(value, fallback) {
    var n = Number(value);
    if (value == null || value === "" || !isFinite(n)) n = fallback == null ? 50 : fallback;
    n = Math.floor(n);
    if (n < 1) return 1;
    if (n > 100) return 100;
    return n;
  }

  function clampOffset(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function pageWindow(total, limit, offset) {
    var lim = clampLimit(limit, 50);
    var off = clampOffset(offset);
    var count = asCount(total);
    if (count < 1) {
      return { from: 0, to: 0, total: 0, limit: lim, offset: off, label: "Showing 0 of 0", hasPrev: false, hasNext: false };
    }
    if (off >= count) {
      return { from: 0, to: 0, total: count, limit: lim, offset: off, label: "Showing 0 of " + count, hasPrev: true, hasNext: false };
    }
    return {
      from: off + 1,
      to: Math.min(off + lim, count),
      total: count,
      limit: lim,
      offset: off,
      label: "Showing " + (off + 1) + "-" + Math.min(off + lim, count) + " of " + count,
      hasPrev: off > 0,
      hasNext: off + lim < count
    };
  }

  function searchTicketsArgs(filters) {
    var src = filters || {};
    var page = pageWindow(0, src.limit == null ? 50 : src.limit, src.offset);
    return {
      p_query: blankText(src.query),
      p_status: blankText(src.status),
      p_site_id: blankText(src.siteId),
      p_assigned_to: blankText(src.assignedTo),
      p_overdue_only: src.overdueOnly === true,
      p_limit: page.limit,
      p_offset: page.offset
    };
  }

  function searchWorkItemsArgs(filters) {
    var src = filters || {};
    var page = pageWindow(0, src.limit == null ? 50 : src.limit, src.offset);
    return {
      p_query: blankText(src.query),
      p_service_id: blankText(src.serviceId),
      p_project_id: blankText(src.projectId),
      p_status: blankText(src.status),
      p_assigned_to: blankText(src.assignedTo),
      p_kind: blankText(src.kind),
      p_limit: page.limit,
      p_offset: page.offset
    };
  }

  function expiryBadge(value, now) {
    var at, current, remaining;
    if (value == null || value === "") return null;
    at = value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (isNaN(at)) return null;
    current = typeof now === "number" ? now : Date.now();
    if (at < current) return { tone: "red", label: "Expired", days: 0 };
    remaining = at - current;
    if (remaining < 7 * DAY) {
      return { tone: "red", label: remaining < DAY ? "Under 1 day" : Math.floor(remaining / DAY) + (Math.floor(remaining / DAY) === 1 ? " day" : " days"), days: Math.floor(remaining / DAY) };
    }
    if (remaining < 30 * DAY) {
      return { tone: "amber", label: Math.floor(remaining / DAY) + " days", days: Math.floor(remaining / DAY) };
    }
    return { tone: "ok", label: Math.floor(remaining / DAY) + " days", days: Math.floor(remaining / DAY) };
  }

  function randomToken() {
    var i, buf, parts;
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      buf = new Uint8Array(4);
      crypto.getRandomValues(buf);
      parts = [];
      for (i = 0; i < buf.length; i++) parts.push(("0" + buf[i].toString(16)).slice(-2));
      return parts.join("");
    }
    return Math.random().toString(16).slice(2, 10);
  }

  function uniqueAttachmentPath(file, now, token) {
    var src = file || {};
    var name = src.fileName || safeFileName(src.name);
    var ticketId = src.ticketId ? safeTargetId(src.ticketId) : "";
    var workItemId = src.workItemId ? safeTargetId(src.workItemId) : "";
    var rand = String(token || randomToken()).replace(/[^A-Za-z0-9]+/g, "");
    var stamp = now == null ? Date.now() : now;
    if (!name || !rand) return "";
    if ((ticketId && workItemId) || (!ticketId && !workItemId)) return "";
    return (ticketId ? "tickets/" + ticketId + "/" : "work-items/" + workItemId + "/") + stamp + "-" + rand + "-" + name;
  }

  function rpcErrorMessage(error) {
    var blob, lower, keys, i;
    if (!error) return "";
    if (typeof error === "string") blob = error;
    else blob = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" ");
    lower = String(blob).toLowerCase();
    keys = Object.keys(RPC_ERRORS);
    for (i = 0; i < keys.length; i++) {
      if (lower.indexOf(keys[i]) >= 0) return RPC_ERRORS[keys[i]];
    }
    return "";
  }

  function serviceSaveError(error) {
    var blob, lower, mapped;
    if (!error) return "";
    if (typeof error === "string") blob = error;
    else blob = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" ");
    lower = String(blob).toLowerCase();
    if (lower.indexOf("duplicate_slug") >= 0 || lower.indexOf("services_sentry_project_slug_uidx") >= 0 || ((lower.indexOf("23505") >= 0 || lower.indexOf("unique") >= 0 || lower.indexOf("duplicate") >= 0) && lower.indexOf("sentry") >= 0)) {
      return "That Sentry project slug is already used by another service.";
    }
    if (lower.indexOf("invalid_slug") >= 0 || lower.indexOf("services_sentry_project_slug_check") >= 0) {
      return "Sentry project slug must be lowercase letters, numbers and hyphens.";
    }
    if (lower.indexOf("duplicate_code") >= 0) return "That service code is already used.";
    if (lower.indexOf("invalid_code") >= 0) return "Service code must be 2 to 40 letters, numbers or underscores.";
    if (lower.indexOf("invalid_service_type") >= 0) return "Choose a service type.";
    if (lower.indexOf("invalid_service") >= 0) return "Name, code, type and owner bot are required.";
    if (lower.indexOf("invalid_bot") >= 0) return "Choose an owner bot.";
    mapped = rpcErrorMessage(error);
    return mapped || "";
  }

  function formatProjectProgress(row) {
    var pct = asCount(row && row.percent_complete);
    if (pct < 0) pct = 0;
    if (pct > 100) pct = 100;
    return String(pct) + "% complete";
  }

  function formatProjectCounts(row) {
    var src = row || {};
    return [
      countPhrase(src.open_items, "open", "open"),
      countPhrase(src.blocked_items, "blocked", "blocked"),
      countPhrase(src.overdue_items, "overdue", "overdue")
    ].join(", ");
  }

  function needsCloseWarning(kind, status, openHandoffs) {
    var s;
    if (asCount(openHandoffs) < 1) return false;
    s = String(status || "");
    if (kind === "work") return s === "done" || s === "cancelled";
    return s === "closed" || s === "cancelled";
  }

  function liveLabel(role) {
    return role === "viewer" ? VIEWER_LIVE_LABEL : LIVE_LABEL;
  }

  function canSeeInternalNotes(role) {
    return role === "owner" || role === "agent";
  }

  function validateProject(input) {
    var src = input || {};
    var errors = [];
    var name = String(src.name == null ? "" : src.name).trim();
    var summary = String(src.summary == null ? "" : src.summary).trim();
    var status = String(src.status || "planned").trim();
    var target = src.targetDate == null ? "" : String(src.targetDate).trim();
    if (!name || name.length > 160) errors.push("Name must be between 1 and 160 characters.");
    if (summary.length > 4000) errors.push("Summary must be 4000 characters or fewer.");
    if (PROJECT_STATUSES.indexOf(status) < 0) errors.push("Choose a status.");
    if (target && !/^\d{4}-\d{2}-\d{2}$/.test(target)) errors.push("Target date must be a date.");
    return {
      ok: errors.length === 0,
      errors: errors,
      id: src.id || null,
      name: name,
      serviceId: src.serviceId || null,
      clearService: src.clearService === true,
      summary: summary || null,
      status: status,
      ownerId: src.ownerId || null,
      clearOwner: src.clearOwner === true,
      targetDate: target || null,
      clearTargetDate: src.clearTargetDate === true
    };
  }

  function createProjectArgs(item) {
    var src = item || {};
    return {
      p_name: src.name,
      p_service_id: src.serviceId || null,
      p_summary: src.summary || null,
      p_status: src.status || "planned",
      p_owner_id: src.ownerId || null,
      p_target_date: src.targetDate || null
    };
  }

  function updateProjectArgs(item) {
    var src = item || {};
    return {
      p_id: src.id,
      p_name: src.name || null,
      p_service_id: src.serviceId || null,
      p_clear_service: src.clearService === true,
      p_summary: src.summary || null,
      p_status: src.status || null,
      p_owner_id: src.ownerId || null,
      p_clear_owner: src.clearOwner === true,
      p_target_date: src.targetDate || null,
      p_clear_target_date: src.clearTargetDate === true
    };
  }

  function listProjectsArgs(serviceId, status) {
    return { p_service_id: serviceId || null, p_status: status || null };
  }

  function listHealthChecksArgs(serviceId, limit) {
    return { p_service_id: serviceId, p_limit: clampLimit(limit == null ? 20 : limit, 20) };
  }

  function listHandoffEventsArgs(target) {
    var src = target || {};
    return {
      p_ticket_id: src.ticketId || null,
      p_work_item_id: src.workItemId || null,
      p_handoff_id: src.handoffId || null
    };
  }

  function updateStaffArgs(input) {
    var src = input || {};
    var args = { p_staff_id: src.staffId };
    if (src.role) args.p_role = src.role;
    if (src.active != null) args.p_active = src.active === true;
    if (src.notifyOnNewTicket != null) args.p_notify_on_new_ticket = src.notifyOnNewTicket === true;
    if (src.notifyOnAssignment != null) args.p_notify_on_assignment = src.notifyOnAssignment === true;
    return args;
  }

  var GOOGLE_SIGNIN_ERROR = "Could not start Google sign in. Please try again.";

  function queryBody(value, mark) {
    var raw = value == null ? "" : String(value);
    if (raw.charAt(0) === mark) raw = raw.slice(1);
    return raw;
  }

  function paramsHaveAuthError(params) {
    return params.has("error") || params.has("error_description");
  }

  /* ?signin=google from the public site. Strip it immediately and start Google once. */
  function googleSignInIntent(input) {
    var src = input || {};
    var params = new URLSearchParams(queryBody(src.search, "?"));
    var hash = src.hash == null ? "" : String(src.hash);
    var kept = new URLSearchParams();
    var strip = false;
    params.forEach(function (value, key) {
      if (key === "signin" && value === "google") {
        strip = true;
        return;
      }
      kept.append(key, value);
    });
    var next = kept.toString();
    var authError = paramsHaveAuthError(params) || paramsHaveAuthError(new URLSearchParams(queryBody(hash, "#")));
    return {
      search: next ? "?" + next : "",
      hash: hash,
      strip: strip,
      authError: authError,
      startOAuth: strip && !authError && !src.hasSession && !src.alreadyStarted
    };
  }

  function googleSignInHref(pathname, search, hash) {
    var intent = googleSignInIntent({ search: search, hash: hash, hasSession: false, alreadyStarted: false });
    return (pathname || "") + intent.search + (intent.hash || "");
  }

  function isOpenTicket(ticket) {
    var status = String(ticket && ticket.status || "");
    return status === "new" || status === "open" || status === "waiting";
  }

  function isOpenWorkItem(item) {
    var status = String(item && item.status || "");
    return status === "backlog" || status === "in_progress" || status === "waiting_review" || status === "blocked";
  }

  function isClosedProject(project) {
    var status = String(project && project.status || "");
    return status === "done" || status === "cancelled";
  }

  function isOverdueWorkItem(item, now) {
    var due;
    if (!isOpenWorkItem(item) || !item.due_at) return false;
    due = new Date(item.due_at).getTime();
    if (isNaN(due)) return false;
    return due < (typeof now === "number" ? now : Date.now());
  }

  function priorityRank(priority) {
    var order = { urgent: 0, high: 1, normal: 2, low: 3 };
    var key = String(priority || "").toLowerCase();
    if (Object.prototype.hasOwnProperty.call(order, key)) return order[key];
    return 4;
  }

  function jobIsOverdue(row, kind, now) {
    if (kind === "ticket") return isOverdueTicket(row, now);
    if (kind === "work") return isOverdueWorkItem(row, now);
    if (kind === "project") return !isClosedProject(row) && asCount(row && row.overdue_items) > 0;
    return false;
  }

  function jobRank(row, kind, now) {
    var closed = false;
    var overdue = 1;
    var priority = 4;
    if (kind === "ticket") closed = !isOpenTicket(row);
    else if (kind === "work") closed = !isOpenWorkItem(row);
    else if (kind === "project") closed = isClosedProject(row);
    if (!closed) {
      overdue = jobIsOverdue(row, kind, now) ? 0 : 1;
      if (kind === "work") priority = priorityRank(row && row.priority);
    } else if (kind === "work") {
      priority = priorityRank(row && row.priority);
    }
    return (closed ? 100 : 0) + overdue * 10 + priority;
  }

  function jobStamp(row, kind) {
    if (!row) return "";
    if (kind === "ticket") return String(row.created_at || row.updated_at || "");
    if (kind === "project") return String(row.target_date || row.updated_at || row.name || "");
    return String(row.due_at || row.updated_at || row.created_at || "");
  }

  function sortMyJobs(rows, kind, now) {
    var current = typeof now === "number" ? now : Date.now();
    return (rows || []).slice().sort(function (a, b) {
      var ra = jobRank(a, kind, current);
      var rb = jobRank(b, kind, current);
      var sa, sb, na, nb;
      if (ra !== rb) return ra - rb;
      sa = jobStamp(a, kind);
      sb = jobStamp(b, kind);
      if (sa < sb) return -1;
      if (sa > sb) return 1;
      na = String((a && (a.title || a.number || a.name)) || "");
      nb = String((b && (b.title || b.number || b.name)) || "");
      if (na < nb) return -1;
      if (na > nb) return 1;
      return 0;
    });
  }

  function filterMyJobs(input) {
    var src = input || {};
    var personId = src.personId ? String(src.personId) : "";
    var unassigned = src.unassigned === true;
    var now = src.now;
    function match(row, field) {
      var id = row && row[field] ? String(row[field]) : "";
      if (unassigned) return !id;
      if (personId) return id === personId;
      return true;
    }
    return {
      workItems: sortMyJobs((src.workItems || []).filter(function (row) { return match(row, "assigned_to"); }), "work", now),
      tickets: sortMyJobs((src.tickets || []).filter(function (row) { return match(row, "assigned_to"); }), "ticket", now),
      projects: sortMyJobs((src.projects || []).filter(function (row) { return match(row, "owner_id"); }), "project", now)
    };
  }

  function myJobsOpenCount(input) {
    var src = input || {};
    var staffId = src.staffId ? String(src.staffId) : "";
    var work, tickets;
    if (!staffId) return 0;
    work = (src.workItems || []).filter(function (row) {
      return row && String(row.assigned_to || "") === staffId && isOpenWorkItem(row);
    }).length;
    tickets = (src.tickets || []).filter(function (row) {
      return row && String(row.assigned_to || "") === staffId && isOpenTicket(row);
    }).length;
    return work + tickets;
  }

  function assigneeQuery(choice, me) {
    var value = choice == null ? "" : String(choice);
    if (value === "me") return { assignedTo: me && me.staffId ? me.staffId : null, unassignedOnly: false };
    if (value === "unassigned") return { assignedTo: null, unassignedOnly: true };
    if (value) return { assignedTo: value, unassignedOnly: false };
    return { assignedTo: null, unassignedOnly: false };
  }

  function myJobsQuery(choice, me) {
    var value = choice == null ? "" : String(choice);
    if (value === "unassigned") return { personId: "", unassigned: true };
    if (!value || value === "me") return { personId: me && me.staffId ? me.staffId : "", unassigned: false };
    return { personId: value, unassigned: false };
  }

  var OWNER_TABS = ["mission", "jobs", "tickets", "work", "services", "reports", "checks", "sites_tenants", "incidents", "visual", "backups", "plans", "alerts", "clients", "projects", "releases", "chats", "approvals", "with_bot", "workload", "staff"];
  var STAFF_TABS = ["jobs", "tickets", "work", "services", "reports", "checks", "sites_tenants", "incidents", "visual", "backups", "alerts", "projects", "releases", "chats"];
  var OWNER_ONLY_TABS = ["mission", "clients", "plans", "workload", "approvals", "with_bot", "staff"];
  var MY_JOBS_OWNER_SUB = "Work assigned to one person. Owners can still see every service, ticket and project.";
  var MY_JOBS_SCOPED_SUB = "Tickets, work items and projects assigned to you. Related services and releases appear with those jobs.";

  function isOwnerRole(role) {
    return role === "owner";
  }

  function defaultDashboardTab(role) {
    return isOwnerRole(role) ? "mission" : "jobs";
  }

  function allowedDashboardTabs(role) {
    if (isOwnerRole(role)) return OWNER_TABS.slice();
    if (role === "agent") return STAFF_TABS.slice();
    return STAFF_TABS.filter(function (tab) { return tab !== "alerts"; });
  }

  function hiddenDashboardTabs(role) {
    if (isOwnerRole(role)) return [];
    if (role === "agent") return OWNER_ONLY_TABS.slice();
    return OWNER_ONLY_TABS.concat(["alerts"]);
  }

  function tabAllowed(role, tab) {
    var name = String(tab || "").trim();
    if (!name) return false;
    return allowedDashboardTabs(role).indexOf(name) >= 0;
  }

  function resolveDashboardTab(role, requested) {
    var name = String(requested || "").trim();
    if (tabAllowed(role, name)) return name;
    return defaultDashboardTab(role);
  }

  function myJobsSubtitle(role) {
    return isOwnerRole(role) ? MY_JOBS_OWNER_SUB : MY_JOBS_SCOPED_SUB;
  }

  function canAssignJobs(role) {
    return isOwnerRole(role);
  }

  function canManageCatalog(role) {
    return isOwnerRole(role);
  }

  function canEditServiceMaintenance(role) {
    return role === "owner" || role === "agent";
  }

  function maintenancePackage(value) {
    var pkg = String(value == null ? "" : value).trim();
    if (MAINTENANCE_PACKAGES.indexOf(pkg) >= 0) return pkg;
    return "full_monitoring";
  }

  function maintenancePackageLabel(value) {
    return MAINTENANCE_PACKAGE_LABELS[maintenancePackage(value)];
  }

  function maintenancePackageClass(value) {
    var pkg = maintenancePackage(value);
    if (pkg === "paused") return "b-paused";
    if (pkg === "uptime_only") return "b-amber";
    if (pkg === "client_managed") return "b-closed";
    return "b-healthy";
  }

  function maintenancePackageOptions() {
    return MAINTENANCE_PACKAGES.map(function (value) {
      return { value: value, label: MAINTENANCE_PACKAGE_LABELS[value] };
    });
  }

  function updateServiceMaintenanceArgs(serviceId, pkg, notes) {
    var errors = [];
    var packageValue = String(pkg == null ? "" : pkg).trim();
    var notesText = notes == null ? "" : String(notes);
    var id = serviceId == null ? "" : String(serviceId).trim();
    if (!id) errors.push("Choose a service.");
    if (MAINTENANCE_PACKAGES.indexOf(packageValue) < 0) errors.push("Choose a maintenance package.");
    if (notesText.length > MAINTENANCE_NOTES_MAX) notesText = notesText.slice(0, MAINTENANCE_NOTES_MAX);
    notesText = notesText.trim();
    return {
      ok: errors.length === 0,
      errors: errors,
      p_service_id: id || null,
      p_maintenance_package: MAINTENANCE_PACKAGES.indexOf(packageValue) >= 0 ? packageValue : null,
      p_maintenance_notes: notesText || null
    };
  }

  function cadenceLabel(cadence) {
    var key = String(cadence || "").trim().toLowerCase();
    return CADENCE_LABELS[key] || statusLabel(cadence);
  }

  function checkStateLabel(state) {
    if (state === "active") return "Active";
    if (state === "paused") return "Paused";
    if (state === "not_linked") return "Not linked";
    if (state === "not_configured") return "Not configured";
    if (state === "overdue") return "Overdue";
    return "Unknown";
  }

  function accountStatus(value) {
    var status = String(value == null ? "" : value).trim().toLowerCase();
    if (ACCOUNT_STATUSES.indexOf(status) >= 0) return status;
    return "";
  }

  function accountStatusLabel(value) {
    var status = accountStatus(value);
    return status ? ACCOUNT_STATUS_LABELS[status] : "";
  }

  function accountStatusClass(value) {
    var status = accountStatus(value);
    if (status === "paused") return "b-paused";
    if (status === "client_managed") return "b-client_managed";
    if (status === "active") return "b-healthy";
    return "b-unknown";
  }

  function subscriptionTier(value) {
    var tier = String(value == null ? "" : value).trim().toLowerCase();
    if (SUBSCRIPTION_TIERS.indexOf(tier) >= 0) return tier;
    return "";
  }

  function subscriptionTierLabel(value) {
    var tier = subscriptionTier(value);
    return tier ? SUBSCRIPTION_TIER_LABELS[tier] : "";
  }

  function subscriptionTierClass(value) {
    var tier = subscriptionTier(value);
    if (!tier) return "b-unknown";
    if (tier === "enterprise" || tier === "internal") return "b-owner";
    if (tier === "pro" || tier === "business" || tier === "growth") return "b-new";
    return "b-closed";
  }

  function filterTierMatch(rowTier, wanted) {
    var have = String(rowTier == null ? "" : rowTier).trim().toLowerCase();
    var need = String(wanted == null ? "" : wanted).trim().toLowerCase();
    if (!need) return true;
    if (have === need) return true;
    if (need === "standard" && (!have || have === "standard")) return true;
    return subscriptionTier(have) === need;
  }

  function formatMsThreshold(value) {
    var n = Number(value);
    if (value == null || value === "" || !isFinite(n) || n < 0) return "";
    return "Degraded > " + Math.round(n).toLocaleString("en-AU") + " ms";
  }

  function backupStatusLabel(value) {
    var status = String(value == null ? "" : value).trim().toLowerCase();
    if (status === "success") return "Success";
    if (status === "failed") return "Failed";
    if (status === "running") return "Running";
    return "";
  }

  function latestHealthCheck(rows) {
    var best = null;
    var bestAt = -Infinity;
    (rows || []).forEach(function (row) {
      var at = row && row.checked_at ? new Date(row.checked_at).getTime() : NaN;
      if (!isNaN(at) && at >= bestAt) {
        bestAt = at;
        best = row;
      }
    });
    return best;
  }

  function liveUrlSet(service) {
    return !!(service && String(service.live_url || "").trim());
  }

  function sentrySlugValue(service) {
    var slug = service && service.sentry_project_slug;
    if (slug == null) return "";
    return String(slug).trim();
  }

  function sslCheckStatus(value, now) {
    var at, current, days;
    if (value == null || value === "") return "Unknown";
    at = value instanceof Date ? value.getTime() : new Date(value).getTime();
    if (isNaN(at)) return "Unknown";
    current = typeof now === "number" ? now : Date.now();
    if (at < current) return "Expired";
    days = Math.floor((at - current) / DAY);
    if (days === 1) return "1 day remaining";
    return String(days) + " days remaining";
  }

  var UPTIME_INTERVAL_DEFAULT = 300;
  var UPTIME_INTERVAL_ENTERPRISE = 60;

  function uptimeIntervalSeconds(row) {
    var src = row && typeof row === "object" && !Array.isArray(row) ? row : {};
    var raw = src.uptime_interval_seconds;
    var n;
    if (raw == null || raw === "") return UPTIME_INTERVAL_DEFAULT;
    n = Number(raw);
    if (!isFinite(n)) return UPTIME_INTERVAL_DEFAULT;
    if (n === UPTIME_INTERVAL_ENTERPRISE) return UPTIME_INTERVAL_ENTERPRISE;
    return UPTIME_INTERVAL_DEFAULT;
  }

  function uptimeCadenceLabel(row) {
    return uptimeIntervalSeconds(row) === UPTIME_INTERVAL_ENTERPRISE ? "1-min Enterprise" : "5-min";
  }

  function uptimeCadenceClass(row) {
    return uptimeIntervalSeconds(row) === UPTIME_INTERVAL_ENTERPRISE ? "b-owner" : "b-closed";
  }

  function uptimeCheckSchedule(row) {
    return uptimeIntervalSeconds(row) === UPTIME_INTERVAL_ENTERPRISE ? "Every 1 min" : "Every 5 min";
  }

  function uptimeStatusNote(service, latest) {
    var status = statusLabel((latest && latest.health_status) || (service && service.health_status) || "unknown");
    var http = null;
    var latency = null;
    var parts;
    var threshold;
    if (latest && latest.http_status != null && latest.http_status !== "") http = latest.http_status;
    else if (service && service.last_http_status != null && service.last_http_status !== "") http = service.last_http_status;
    if (latest && latest.response_ms != null && latest.response_ms !== "") latency = latest.response_ms;
    else if (latest && latest.latency_ms != null && latest.latency_ms !== "") latency = latest.latency_ms;
    else if (service && service.last_latency_ms != null && service.last_latency_ms !== "") latency = service.last_latency_ms;
    parts = [status];
    if (http != null) parts.push("HTTP " + http);
    if (latency != null) parts.push(String(latency) + " ms");
    threshold = formatMsThreshold(service && service.degraded_ms_threshold);
    if (threshold) parts.push(threshold);
    return parts.join(", ");
  }

  function backupCheckRow(service, now) {
    var src = service || {};
    var at = src.last_backup_at;
    var atMs = at == null || at === "" ? NaN : new Date(at).getTime();
    var configured = !isNaN(atMs);
    var current = typeof now === "number" ? now : Date.now();
    var active = src.active !== false;
    var overdue = configured && active && (current - atMs > BACKUP_OVERDUE_MS);
    var statusText = backupStatusLabel(src.last_backup_status);
    var state = "not_configured";
    var status = "Not configured";
    if (!configured && (src.last_backup_at == null || src.last_backup_at === "") && (src.last_backup_status == null || src.last_backup_status === "")) {
      return serviceCheckRow("backup", "Daily off-site backup", "Daily", "not_configured", null, "Not configured", "Not configured");
    }
    if (overdue) {
      state = "overdue";
      status = "Overdue (>26h)";
    } else if (configured) {
      state = "active";
      status = statusText || "Recorded";
    } else if (statusText) {
      state = "active";
      status = statusText;
    }
    return serviceCheckRow(
      "backup",
      "Daily off-site backup",
      "Daily",
      state,
      configured ? at : null,
      status,
      status
    );
  }

  function serviceCheckRow(id, name, schedule, state, whenAt, status, detail) {
    return {
      id: id,
      name: name,
      schedule: schedule,
      state: state,
      stateLabel: checkStateLabel(state),
      whenAt: whenAt || null,
      whenLabel: whenAt ? formatBrisbane(whenAt) : "-",
      status: status || "",
      detail: detail || ""
    };
  }

  function buildServiceChecks(service, healthChecks, templates, now) {
    var src = service || {};
    var pkg = maintenancePackage(src.maintenance_package);
    var paused = monitoringPaused(src) || pkg === "paused";
    var latest = latestHealthCheck(healthChecks);
    var lastRun = (latest && latest.checked_at) || src.last_health_check_at || null;
    var urlSet = liveUrlSet(src);
    var slug = sentrySlugValue(src);
    var sslStatus = sslCheckStatus(src.ssl_expires_at, now);
    var checks = [];
    var uptimeState = !urlSet ? "not_configured" : (paused ? "paused" : "active");
    var sentryState = !slug ? "not_linked" : (paused ? "paused" : "active");
    var sslState = !urlSet ? "not_configured" : (paused ? "paused" : "active");
    var auditState = (src.active === false || pkg === "paused") ? "paused" : "active";
    var sslWhen = sslState === "not_configured" ? null : lastRun;
    var sentryStatus = slug ? ("Linked (" + slug + ")") : "-";
    var backup = backupCheckRow(src, now);
    checks.push(serviceCheckRow(
      "uptime",
      "Uptime check",
      uptimeCheckSchedule(src),
      uptimeState,
      lastRun,
      uptimeStatusNote(src, latest),
      ""
    ));
    checks.push(serviceCheckRow(
      "sentry",
      "Error tracking",
      "Hourly (Mon-Fri)",
      sentryState,
      null,
      sentryStatus,
      sentryStatus
    ));
    checks.push(serviceCheckRow(
      "ssl",
      "SSL certificate expiry",
      "Daily",
      sslState,
      sslWhen,
      sslStatus,
      sslStatus
    ));
    checks.push(serviceCheckRow(
      "audit",
      "Security & maintenance audit",
      "Fortnightly (Tue)",
      auditState,
      null,
      auditState === "active" ? "Scheduled" : "-",
      ""
    ));
    checks.push(backup);
    (templates || []).forEach(function (row) {
      var due;
      if (!row || row.enabled === false) return;
      if (row.service_id && src.id && row.service_id !== src.id) return;
      due = row.next_due_at || null;
      checks.push(serviceCheckRow(
        "template:" + (row.id || row.title || String(checks.length)),
        row.title || "Maintenance template",
        cadenceLabel(row.cadence),
        "active",
        due,
        due ? ("Next due " + formatBrisbane(due)) : "Scheduled",
        ""
      ));
    });
    return checks;
  }

  function assignedPillText(row, staff) {
    if (!row || !row.assigned_to) return "Unassigned";
    return "Assigned: " + assigneeLabel(row, staff);
  }

  function ownerPillText(row) {
    if (!row || !row.owner_id) return "No owner";
    return "Owner: " + (row.owner_name || "Owner");
  }

  function handoffEventItems(data, role) {
    return asRows(data).map(function (row) {
      var src = row || {};
      var note = src.note || "";
      if (!canSeeInternalNotes(role)) note = "";
      return {
        id: src.id,
        handoffId: src.handoff_id || null,
        ticketId: src.ticket_id || null,
        workItemId: src.work_item_id || null,
        bot: src.bot || "",
        eventType: src.event_type || "",
        actorType: src.actor_type || "",
        actorLabel: src.actor_label || "",
        note: note,
        at: src.created_at || null
      };
    });
  }

  var SITE_FLOW_STATUSES = ["healthy", "degraded", "down", "paused", "client_managed"];
  var SITE_FLOW_STATUS_LABELS = {
    healthy: "Healthy",
    degraded: "Degraded",
    down: "Down",
    paused: "Paused",
    client_managed: "Client-managed",
    unknown: "Unknown"
  };
  var SITE_FLOW_PROVIDERS = ["cloudflare", "lovable", "ionos", "ventraip", "other"];
  var SITE_FLOW_PROVIDER_LABELS = {
    cloudflare: "Cloudflare",
    lovable: "Lovable",
    ionos: "IONOS",
    ventraip: "VentraIP",
    other: "Other"
  };
  var HEALTH_SCORE_BANDS = ["excellent", "good", "attention", "action"];
  var SCORE_CAP = 25;
  var BACKUP_FAIL_CAP_MS = 48 * HOUR;

  function siteFlowStatus(row) {
    var src = row || {};
    var health = String(src.health_status || "").toLowerCase();
    if (monitoringPaused(src) || maintenancePackage(src.maintenance_package) === "paused" || accountStatus(src.account_status) === "paused") return "paused";
    if (accountStatus(src.account_status) === "client_managed" || maintenancePackage(src.maintenance_package) === "client_managed") return "client_managed";
    if (health === "healthy" || health === "degraded" || health === "down") return health;
    return "unknown";
  }

  function siteFlowStatusLabel(value) {
    var key = String(value || "").trim().toLowerCase();
    return SITE_FLOW_STATUS_LABELS[key] || "Unknown";
  }

  function providerFromText(value) {
    var blob = String(value == null ? "" : value).toLowerCase();
    if (!blob) return "";
    if (blob.indexOf("lovable") >= 0) return "lovable";
    if (blob.indexOf("cloudflare") >= 0) return "cloudflare";
    if (blob.indexOf("ionos") >= 0) return "ionos";
    if (blob.indexOf("ventraip") >= 0) return "ventraip";
    return "";
  }

  function siteProvider(row) {
    var src = row || {};
    var structured = providerFromText(src.hosting_provider) || providerFromText(src.platform) || providerFromText(src.provider) || providerFromText(src.dns_host);
    if (structured) return structured;
    if (src.lovable_project_id) return "lovable";
    return providerFromText([src.name, src.live_url, src.repo_url].join(" ")) || "other";
  }

  function accountLevelMonitoringNote(row) {
    var status = accountStatus(row && row.account_status);
    if (status === "paused") return "This site is paused at the account level. The monitoring toggle cannot resume it.";
    if (status === "client_managed") return "This account is client-managed. The monitoring toggle cannot resume it.";
    return "";
  }

  function siteMonitoringControl(row, role) {
    var src = row || {};
    var paused = monitoringPaused(src) || maintenancePackage(src.maintenance_package) === "paused" || accountStatus(src.account_status) === "paused";
    var accountNote = accountLevelMonitoringNote(src);
    if (accountNote) {
      return {
        paused: true,
        actionable: false,
        label: "Resume monitoring",
        note: accountNote
      };
    }
    if (paused && monitoringPaused(src) && role !== "owner") {
      return {
        paused: true,
        actionable: false,
        label: "Resume monitoring",
        note: "Monitoring is paused. Only an owner can resume it."
      };
    }
    return {
      paused: paused,
      actionable: true,
      label: paused ? "Resume monitoring" : "Pause monitoring",
      note: ""
    };
  }

  function resumeMonitoringPlan(row) {
    var src = row || {};
    return {
      monitoringPaused: false,
      restorePackage: maintenancePackage(src.maintenance_package) === "paused" ? "full_monitoring" : null
    };
  }

  function siteProviderLabel(value) {
    var key = String(value || "").trim().toLowerCase();
    return SITE_FLOW_PROVIDER_LABELS[key] || "Other";
  }

  function healthScoreBand(score) {
    var n = Number(score);
    if (!isFinite(n)) return "action";
    if (n >= 90) return "excellent";
    if (n >= 80) return "good";
    if (n >= 70) return "attention";
    return "action";
  }

  function healthScoreBandLabel(band) {
    if (band === "excellent") return "Excellent";
    if (band === "good") return "Good";
    if (band === "attention") return "Attention Required";
    return "Action Required";
  }

  function healthScoreBadgeText(view) {
    var src = view || {};
    if (src.score == null) return "Site Care Score: pending";
    return "Site Care Score: " + src.score + "/100";
  }

  function pillarScoreAvailability(row) {
    var health = String((row && row.health_status) || "").toLowerCase();
    var tested = !!(row && row.last_health_check_at) || health === "healthy" || health === "degraded" || health === "down";
    var points = 0;
    if (!tested) return { key: "availability", tested: false, points: 0, max: 25 };
    if (health === "healthy") points = 25;
    else if (health === "degraded") points = 12;
    return { key: "availability", tested: true, points: points, max: 25 };
  }

  function pillarScoreSecurity(row, now) {
    var src = row || {};
    var sslAt = src.ssl_expires_at ? new Date(src.ssl_expires_at).getTime() : NaN;
    var slug = sentrySlugValue(src);
    var tested = !isNaN(sslAt) || !!slug;
    var points = 0;
    var current = typeof now === "number" ? now : Date.now();
    if (!tested) return { key: "security", tested: false, points: 0, max: 20 };
    if (!isNaN(sslAt) && sslAt > current) points += 10;
    if (slug) points += 10;
    else if (!isNaN(sslAt) && sslAt > current) points = 20;
    if (points > 20) points = 20;
    return { key: "security", tested: true, points: points, max: 20 };
  }

  function pillarScoreBackup(row, now) {
    var src = row || {};
    var status = String(src.last_backup_status || "").toLowerCase();
    var at = src.last_backup_at ? new Date(src.last_backup_at).getTime() : NaN;
    var tested = !!(src.last_backup_at || src.last_backup_status);
    var current = typeof now === "number" ? now : Date.now();
    var points = 0;
    if (!tested) return { key: "backups", tested: false, points: 0, max: 20 };
    if (status === "success" && !isNaN(at) && current - at <= BACKUP_OVERDUE_MS) points = 20;
    else if (status === "success") points = 10;
    return { key: "backups", tested: true, points: points, max: 20 };
  }

  function pillarScorePerformance(row, extras) {
    var src = row || {};
    var extra = extras || {};
    var latency = extra.latencyMs != null && extra.latencyMs !== "" ? extra.latencyMs : src.last_latency_ms;
    var n = Number(latency);
    var threshold = Number(src.degraded_ms_threshold);
    var points = 0;
    if (latency == null || latency === "" || !isFinite(n) || n < 0) {
      return { key: "performance", tested: false, points: 0, max: 15 };
    }
    if (!isFinite(threshold) || threshold <= 0) threshold = 1500;
    if (n <= threshold) points = 15;
    else if (n <= threshold * 2) points = 8;
    return { key: "performance", tested: true, points: points, max: 15 };
  }

  function journeyFailed(journey) {
    var status = String((journey && (journey.last_status || journey.status)) || "").toLowerCase();
    return status === "failed" || status === "failing" || status === "error";
  }

  function journeysForService(journeys, serviceId) {
    return (journeys || []).filter(function (row) {
      return row && (!serviceId || row.service_id === serviceId);
    });
  }

  function pillarScoreJourneys(journeys) {
    var rows = journeys || [];
    var passed = 0;
    var failed = 0;
    if (!rows.length) return { key: "journeys", tested: false, points: 0, max: 15 };
    rows.forEach(function (row) {
      var status = String((row && (row.last_status || row.status)) || "").toLowerCase();
      if (status === "passed" || status === "passing" || status === "ok") passed += 1;
      if (journeyFailed(row)) failed += 1;
    });
    if (!passed && !failed) return { key: "journeys", tested: false, points: 0, max: 15 };
    if (failed === 0 && passed > 0) return { key: "journeys", tested: true, points: 15, max: 15 };
    if (passed > 0) return { key: "journeys", tested: true, points: 7, max: 15 };
    return { key: "journeys", tested: true, points: 0, max: 15 };
  }

  function pillarScoreDomain(row, now) {
    var src = row || {};
    var sslAt = src.ssl_expires_at ? new Date(src.ssl_expires_at).getTime() : NaN;
    var domainAt = src.domain_expires_at ? new Date(src.domain_expires_at).getTime() : NaN;
    var current = typeof now === "number" ? now : Date.now();
    var sslOk;
    var domainOk;
    if (isNaN(sslAt) && isNaN(domainAt)) return { key: "domain", tested: false, points: 0, max: 5 };
    sslOk = isNaN(sslAt) || sslAt > current + 14 * DAY;
    domainOk = isNaN(domainAt) || domainAt > current + 30 * DAY;
    if (sslOk && domainOk) return { key: "domain", tested: true, points: 5, max: 5 };
    if ((!isNaN(sslAt) && sslAt > current) || (!isNaN(domainAt) && domainAt > current)) {
      return { key: "domain", tested: true, points: 2, max: 5 };
    }
    return { key: "domain", tested: true, points: 0, max: 5 };
  }

  function siteHealthScore(row, extras, now) {
    var src = row || {};
    var extra = extras || {};
    var current = typeof now === "number" ? now : Date.now();
    var journeys = extra.journeys || src.journeys || [];
    var pillars = [
      pillarScoreAvailability(src),
      pillarScoreSecurity(src, current),
      pillarScoreBackup(src, current),
      pillarScorePerformance(src, extra),
      pillarScoreJourneys(journeysForService(journeys, src.id)),
      pillarScoreDomain(src, current)
    ];
    var score = 0;
    var tested = 0;
    var sslAt = src.ssl_expires_at ? new Date(src.ssl_expires_at).getTime() : NaN;
    var backupAt = src.last_backup_at ? new Date(src.last_backup_at).getTime() : NaN;
    var backupFailed = String(src.last_backup_status || "").toLowerCase() === "failed";
    var capped = false;
    var reasons = [];
    pillars.forEach(function (pillar) {
      score += pillar.points;
      if (pillar.tested) tested += 1;
    });
    if (String(src.health_status || "").toLowerCase() === "down") {
      capped = true;
      reasons.push("Active site outage");
    }
    if (!isNaN(sslAt) && sslAt < current) {
      capped = true;
      reasons.push("Expired SSL certificate");
    }
    if (backupFailed && (isNaN(backupAt) || current - backupAt > BACKUP_FAIL_CAP_MS)) {
      capped = true;
      reasons.push("Failed backup older than 48 hours");
    }
    if (capped && score > SCORE_CAP) score = SCORE_CAP;
    if (score < 0) score = 0;
    if (score > 100) score = 100;
    return {
      score: score,
      band: healthScoreBand(score),
      bandLabel: healthScoreBandLabel(healthScoreBand(score)),
      coverage: tested,
      coverageLabel: "Coverage: " + tested + " of 6 pillars active",
      capped: capped,
      reasons: reasons,
      pillars: pillars
    };
  }

  function matchesSiteQuery(row, query) {
    var q = String(query || "").toLowerCase().trim();
    var hay;
    if (!q) return true;
    hay = [row && row.name, row && row.code, row && row.owner_bot, row && row.live_url, row && row.dns_host, row && row.sentry_project_slug]
      .join(" ")
      .toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function filterSiteFlows(rows, opts) {
    var o = opts || {};
    var status = String(o.status || "").trim().toLowerCase();
    var tier = String(o.tier || "").trim().toLowerCase();
    var provider = String(o.provider || "").trim().toLowerCase();
    var healthcare = o.healthcare;
    return filterServices(rows, o).filter(function (row) {
      if (status && siteFlowStatus(row) !== status) return false;
      if (tier && !filterTierMatch(row.subscription_tier, tier)) return false;
      if (provider && siteProvider(row) !== provider) return false;
      if (healthcare === true && row.is_healthcare !== true) return false;
      if (healthcare === false && row.is_healthcare === true) return false;
      if (!matchesSiteQuery(row, o.q)) return false;
      return true;
    });
  }

  function expirySoon(value, days, now) {
    var at;
    var current;
    if (value == null || value === "") return false;
    at = new Date(value).getTime();
    if (isNaN(at)) return false;
    current = typeof now === "number" ? now : Date.now();
    return at < current + days * DAY;
  }

  function attentionQueue(rows, extras, now) {
    var extra = extras || {};
    var current = typeof now === "number" ? now : Date.now();
    var journeys = extra.journeys || [];
    var items = [];
    (rows || []).forEach(function (row) {
      var status;
      var siteJourneys;
      var failed;
      if (!row || row.active === false) return;
      status = siteFlowStatus(row);
      if (status === "down" || row.health_status === "down") {
        items.push({
          id: row.id + ":down",
          serviceId: row.id,
          kind: "down",
          tone: "bad",
          title: (row.name || row.code || "Site") + " is down",
          detail: "Broken check. Open the site to triage."
        });
      } else if (status === "degraded" || row.health_status === "degraded") {
        items.push({
          id: row.id + ":degraded",
          serviceId: row.id,
          kind: "degraded",
          tone: "warn",
          title: (row.name || row.code || "Site") + " is degraded",
          detail: "A check is below target."
        });
      }
      if (expirySoon(row.ssl_expires_at, 14, current)) {
        items.push({
          id: row.id + ":ssl",
          serviceId: row.id,
          kind: "ssl",
          tone: "bad",
          title: (row.name || row.code || "Site") + " SSL expiry",
          detail: expiryPhrase(row.ssl_expires_at, 14, current)
        });
      }
      if (expirySoon(row.domain_expires_at, 30, current)) {
        items.push({
          id: row.id + ":domain",
          serviceId: row.id,
          kind: "domain",
          tone: "warn",
          title: (row.name || row.code || "Site") + " domain expiry",
          detail: expiryPhrase(row.domain_expires_at, 30, current)
        });
      }
      if (String(row.last_backup_status || "").toLowerCase() === "failed" || (row.last_backup_at && current - new Date(row.last_backup_at).getTime() > BACKUP_OVERDUE_MS)) {
        items.push({
          id: row.id + ":backup",
          serviceId: row.id,
          kind: "backup",
          tone: "bad",
          title: (row.name || row.code || "Site") + " backup needs attention",
          detail: backupAgeLabel(row, current)
        });
      }
      if (asCount(row.open_tickets) > 0) {
        items.push({
          id: row.id + ":tickets",
          serviceId: row.id,
          kind: "tickets",
          tone: "warn",
          title: (row.name || row.code || "Site") + " has open tickets",
          detail: countPhrase(row.open_tickets, "open ticket", "open tickets")
        });
      }
      siteJourneys = journeysForService(journeys, row.id);
      failed = siteJourneys.filter(journeyFailed);
      if (failed.length) {
        items.push({
          id: row.id + ":journey",
          serviceId: row.id,
          kind: "journey",
          tone: "bad",
          title: (row.name || row.code || "Site") + " journey failed",
          detail: countPhrase(failed.length, "failed journey", "failed journeys")
        });
      }
    });
    return items;
  }

  function backupAgeLabel(row, now) {
    var src = row || {};
    var at = src.last_backup_at ? new Date(src.last_backup_at).getTime() : NaN;
    var current = typeof now === "number" ? now : Date.now();
    var status = backupStatusLabel(src.last_backup_status);
    var hours;
    if (isNaN(at) && !status) return "No backup recorded";
    if (isNaN(at)) return status || "No backup recorded";
    hours = Math.max(0, Math.floor((current - at) / HOUR));
    if (hours < 1) return (status || "Recorded") + ", under 1 hour ago";
    if (hours === 1) return (status || "Recorded") + ", 1 hour ago";
    if (hours < 48) return (status || "Recorded") + ", " + hours + " hours ago";
    return (status || "Recorded") + ", " + Math.floor(hours / 24) + " days ago";
  }

  function restoreDrillAt(row) {
    var src = row && typeof row === "object" ? row : {};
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
    var opts = options && typeof options === "object" ? options : {};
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

  function restoreDrillBadgeClass(view) {
    var tone = view && view.tone;
    if (tone === "ok") return "b-verified";
    if (tone === "bad") return "b-failed";
    return "b-unknown";
  }

  function validateClientInvite(input) {
    var src = input || {};
    var email = String(src.email == null ? "" : src.email).trim().toLowerCase();
    var name = String(src.displayName == null ? (src.display_name == null ? "" : src.display_name) : src.displayName).trim();
    var errors = [];
    if (!email || email.length > 254 || email.indexOf("@") < 1 || email.indexOf(" ") >= 0) errors.push("Enter a valid client email.");
    if (name.length > 120) errors.push("Display name must be 120 characters or fewer.");
    var serviceIds = Array.isArray(src.serviceIds) ? src.serviceIds.filter(Boolean) : [];
    if (src.serviceId) serviceIds = [src.serviceId].concat(serviceIds.filter(function (id) { return id !== src.serviceId; }));
    if (!serviceIds.length) errors.push("Choose a service.");
    return {
      ok: errors.length === 0,
      errors: errors,
      email: email,
      displayName: name || null,
      serviceId: serviceIds[0] || null,
      serviceIds: serviceIds
    };
  }

  function staffInviteClientArgs(item) {
    var src = item || {};
    var ids = Array.isArray(src.serviceIds) && src.serviceIds.length ? src.serviceIds : (src.serviceId ? [src.serviceId] : []);
    return {
      p_email: src.email,
      p_display_name: src.displayName || null,
      p_service_ids: ids
    };
  }

  function staffInviteClientBody(item) {
    var src = item || {};
    if (src.resendOnly === true) {
      return { email: src.email, resend_only: true };
    }
    return {
      email: src.email,
      display_name: src.displayName || null,
      service_ids: Array.isArray(src.serviceIds) ? src.serviceIds : (src.serviceId ? [src.serviceId] : [])
    };
  }

  function inviteEmailResultMessage(payload) {
    var src = payload && typeof payload === "object" ? payload : {};
    if (src.email_sent === false) {
      return src.warning || src.message || "The invite was saved, but the email was not sent.";
    }
    if (src.email_sent === true) return "Invite email sent.";
    return "Portal invite saved.";
  }

  function staffSetClientAccessArgs(clientUserId, serviceId, revoke) {
    return {
      p_client_user_id: clientUserId,
      p_service_id: serviceId,
      p_revoke: revoke === true
    };
  }

  function staffListJourneysArgs(serviceId) {
    return { p_service_id: serviceId || null };
  }

  function staffUpsertJourneyArgs(journey, enabled) {
    var src = journey || {};
    var args = {
      p_id: src.id || null,
      p_enabled: enabled == null ? (src.enabled == null ? null : src.enabled === true) : enabled === true
    };
    if (src.serviceId || src.service_id) args.p_service_id = src.serviceId || src.service_id;
    if (src.journeyKey || src.journey_key) args.p_journey_key = src.journeyKey || src.journey_key;
    if (src.name) args.p_name = src.name;
    if (src.template) args.p_template = src.template;
    if (src.targetUrl || src.target_url) args.p_target_url = src.targetUrl || src.target_url;
    if (src.intervalMinutes != null || src.interval_minutes != null) {
      args.p_interval_minutes = Number(src.intervalMinutes == null ? src.interval_minutes : src.intervalMinutes);
    }
    if (src.isCritical != null || src.is_critical != null) args.p_is_critical = (src.isCritical == null ? src.is_critical : src.isCritical) === true;
    return args;
  }

  function validateJourneyEditor(input) {
    var src = input || {};
    var errors = [];
    var name = String(src.name == null ? "" : src.name).trim();
    var key = String(src.journeyKey == null ? (src.journey_key == null ? "" : src.journey_key) : src.journeyKey).trim().toLowerCase();
    var template = String(src.template == null ? "" : src.template).trim();
    var url = optionalHttps(src.targetUrl == null ? src.target_url : src.targetUrl, "Target URL");
    var intervalParsed = parseOptionalInt(src.intervalMinutes == null ? src.interval_minutes : src.intervalMinutes);
    var interval = intervalParsed.value;
    if (!name || name.length > 120) errors.push("Journey name must be between 1 and 120 characters.");
    if (!JOURNEY_KEY.test(key)) errors.push("Journey key must be lowercase letters, numbers or hyphens.");
    if (JOURNEY_TEMPLATES.indexOf(template) < 0) errors.push("Choose a journey template.");
    if (!url.ok || !url.value) errors.push(url.error || "Target URL must start with https://.");
    if (src.intervalMinutes != null && String(src.intervalMinutes).trim() !== "") {
      if (!intervalParsed.ok || interval < 15 || interval > 1440) errors.push("Interval must be between 15 and 1440 minutes.");
    } else {
      interval = 360;
    }
    return {
      ok: errors.length === 0,
      errors: errors,
      id: src.id || null,
      serviceId: src.serviceId || src.service_id || null,
      journeyKey: key || null,
      name: name || null,
      template: template || null,
      targetUrl: url.value,
      intervalMinutes: interval,
      enabled: src.enabled === true,
      isCritical: src.isCritical !== false && src.is_critical !== false
    };
  }

  function staffDeleteJourneyArgs(journeyId) {
    return { p_journey_id: journeyId || null };
  }

  function staffListJourneyRunsArgs(journeyId, limit) {
    var n = parseInt(limit, 10);
    if (!isFinite(n) || n < 1) n = 20;
    if (n > 100) n = 100;
    return { p_journey_id: journeyId || null, p_limit: n };
  }

  function staffJourneyEvidenceUrl(base) {
    return String(base || "").replace(/\/+$/, "") + "/functions/v1/staff-journey-evidence-url";
  }

  function staffRunJourneyNowUrl(base) {
    return String(base || "").replace(/\/+$/, "") + "/functions/v1/staff-run-journey-now";
  }

  function staffInviteClientUrl(base) {
    return String(base || "").replace(/\/+$/, "") + "/functions/v1/staff-invite-client-user";
  }

  function journeyRunStatusLabel(status) {
    var key = String(status || "").trim().toLowerCase();
    if (key === "queued" || key === "triggered") return key;
    return key || "unknown";
  }

  function staffListAlertsArgs(status, unacknowledgedOnly, limit) {
    var n = parseInt(limit, 10);
    if (!isFinite(n) || n < 1) n = 50;
    if (n > 200) n = 200;
    return {
      p_status: status || null,
      p_unacknowledged_only: unacknowledgedOnly === true,
      p_limit: n
    };
  }

  function staffAcknowledgeAlertArgs(alertId) {
    return { p_alert_id: alertId || null };
  }

  function staffBulkAcknowledgeAlertsArgs(alertIds, dismiss) {
    return {
      p_alert_ids: Array.isArray(alertIds) ? alertIds.filter(Boolean) : [],
      p_dismiss: dismiss === true
    };
  }

  function staffSetClientStatusArgs(clientUserId, status) {
    return {
      p_client_user_id: clientUserId || null,
      p_status: status || null
    };
  }

  function unacknowledgedAlertCount(rows) {
    return (rows || []).filter(function (row) {
      return row && !row.acknowledged_at && row.dismissed !== true;
    }).length;
  }

  function assignedClientServices(client) {
    var src = client || {};
    if (Array.isArray(src.services)) {
      return src.services.map(function (item) {
        if (!item) return null;
        if (typeof item === "string") return { service_id: item, code: "", name: item };
        return {
          service_id: item.service_id || item.id || "",
          code: item.code || "",
          name: item.name || ""
        };
      }).filter(function (item) { return item && item.service_id; });
    }
    return [];
  }

  function assignedServiceLabels(client, access, services) {
    var assigned = assignedClientServices(client);
    if (assigned.length) {
      return assigned.map(function (item) {
        return item.name || item.code || item.service_id;
      }).filter(Boolean);
    }
    var ids = (access || []).filter(function (row) {
      return row && row.client_user_id === client.id && !row.revoked_at;
    }).map(function (row) { return row.service_id; });
    if (Array.isArray(client.service_ids)) ids = client.service_ids;
    return ids.map(function (id) {
      var match = (services || []).filter(function (svc) { return svc.id === id; })[0];
      return match ? (match.name || match.code || id) : id;
    });
  }

  function pauseMonitoringConfirm(name) {
    return "Pause uptime monitoring for " + (name || "this site") + "? Checks will skip this service until it is resumed.";
  }

  function resumeMonitoringConfirm(name) {
    return "Resume uptime monitoring for " + (name || "this site") + "?";
  }

  function rpcMissing(error) {
    var blob;
    var lower;
    if (!error) return false;
    if (typeof error === "string") blob = error;
    else blob = [error.code, error.message, error.details, error.hint].filter(Boolean).join(" ");
    lower = String(blob).toLowerCase();
    return lower.indexOf("unknown rpc") >= 0
      || lower.indexOf("could not find the function") >= 0
      || lower.indexOf("pgrst202") >= 0
      || lower.indexOf("42883") >= 0;
  }

  return {
    HOUR: HOUR,
    DAY: DAY,
    HANDOFF_MAX: HANDOFF_MAX,
    POLL_MS: POLL_MS,
    HANDOFF_BOTS: HANDOFF_BOTS,
    HANDOFF_STATUSES: HANDOFF_STATUSES,
    statusLabel: statusLabel,
    REALTIME_TABLES: REALTIME_TABLES,
    WAKE_NOTE: WAKE_NOTE,
    DESTRUCTIVE_NOTE: DESTRUCTIVE_NOTE,
    DESTRUCTIVE_CONFIRM: DESTRUCTIVE_CONFIRM,
    HANDOFF_CLOSE_TICKET: HANDOFF_CLOSE_TICKET,
    HANDOFF_CLOSE_WORK: HANDOFF_CLOSE_WORK,
    STALE_COUNTS: STALE_COUNTS,
    LIVE_LABEL: LIVE_LABEL,
    VIEWER_LIVE_LABEL: VIEWER_LIVE_LABEL,
    PROJECT_STATUSES: PROJECT_STATUSES,
    RPC_ERRORS: RPC_ERRORS,
    WITH_BOT: WITH_BOT,
    formatBrisbane: formatBrisbane,
    formatMonitorCheck: formatMonitorCheck,
    monitorStaleState: monitorStaleState,
    isChat: isChat,
    countModel: countModel,
    isAssignedToMe: isAssignedToMe,
    matchesAge: matchesAge,
    filterTickets: filterTickets,
    canDecideHandoff: canDecideHandoff,
    isProposed: isProposed,
    validateHandoff: validateHandoff,
    charCountLabel: charCountLabel,
    channelNeedsPoll: channelNeedsPoll,
    assignTicketArgs: assignTicketArgs,
    createHandoffArgs: createHandoffArgs,
    decideHandoffArgs: decideHandoffArgs,
    timelineArgs: timelineArgs,
    botOptions: botOptions,
    ownerBotFor: ownerBotFor,
    assigneeValue: assigneeValue,
    assigneeLabel: assigneeLabel,
    handoffItems: handoffItems,
    timelineItems: timelineItems,
    formatAge: formatAge,
    validateReason: validateReason,
    validateReplyBody: validateReplyBody,
    requeuePrefill: requeuePrefill,
    canCancelHandoff: canCancelHandoff,
    canRequeueHandoff: canRequeueHandoff,
    ownerBotWarning: ownerBotWarning,
    customerReplied: customerReplied,
    isOverdueTicket: isOverdueTicket,
    applyCountFilter: applyCountFilter,
    inboundAlert: inboundAlert,
    assigneeChoices: assigneeChoices,
    listHandoffsArgs: listHandoffsArgs,
    cancelHandoffArgs: cancelHandoffArgs,
    requeueHandoffArgs: requeueHandoffArgs,
    chatReplyArgs: chatReplyArgs,
    emailReplyArgs: emailReplyArgs,
    invokeMessage: invokeMessage,
    SERVICE_TYPES: SERVICE_TYPES,
    SERVICE_TYPE_LABELS: SERVICE_TYPE_LABELS,
    HEALTH_STATUSES: HEALTH_STATUSES,
    WORK_KINDS: WORK_KINDS,
    WORK_STATUSES: WORK_STATUSES,
    WORK_PRIORITIES: WORK_PRIORITIES,
    RELEASE_ENVS: RELEASE_ENVS,
    RELEASE_STATUSES: RELEASE_STATUSES,
    CADENCES: CADENCES,
    ATTACHMENT_MIMES: ATTACHMENT_MIMES,
    ATTACHMENT_MAX: ATTACHMENT_MAX,
    serviceTypeLabel: serviceTypeLabel,
    healthClass: healthClass,
    asCount: asCount,
    countPhrase: countPhrase,
    serviceNeedsAttention: serviceNeedsAttention,
    filterServices: filterServices,
    groupServices: groupServices,
    lastReleaseLabel: lastReleaseLabel,
    serviceRollup: serviceRollup,
    expiryPhrase: expiryPhrase,
    httpsUrl: httpsUrl,
    optionalHttps: optionalHttps,
    brisbaneInputToIso: brisbaneInputToIso,
    listServicesArgs: listServicesArgs,
    monitoringPaused: monitoringPaused,
    sentryPillText: sentryPillText,
    serviceDetailArgs: serviceDetailArgs,
    validateServiceEditor: validateServiceEditor,
    upsertServiceArgs: upsertServiceArgs,
    serviceSaveError: serviceSaveError,
    validateHealth: validateHealth,
    recordHealthArgs: recordHealthArgs,
    listWorkItemsArgs: listWorkItemsArgs,
    filterWorkItems: filterWorkItems,
    validateWorkItem: validateWorkItem,
    createWorkItemArgs: createWorkItemArgs,
    updateWorkItemArgs: updateWorkItemArgs,
    addChecklistItem: addChecklistItem,
    toggleChecklistItem: toggleChecklistItem,
    validateComment: validateComment,
    addCommentArgs: addCommentArgs,
    validateAttachment: validateAttachment,
    registerAttachmentArgs: registerAttachmentArgs,
    listAttachmentsArgs: listAttachmentsArgs,
    TICKET_ATTACHMENT_SELECT: TICKET_ATTACHMENT_SELECT,
    displayAttachmentName: displayAttachmentName,
    formatFileSize: formatFileSize,
    ticketAttachmentBadge: ticketAttachmentBadge,
    ticketAttachmentRows: ticketAttachmentRows,
    staffAttachmentUrl: staffAttachmentUrl,
    staffSignedDownloadUrl: staffSignedDownloadUrl,
    workloadRows: workloadRows,
    listReleasesArgs: listReleasesArgs,
    validateRelease: validateRelease,
    createReleaseArgs: createReleaseArgs,
    updateReleaseArgs: updateReleaseArgs,
    validateMaintenance: validateMaintenance,
    upsertMaintenanceArgs: upsertMaintenanceArgs,
    maintenanceResultLabel: maintenanceResultLabel,
    validateStep: validateStep,
    createWorkItemHandoffArgs: createWorkItemHandoffArgs,
    resultLinkItems: resultLinkItems,
    handoffTargetLabel: handoffTargetLabel,
    clampLimit: clampLimit,
    clampOffset: clampOffset,
    pageWindow: pageWindow,
    searchTicketsArgs: searchTicketsArgs,
    searchWorkItemsArgs: searchWorkItemsArgs,
    expiryBadge: expiryBadge,
    uniqueAttachmentPath: uniqueAttachmentPath,
    rpcErrorMessage: rpcErrorMessage,
    formatProjectProgress: formatProjectProgress,
    formatProjectCounts: formatProjectCounts,
    needsCloseWarning: needsCloseWarning,
    liveLabel: liveLabel,
    canSeeInternalNotes: canSeeInternalNotes,
    validateProject: validateProject,
    createProjectArgs: createProjectArgs,
    updateProjectArgs: updateProjectArgs,
    listProjectsArgs: listProjectsArgs,
    listHealthChecksArgs: listHealthChecksArgs,
    listHandoffEventsArgs: listHandoffEventsArgs,
    updateStaffArgs: updateStaffArgs,
    handoffEventItems: handoffEventItems,
    GOOGLE_SIGNIN_ERROR: GOOGLE_SIGNIN_ERROR,
    googleSignInIntent: googleSignInIntent,
    googleSignInHref: googleSignInHref,
    isOpenTicket: isOpenTicket,
    isOpenWorkItem: isOpenWorkItem,
    isOverdueWorkItem: isOverdueWorkItem,
    priorityRank: priorityRank,
    jobIsOverdue: jobIsOverdue,
    sortMyJobs: sortMyJobs,
    filterMyJobs: filterMyJobs,
    myJobsOpenCount: myJobsOpenCount,
    assigneeQuery: assigneeQuery,
    myJobsQuery: myJobsQuery,
    assignedPillText: assignedPillText,
    ownerPillText: ownerPillText,
    OWNER_TABS: OWNER_TABS,
    STAFF_TABS: STAFF_TABS,
    OWNER_ONLY_TABS: OWNER_ONLY_TABS,
    MY_JOBS_OWNER_SUB: MY_JOBS_OWNER_SUB,
    MY_JOBS_SCOPED_SUB: MY_JOBS_SCOPED_SUB,
    isOwnerRole: isOwnerRole,
    defaultDashboardTab: defaultDashboardTab,
    allowedDashboardTabs: allowedDashboardTabs,
    hiddenDashboardTabs: hiddenDashboardTabs,
    tabAllowed: tabAllowed,
    resolveDashboardTab: resolveDashboardTab,
    myJobsSubtitle: myJobsSubtitle,
    canAssignJobs: canAssignJobs,
    canManageCatalog: canManageCatalog,
    MAINTENANCE_PACKAGES: MAINTENANCE_PACKAGES,
    MAINTENANCE_PACKAGE_LABELS: MAINTENANCE_PACKAGE_LABELS,
    MAINTENANCE_NOTES_MAX: MAINTENANCE_NOTES_MAX,
    CADENCE_LABELS: CADENCE_LABELS,
    canEditServiceMaintenance: canEditServiceMaintenance,
    maintenancePackage: maintenancePackage,
    maintenancePackageLabel: maintenancePackageLabel,
    maintenancePackageClass: maintenancePackageClass,
    maintenancePackageOptions: maintenancePackageOptions,
    updateServiceMaintenanceArgs: updateServiceMaintenanceArgs,
    cadenceLabel: cadenceLabel,
    checkStateLabel: checkStateLabel,
    sslCheckStatus: sslCheckStatus,
    buildServiceChecks: buildServiceChecks,
    ACCOUNT_STATUSES: ACCOUNT_STATUSES,
    ACCOUNT_STATUS_LABELS: ACCOUNT_STATUS_LABELS,
    SUBSCRIPTION_TIERS: SUBSCRIPTION_TIERS,
    SUBSCRIPTION_TIER_LABELS: SUBSCRIPTION_TIER_LABELS,
    BACKUP_OVERDUE_MS: BACKUP_OVERDUE_MS,
    accountStatus: accountStatus,
    accountStatusLabel: accountStatusLabel,
    accountStatusClass: accountStatusClass,
    subscriptionTier: subscriptionTier,
    subscriptionTierLabel: subscriptionTierLabel,
    subscriptionTierClass: subscriptionTierClass,
    formatMsThreshold: formatMsThreshold,
    backupStatusLabel: backupStatusLabel,
    latestHealthCheck: latestHealthCheck,
    SITE_FLOW_STATUSES: SITE_FLOW_STATUSES,
    SITE_FLOW_PROVIDERS: SITE_FLOW_PROVIDERS,
    HEALTH_SCORE_BANDS: HEALTH_SCORE_BANDS,
    siteFlowStatus: siteFlowStatus,
    siteFlowStatusLabel: siteFlowStatusLabel,
    siteProvider: siteProvider,
    siteProviderLabel: siteProviderLabel,
    accountLevelMonitoringNote: accountLevelMonitoringNote,
    siteMonitoringControl: siteMonitoringControl,
    resumeMonitoringPlan: resumeMonitoringPlan,
    siteHealthScore: siteHealthScore,
    healthScoreBand: healthScoreBand,
    healthScoreBandLabel: healthScoreBandLabel,
    healthScoreBadgeText: healthScoreBadgeText,
    filterSiteFlows: filterSiteFlows,
    attentionQueue: attentionQueue,
    backupAgeLabel: backupAgeLabel,
    restoreDrillAt: restoreDrillAt,
    latestRestoreDrill: latestRestoreDrill,
    restoreDrillView: restoreDrillView,
    restoreDrillBadgeClass: restoreDrillBadgeClass,
    journeyFailed: journeyFailed,
    journeysForService: journeysForService,
    validateClientInvite: validateClientInvite,
    staffInviteClientArgs: staffInviteClientArgs,
    staffInviteClientBody: staffInviteClientBody,
    inviteEmailResultMessage: inviteEmailResultMessage,
    staffSetClientAccessArgs: staffSetClientAccessArgs,
    staffSetClientStatusArgs: staffSetClientStatusArgs,
    staffListJourneysArgs: staffListJourneysArgs,
    staffUpsertJourneyArgs: staffUpsertJourneyArgs,
    validateJourneyEditor: validateJourneyEditor,
    staffDeleteJourneyArgs: staffDeleteJourneyArgs,
    staffListJourneyRunsArgs: staffListJourneyRunsArgs,
    staffJourneyEvidenceUrl: staffJourneyEvidenceUrl,
    staffRunJourneyNowUrl: staffRunJourneyNowUrl,
    staffInviteClientUrl: staffInviteClientUrl,
    journeyRunStatusLabel: journeyRunStatusLabel,
    staffListAlertsArgs: staffListAlertsArgs,
    staffAcknowledgeAlertArgs: staffAcknowledgeAlertArgs,
    staffBulkAcknowledgeAlertsArgs: staffBulkAcknowledgeAlertsArgs,
    unacknowledgedAlertCount: unacknowledgedAlertCount,
    assignedClientServices: assignedClientServices,
    assignedServiceLabels: assignedServiceLabels,
    SERVICE_EDITOR_TIERS: SERVICE_EDITOR_TIERS,
    JOURNEY_TEMPLATES: JOURNEY_TEMPLATES,
    CLIENT_STATUSES: CLIENT_STATUSES,
    ALERT_STATUSES: ALERT_STATUSES,
    pauseMonitoringConfirm: pauseMonitoringConfirm,
    resumeMonitoringConfirm: resumeMonitoringConfirm,
    rpcMissing: rpcMissing,
    uptimeIntervalSeconds: uptimeIntervalSeconds,
    uptimeCadenceLabel: uptimeCadenceLabel,
    uptimeCadenceClass: uptimeCadenceClass,
    uptimeCheckSchedule: uptimeCheckSchedule
  };
});
