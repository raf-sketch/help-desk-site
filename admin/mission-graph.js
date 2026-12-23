/* Mission Control graph data.
   Pure helpers: nodes, edges, rings, flow, filters, packets, and safe labels.
   No DOM and no network. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.mg = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var DAY = 24 * 60 * 60 * 1000;
  var POLL_MS = 20000;
  var QUEUE_LIMIT = 40;
  var FILTERS = ["all", "bots", "services", "active24h", "alerts"];
  var VIEWS = ["mission", "jobs", "tickets", "work", "services", "alerts", "clients", "projects", "releases", "staff", "chats", "approvals", "with_bot", "workload"];
  var STATUSES = ["open", "accepted", "done", "blocked", "waiting-raf", "healthy", "degraded", "down", "alert", "paused"];
  var ALERT_STATUSES = ["down", "degraded", "alert", "blocked"];
  var STATUS_LABELS = {
    open: "Open",
    accepted: "Accepted",
    done: "Done",
    blocked: "Blocked",
    "waiting-raf": "Waiting on Raf",
    healthy: "Healthy",
    degraded: "Degraded",
    down: "Down",
    alert: "Alert",
    paused: "Paused"
  };
  var ROLE_COLOUR = {
    hub: "#F26A1B",
    ops: "#14B8A6",
    code: "#8B5CF6",
    security: "#F59E0B"
  };
  var HEALTH_COLOUR = {
    healthy: "#14B8A6",
    degraded: "#F59E0B",
    down: "#EF4444",
    paused: "#64748B",
    no_url: "#64748B",
    unknown: "#94A3B8"
  };
  var MISSION_VIEWS = ["brain", "wallboard", "flow"];
  var WALL_FILTERS = ["all", "healthy", "degraded", "down", "paused"];
  var BUSINESS_GROUPS = [
    { id: "arke", label: "Arke", codes: ["ARKEHELP", "ARKEIND", "ARKEBOT", "ARKEAEO", "ARKEGUARD", "ARKEHR"] },
    { id: "leads", label: "Lead Pages", codes: ["AMPHA", "ANDROPEAK", "CINCO", "CSA", "LOWT", "PEPTIDEDOC", "REVITACORE"] },
    { id: "health", label: "Health & Medical", codes: ["THIRDSPRING", "ALIQUOT", "PRECISELY", "BLOODWORK", "HEALTHWALLET"] },
    { id: "fligno", label: "Fligno & Platforms", codes: ["BLOCKSURE", "SUPPORTERHUB", "HLC", "SYNAPSTECH"] },
    { id: "infra", label: "Infrastructure", codes: ["INFRA_DNS", "INFRA_GHPAGES", "INFRA_RESEND", "INFRA_SUPABASE", "INFRA_LOVABLE"] },
    { id: "musk", label: "Musk Fleet", codes: ["HOLISTICSCRIPTS", "AUSSIEANGLER", "DMED", "DMWEIGHT", "DMHAIR", "DMLIBIDO", "MYOSPOTS", "ORIENTFREIGHT"] }
  ];
  var OWNER_GROUP = {
    "Help Desk": "arke",
    "Arke Bot": "arke",
    "Arke Industries": "arke",
    "HR Desk": "arke",
    "Lead Pages": "leads",
    "SEO Desk": "leads",
    "Cass And Suzie": "leads",
    "Aliquot Ops": "health",
    "Precisely Ops": "health",
    "Bloodwork Ops": "health",
    "Third Spring Desk": "health",
    "Fligno Desk": "fligno",
    "Synaps Ops": "fligno",
    "BTI": "fligno",
    "Blocksure": "fligno",
    "SupporterHub": "fligno",
    "Repo Desk": "infra",
    "Cursor Desk": "infra",
    "Grok Lovable": "infra",
    "Server Desk": "infra",
    "Site Security": "infra",
    "Musk": "musk",
    "Holistic Scripts": "musk",
    "Aussie Angler Desk": "musk",
    "SEO & AEO Desk": "musk",
    "Bti 2": "musk",
    "DoctorMatch Leads": "musk",
    "dr eggbot": "musk",
    "MYOSPOTS": "musk",
    "Team Messenger": "musk",
    "Deck & Video Studio": "musk",
    "Lovable Dev": "musk",
    "AEO Tracker": "musk",
    "Orient Freight Desk": "musk",
    "SWE": "musk",
    "Reuben Desk": "musk"
  };
  var RING = { core: 72, sentinel: 124, middle: 268, outer: 430 };
  var FLOW_FRONT = ["ELON", "Help Desk", "Musk"];
  var FLOW_BUILD = ["Repo Desk", "Cursor Desk", "Grok Lovable", "Server Desk", "Site Security", "Blocksure", "SupporterHub", "SWE", "Lovable Dev", "AEO Tracker"];
  var MUSK_FLEET = [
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
  var FLOW_TRIGGERS = ["Uptime Monitor", "Sentry"];
  var BOT_ROLES = {
    "ELON": "hub",
    "Musk": "hub",
    "Help Desk": "ops",
    "Aliquot Ops": "ops",
    "Precisely Ops": "ops",
    "Synaps Ops": "ops",
    "Bloodwork Ops": "ops",
    "Third Spring Desk": "ops",
    "Lead Pages": "ops",
    "SEO Desk": "ops",
    "Fligno Desk": "ops",
    "BTI": "ops",
    "Arke Bot": "ops",
    "Blocksure": "ops",
    "SupporterHub": "ops",
    "Cass And Suzie": "ops",
    "Arke Industries": "ops",
    "HR Desk": "ops",
    "Repo Desk": "code",
    "Cursor Desk": "code",
    "Grok Lovable": "code",
    "Server Desk": "code",
    "Site Security": "security",
    "SWE": "code",
    "Lovable Dev": "code",
    "AEO Tracker": "code",
    "Holistic Scripts": "ops",
    "Aussie Angler Desk": "ops",
    "SEO & AEO Desk": "ops",
    "Bti 2": "ops",
    "DoctorMatch Leads": "ops",
    "dr eggbot": "ops",
    "MYOSPOTS": "ops",
    "Team Messenger": "ops",
    "Deck & Video Studio": "ops",
    "Orient Freight Desk": "ops",
    "Reuben Desk": "ops",
    "Uptime Monitor": "security",
    "Sentry": "security"
  };
  var BOT_CATALOG = [
    "ELON",
    "Musk",
    "Help Desk",
    "Repo Desk",
    "Cursor Desk",
    "Grok Lovable",
    "Server Desk",
    "Site Security",
    "SWE",
    "Lovable Dev",
    "AEO Tracker",
    "Aliquot Ops",
    "Precisely Ops",
    "Synaps Ops",
    "Bloodwork Ops",
    "Third Spring Desk",
    "Lead Pages",
    "SEO Desk",
    "Fligno Desk",
    "BTI",
    "Arke Bot",
    "Blocksure",
    "SupporterHub",
    "Holistic Scripts",
    "Aussie Angler Desk",
    "SEO & AEO Desk",
    "Bti 2",
    "DoctorMatch Leads",
    "dr eggbot",
    "MYOSPOTS",
    "Team Messenger",
    "Deck & Video Studio",
    "Orient Freight Desk",
    "Reuben Desk",
    "Uptime Monitor",
    "Sentry"
  ];
  var clockFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var dateFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  function sanitiseText(value) {
    var text = String(value == null ? "" : value);
    text = text.replace(/[\u0000-\u001F\u007F]/g, "");
    text = text.replace(/<[^>]*>/g, "");
    text = text.replace(/[<>]/g, "");
    text = text.replace(/\bon\w+\s*=\s*\S+/gi, "");
    text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]");
    text = text.replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[number]");
    text = text.replace(/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+\b/g, "[secret]");
    text = text.replace(/\b(?:api[_-]?key|secret|token|password)\b\s*[:=]\s*\S+/gi, "[secret]");
    return text.replace(/\s+/g, " ").trim();
  }

  function sanitiseCode(value) {
    var text = sanitiseText(value).toUpperCase();
    return text.replace(/[^A-Z0-9_]/g, "");
  }

  function sanitiseStatus(value) {
    var status = String(value == null ? "" : value).trim().toLowerCase();
    return STATUSES.indexOf(status) >= 0 ? status : "open";
  }

  function statusLabel(status) {
    return STATUS_LABELS[sanitiseStatus(status)] || "Open";
  }

  function botRole(name) {
    return BOT_ROLES[name] || "ops";
  }

  function roleColour(role) {
    return ROLE_COLOUR[role] || ROLE_COLOUR.ops;
  }

  function healthColour(status, paused) {
    if (paused) return HEALTH_COLOUR.paused;
    return HEALTH_COLOUR[status] || HEALTH_COLOUR.unknown;
  }

  function botRadius(count) {
    var n = Number(count);
    if (!isFinite(n) || n < 0) n = 0;
    return 18 + Math.min(12, n * 1.4);
  }

  function inWindow(value, now) {
    var t = new Date(value).getTime();
    if (isNaN(t)) return false;
    var age = now - t;
    return age >= 0 && age <= DAY;
  }

  function formatClock(value) {
    if (value == null || value === "") return "";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "";
    var hour = "";
    var minute = "";
    clockFmt.formatToParts(d).forEach(function (part) {
      if (part.type === "hour") hour = part.value;
      if (part.type === "minute") minute = part.value;
    });
    if (!hour || !minute) return "";
    return hour + ":" + minute + " AEST";
  }

  function formatExpiry(value) {
    if (value == null || value === "") return "-";
    var raw = String(value).trim();
    var d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) d = new Date(raw + "T00:00:00+10:00");
    else d = new Date(raw);
    if (isNaN(d.getTime())) return "-";
    var day = "";
    var month = "";
    var year = "";
    dateFmt.formatToParts(d).forEach(function (part) {
      if (part.type === "day") day = part.value;
      if (part.type === "month") month = part.value;
      if (part.type === "year") year = part.value;
    });
    var index = Number(month) - 1;
    if (!day || !year || index < 0 || index > 11) return "-";
    return day + " " + MONTHS[index] + " " + year;
  }

  function asNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function asCount(value) {
    var n = asNumber(value);
    if (n == null || n < 0) return 0;
    return Math.round(n);
  }

  function businessGroup(code, ownerBot) {
    var token = sanitiseCode(code);
    var i;
    for (i = 0; i < BUSINESS_GROUPS.length; i++) {
      if (BUSINESS_GROUPS[i].codes.indexOf(token) >= 0) return BUSINESS_GROUPS[i].id;
    }
    var owner = sanitiseText(ownerBot);
    if (owner && OWNER_GROUP[owner]) return OWNER_GROUP[owner];
    return "other";
  }

  function groupLabel(id) {
    if (id === "other") return "Other";
    var i;
    for (i = 0; i < BUSINESS_GROUPS.length; i++) {
      if (BUSINESS_GROUPS[i].id === id) return BUSINESS_GROUPS[i].label;
    }
    return "Other";
  }

  function parseExpiry(value) {
    if (value == null || value === "") return null;
    var raw = String(value).trim();
    var d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) d = new Date(raw + "T00:00:00+10:00");
    else d = new Date(raw);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  }

  function expiryCountdown(value, now) {
    var at = typeof now === "number" ? now : Date.now();
    var iso = parseExpiry(value);
    if (!iso) return { days: null, tone: "none", label: "" };
    var days = Math.ceil((new Date(iso).getTime() - at) / DAY);
    if (days < 0) return { days: days, tone: "red", label: "Expired" };
    if (days < 7) return { days: days, tone: "red", label: String(days) + "d" };
    if (days < 30) return { days: days, tone: "amber", label: String(days) + "d" };
    return { days: days, tone: "ok", label: String(days) + "d" };
  }

  function normaliseChecks(rows) {
    if (!Array.isArray(rows)) return [];
    var out = [];
    rows.forEach(function (row) {
      if (!row || typeof row !== "object" || out.length >= 12) return;
      out.push({
        checkedAt: row.checked_at || row.checkedAt || null,
        status: sanitiseText(row.status).toLowerCase(),
        responseMs: asNumber(row.response_ms != null ? row.response_ms : row.responseMs),
        httpStatus: asNumber(row.http_status != null ? row.http_status : row.httpStatus)
      });
    });
    return out;
  }

  function normaliseFlowEdge(row) {
    if (!row || typeof row !== "object") return null;
    var fromBot = sanitiseText(row.from_bot || row.fromBot);
    var toBot = sanitiseText(row.to_bot || row.toBot);
    if (!fromBot || !toBot) return null;
    return {
      fromBot: fromBot,
      toBot: toBot,
      serviceCode: null,
      movementType: sanitiseText(row.movement_type || row.movementType).toLowerCase(),
      count: asCount(row.count),
      errorCount: asCount(row.error_count != null ? row.error_count : row.errorCount),
      latestAt: row.latest_at || row.latestAt || null
    };
  }

  function deriveFlowEdges(movements) {
    var map = {};
    (movements || []).forEach(function (movement) {
      if (!movement || !movement.fromBot) return;
      var toBot = movement.toBot || "";
      var serviceCode = toBot ? "" : (movement.serviceCode || "");
      if (!toBot && !serviceCode) return;
      var key = toBot ? ("b\n" + movement.fromBot + "\n" + toBot) : ("s\n" + movement.fromBot + "\n" + serviceCode);
      var row = map[key];
      if (!row) {
        row = {
          fromBot: movement.fromBot,
          toBot: toBot || null,
          serviceCode: serviceCode || null,
          movementType: movement.sourceType || "",
          count: 0,
          errorCount: 0,
          latestAt: null
        };
        map[key] = row;
      }
      row.count += 1;
      if (ALERT_STATUSES.indexOf(movement.status) >= 0) row.errorCount += 1;
      var next = new Date(movement.occurredAt).getTime();
      var prev = row.latestAt ? new Date(row.latestAt).getTime() : 0;
      if (!isNaN(next) && next >= prev) row.latestAt = movement.occurredAt;
    });
    return Object.keys(map).map(function (key) { return map[key]; });
  }

  function resolveFlowEdges(raw, movements) {
    var derived = deriveFlowEdges(movements);
    if (!Array.isArray(raw)) return { edges: derived, raw: null };
    var bots = [];
    var auth = {};
    raw.forEach(function (row) {
      var edge = normaliseFlowEdge(row);
      if (!edge) return;
      bots.push(edge);
      auth[edge.fromBot + "\n" + edge.toBot] = true;
    });
    derived.forEach(function (edge) {
      if (edge.toBot && auth[edge.fromBot + "\n" + edge.toBot]) return;
      bots.push(edge);
    });
    return { edges: bots, raw: raw };
  }

  function normaliseMovement(row) {
    if (!row || typeof row !== "object") return null;
    var fromBot = sanitiseText(row.from_bot);
    if (!fromBot) return null;
    var id = sanitiseText(row.id || row.source_key || "");
    if (!id) return null;
    var toBot = sanitiseText(row.to_bot);
    var serviceCode = sanitiseCode(row.service_code);
    return {
      id: id,
      sourceKey: sanitiseText(row.source_key),
      sourceType: sanitiseText(row.source_type).toLowerCase(),
      fromBot: fromBot,
      toBot: toBot || null,
      serviceCode: serviceCode || null,
      label: sanitiseText(row.label),
      status: sanitiseStatus(row.status),
      priority: row.priority === true,
      occurredAt: row.occurred_at || row.occurredAt || null
    };
  }

  function serviceHealth(row) {
    var status = String((row && (row.health_status || row.health)) || "unknown").toLowerCase();
    if (status !== "healthy" && status !== "degraded" && status !== "down" && status !== "no_url" && status !== "unknown" && status !== "paused") status = "unknown";
    return status;
  }

  function normaliseService(row) {
    if (!row || typeof row !== "object") return null;
    var id = sanitiseText(row.id || "");
    var code = sanitiseCode(row.code);
    if (!id && !code) return null;
    var name = sanitiseText(row.name || code || "Service");
    if (!name) name = code || "Service";
    var paused = row.monitoring_paused === true || serviceHealth(row) === "paused";
    var health = serviceHealth(row);
    if (health === "paused") health = "unknown";
    return {
      id: id || code,
      code: code,
      name: name,
      health: health,
      paused: paused,
      httpStatus: asNumber(row.last_http_status),
      latencyMs: asNumber(row.last_latency_ms),
      checkedAt: row.last_checked_at || row.last_health_check_at || null,
      sentry: sanitiseText(row.sentry_project_slug),
      ownerBot: sanitiseText(row.owner_bot) || null,
      domainExpiry: formatExpiry(row.domain_expiry_date || row.domain_expires_at),
      sslExpiry: formatExpiry(row.ssl_expiry_date || row.ssl_expires_at),
      domainExpiryAt: parseExpiry(row.domain_expiry_date || row.domain_expires_at),
      sslExpiryAt: parseExpiry(row.ssl_expiry_date || row.ssl_expires_at),
      openTickets: asCount(row.open_tickets),
      openWorkItems: asCount(row.open_work_items),
      recentChecks: normaliseChecks(row.recent_checks || row.recentChecks)
    };
  }

  function botNode(name, count) {
    var role = botRole(name);
    return {
      id: "bot:" + name,
      kind: "bot",
      label: name,
      role: role,
      colour: roleColour(role),
      radius: botRadius(count),
      movementCount: count,
      active: count > 0,
      health: "",
      paused: false,
      code: "",
      serviceId: "",
      ownerBot: "",
      httpStatus: null,
      latencyMs: null,
      sslExpiry: "",
      domainExpiry: "",
      sentry: "",
      openTickets: 0,
      openWorkItems: 0
    };
  }

  function edgeId(kind, a, b) {
    var left = a < b ? a : b;
    var right = a < b ? b : a;
    return kind + "|" + left + "|" + right;
  }

  function touchEdge(edges, seen, spec) {
    var fromId = spec.fromId;
    var toId = spec.toId;
    if (!fromId || !toId || fromId === toId) return;
    var id = edgeId(spec.kind, fromId, toId);
    var edge = seen[id];
    if (!edge) {
      edge = {
        id: id,
        kind: spec.kind,
        fromId: fromId,
        toId: toId,
        structural: false,
        count: 0,
        errorCount: 0,
        directions: []
      };
      seen[id] = edge;
      edges.push(edge);
    }
    if (spec.structural && edge.count === 0) edge.structural = true;
    if (!spec.direction) return;
    var dir = null;
    edge.directions.forEach(function (item) {
      if (item.fromId === spec.direction.fromId && item.toId === spec.direction.toId) dir = item;
    });
    if (!dir) {
      dir = { fromId: spec.direction.fromId, toId: spec.direction.toId, count: 0, errorCount: 0 };
      edge.directions.push(dir);
    }
    if (spec.direction.replace) {
      dir.count = spec.direction.count || 0;
      dir.errorCount = spec.direction.errorCount || 0;
    } else {
      dir.count += spec.direction.count || 0;
      dir.errorCount += spec.direction.errorCount || 0;
    }
    edge.count = 0;
    edge.errorCount = 0;
    edge.directions.forEach(function (item) {
      edge.count += item.count;
      edge.errorCount += item.errorCount;
    });
    if (edge.count > 0) edge.structural = false;
  }

  function countsFrom(services, movements, now) {
    var healthy = 0;
    var degraded = 0;
    var down = 0;
    var paused = 0;
    var noUrl = 0;
    var tickets = 0;
    var work = 0;
    (services || []).forEach(function (service) {
      if (service.paused) paused += 1;
      else if (service.health === "healthy") healthy += 1;
      else if (service.health === "degraded") degraded += 1;
      else if (service.health === "down") down += 1;
      else if (service.health === "no_url") noUrl += 1;
      tickets += service.openTickets;
      work += service.openWorkItems;
    });
    var recent = (movements || []).filter(function (movement) { return inWindow(movement.occurredAt, now); });
    var bots = {};
    recent.forEach(function (movement) {
      if (movement.fromBot) bots[movement.fromBot] = true;
      if (movement.toBot) bots[movement.toBot] = true;
    });
    return {
      healthy: healthy,
      degraded: degraded,
      down: down,
      paused: paused,
      no_url: noUrl,
      active_bots_24h: Object.keys(bots).length,
      movements_24h: recent.length,
      open_tickets: tickets,
      open_work_items: work,
      overdue_work_items: 0
    };
  }

  function summaryFrom(raw, derived, now) {
    var src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    function pick(key) {
      if (!Object.prototype.hasOwnProperty.call(src, key) || src[key] == null || src[key] === "") return derived[key];
      var n = Number(src[key]);
      return isFinite(n) ? n : derived[key];
    }
    return {
      healthy: pick("healthy"),
      degraded: pick("degraded"),
      down: pick("down"),
      paused: pick("paused"),
      no_url: pick("no_url"),
      active_bots_24h: pick("active_bots_24h"),
      movements_24h: pick("movements_24h"),
      open_tickets: pick("open_tickets"),
      open_work_items: pick("open_work_items"),
      overdue_work_items: pick("overdue_work_items"),
      generated_at: src.generated_at || new Date(now).toISOString(),
      monitor_stale: src.monitor_stale === true,
      last_check_at: src.last_check_at == null || src.last_check_at === "" ? null : src.last_check_at
    };
  }

  function kpiItems(summary) {
    return [
      { id: "mc-healthy", label: "Healthy", value: summary.healthy, tone: "ok" },
      { id: "mc-degraded", label: "Degraded", value: summary.degraded, tone: "warn" },
      { id: "mc-down", label: "Down", value: summary.down, tone: "bad" },
      { id: "mc-paused", label: "Paused", value: summary.paused, tone: "muted" },
      { id: "mc-bots", label: "Active bots (24h)", value: summary.active_bots_24h, tone: "coral" },
      { id: "mc-moves", label: "Movements (24h)", value: summary.movements_24h, tone: "coral" },
      { id: "mc-tickets", label: "Open tickets", value: summary.open_tickets, tone: "ok" },
      { id: "mc-overdue", label: "Overdue work items", value: summary.overdue_work_items, tone: "bad" }
    ];
  }

  function feedRows(movements) {
    return (movements || []).map(function (movement) {
      var target = movement.toBot || movement.serviceCode || "Fleet";
      return {
        id: movement.id,
        time: formatClock(movement.occurredAt),
        route: movement.fromBot + " -> " + target,
        label: movement.label,
        status: movement.status,
        statusLabel: statusLabel(movement.status),
        priority: movement.priority,
        fromBot: movement.fromBot,
        toBot: movement.toBot,
        serviceCode: movement.serviceCode
      };
    });
  }

  function movementCount(name, movements, now, field) {
    var n = 0;
    (movements || []).forEach(function (movement) {
      if (!inWindow(movement.occurredAt, now)) return;
      if (field === "service") {
        if (movement.serviceCode === name) n += 1;
        return;
      }
      if (movement.fromBot === name || movement.toBot === name) n += 1;
    });
    return n;
  }

  function buildMissionModel(payload, now) {
    var src = payload && typeof payload === "object" ? payload : {};
    var at = typeof now === "number" ? now : Date.now();
    var services = [];
    (Array.isArray(src.services) ? src.services : []).forEach(function (row) {
      var service = normaliseService(row);
      if (!service) return;
      service.groupId = businessGroup(service.code, service.ownerBot);
      service.groupLabel = groupLabel(service.groupId);
      services.push(service);
    });
    var movements = [];
    (Array.isArray(src.movements) ? src.movements : []).forEach(function (row) {
      var movement = normaliseMovement(row);
      if (movement) movements.push(movement);
    });
    movements.sort(function (a, b) {
      var ta = new Date(a.occurredAt).getTime() || 0;
      var tb = new Date(b.occurredAt).getTime() || 0;
      if (tb !== ta) return tb - ta;
      if (a.id < b.id) return -1;
      if (a.id > b.id) return 1;
      return 0;
    });
    var names = [];
    var seenBots = {};
    function addBot(name) {
      if (!name || seenBots[name]) return;
      seenBots[name] = true;
      names.push(name);
    }
    BOT_CATALOG.forEach(addBot);
    services.forEach(function (service) { addBot(service.ownerBot); });
    movements.forEach(function (movement) {
      addBot(movement.fromBot);
      addBot(movement.toBot);
    });
    var nodes = names.map(function (name) {
      return botNode(name, movementCount(name, movements, at));
    });
    var serviceIds = {};
    services.forEach(function (service) {
      var node = {
        id: "svc:" + service.id,
        kind: "service",
        label: service.name,
        role: "",
        colour: healthColour(service.health, service.paused),
        radius: 11,
        movementCount: movementCount(service.code, movements, at, "service"),
        active: false,
        health: service.health,
        paused: service.paused,
        code: service.code,
        serviceId: service.id,
        ownerBot: service.ownerBot || "",
        httpStatus: service.httpStatus,
        latencyMs: service.latencyMs,
        sslExpiry: service.sslExpiry,
        domainExpiry: service.domainExpiry,
        sslExpiryAt: service.sslExpiryAt,
        domainExpiryAt: service.domainExpiryAt,
        sentry: service.sentry,
        openTickets: service.openTickets,
        openWorkItems: service.openWorkItems,
        checkedAt: service.checkedAt,
        recentChecks: service.recentChecks,
        groupId: service.groupId,
        groupLabel: service.groupLabel
      };
      node.active = node.movementCount > 0;
      serviceIds[service.code] = node.id;
      nodes.push(node);
    });
    var edges = [];
    var seenEdges = {};
    services.forEach(function (service) {
      var serviceId = "svc:" + service.id;
      if (service.ownerBot) touchEdge(edges, seenEdges, { kind: "service", fromId: "bot:" + service.ownerBot, toId: serviceId, structural: true });
      if (service.ownerBot !== "Help Desk") touchEdge(edges, seenEdges, { kind: "service", fromId: "bot:Help Desk", toId: serviceId, structural: true });
    });
    if (seenBots.Musk) {
      MUSK_FLEET.forEach(function (name) {
        if (!seenBots[name]) return;
        touchEdge(edges, seenEdges, { kind: "bot", fromId: "bot:Musk", toId: "bot:" + name, structural: true });
      });
    }
    movements.forEach(function (movement) {
      if (movement.toBot) touchEdge(edges, seenEdges, { kind: "bot", fromId: "bot:" + movement.fromBot, toId: "bot:" + movement.toBot });
      else if (movement.serviceCode && serviceIds[movement.serviceCode]) touchEdge(edges, seenEdges, { kind: "service", fromId: "bot:" + movement.fromBot, toId: serviceIds[movement.serviceCode] });
    });
    var resolvedFlow = resolveFlowEdges(src.flow_edges, movements);
    resolvedFlow.edges.forEach(function (flow) {
      var fromId = "bot:" + flow.fromBot;
      var toId = flow.toBot ? ("bot:" + flow.toBot) : serviceIds[flow.serviceCode];
      if (!toId) return;
      touchEdge(edges, seenEdges, {
        kind: flow.toBot ? "bot" : "service",
        fromId: fromId,
        toId: toId,
        direction: {
          fromId: fromId,
          toId: toId,
          count: flow.count,
          errorCount: flow.errorCount,
          replace: true
        }
      });
    });
    var summary = summaryFrom(src.summary, countsFrom(services, movements, at), at);
    placeRings(nodes);
    var sectors = ringSectors(nodes);
    return {
      nodes: nodes,
      edges: edges,
      movements: movements,
      services: services,
      servicesRaw: Array.isArray(src.services) ? src.services : [],
      movementsRaw: Array.isArray(src.movements) ? src.movements : [],
      summary: summary,
      kpis: kpiItems(summary),
      feed: feedRows(movements),
      flowEdges: resolvedFlow.edges,
      flowEdgesRaw: resolvedFlow.raw,
      sectors: sectors,
      rings: [RING.core, RING.sentinel, RING.middle, RING.outer]
    };
  }

  function nodeById(model, id) {
    var nodes = model && model.nodes ? model.nodes : [];
    for (var i = 0; i < nodes.length; i++) if (nodes[i].id === id) return nodes[i];
    return null;
  }

  function alertNodeIds(model, now) {
    var ids = {};
    (model.nodes || []).forEach(function (node) {
      if (node.kind === "service" && (node.health === "down" || node.health === "degraded")) ids[node.id] = true;
    });
    (model.movements || []).forEach(function (movement) {
      if (!inWindow(movement.occurredAt, now)) return;
      if (ALERT_STATUSES.indexOf(movement.status) < 0) return;
      ids["bot:" + movement.fromBot] = true;
      if (movement.toBot) ids["bot:" + movement.toBot] = true;
      (model.nodes || []).forEach(function (node) {
        if (node.kind === "service" && movement.serviceCode && node.code === movement.serviceCode) ids[node.id] = true;
      });
    });
    (model.nodes || []).forEach(function (node) {
      if (node.kind !== "service" || !ids[node.id] || !node.ownerBot) return;
      ids["bot:" + node.ownerBot] = true;
      ids["bot:Help Desk"] = true;
    });
    return ids;
  }

  function applyFilter(model, filter, now) {
    var name = FILTERS.indexOf(filter) >= 0 ? filter : "all";
    var at = typeof now === "number" ? now : Date.now();
    var keep = {};
    var nodes = model && model.nodes ? model.nodes : [];
    var edges = model && model.edges ? model.edges : [];
    if (name === "all") {
      nodes.forEach(function (node) { keep[node.id] = true; });
    } else if (name === "bots") {
      nodes.forEach(function (node) { if (node.kind === "bot") keep[node.id] = true; });
    } else if (name === "services") {
      nodes.forEach(function (node) { if (node.kind === "service") keep[node.id] = true; });
      edges.forEach(function (edge) {
        if (edge.kind !== "service") return;
        if (keep[edge.fromId] || keep[edge.toId]) {
          keep[edge.fromId] = true;
          keep[edge.toId] = true;
        }
      });
    } else if (name === "active24h") {
      nodes.forEach(function (node) { if (node.movementCount > 0) keep[node.id] = true; });
    } else if (name === "alerts") {
      keep = alertNodeIds(model, at);
    }
    return {
      filter: name,
      nodes: nodes.map(function (node) {
        var copy = {};
        Object.keys(node).forEach(function (key) { copy[key] = node[key]; });
        copy.visible = !!keep[node.id];
        return copy;
      }),
      edges: edges.map(function (edge) {
        return {
          id: edge.id,
          kind: edge.kind,
          fromId: edge.fromId,
          toId: edge.toId,
          visible: !!(keep[edge.fromId] && keep[edge.toId]),
          structural: !!edge.structural,
          count: edge.count || 0,
          errorCount: edge.errorCount || 0,
          directions: (edge.directions || []).map(function (dir) {
            return { fromId: dir.fromId, toId: dir.toId, count: dir.count || 0, errorCount: dir.errorCount || 0 };
          })
        };
      }),
      sectors: model && model.sectors ? model.sectors : [],
      rings: model && model.rings ? model.rings.slice() : [RING.core, RING.sentinel, RING.middle, RING.outer]
    };
  }

  function movementPacket(movement, model) {
    if (!movement || !movement.fromBot || !movement.id) return null;
    var fromId = "bot:" + movement.fromBot;
    var toId = "";
    if (movement.toBot) toId = "bot:" + movement.toBot;
    else if (movement.serviceCode && model && model.nodes) {
      for (var i = 0; i < model.nodes.length; i++) {
        var node = model.nodes[i];
        if (node.kind === "service" && node.code === movement.serviceCode) {
          toId = node.id;
          break;
        }
      }
    }
    if (!toId) return null;
    if (model && model.nodes) {
      if (!nodeById(model, fromId) || !nodeById(model, toId)) return null;
    }
    var toLabel = movement.toBot || movement.serviceCode || "Fleet";
    return {
      id: "pkt:" + movement.id,
      movementId: movement.id,
      fromId: fromId,
      toId: toId,
      fromLabel: movement.fromBot,
      toLabel: toLabel,
      label: movement.label || "",
      status: movement.status || "open"
    };
  }

  function enqueuePackets(queue, packet, limit) {
    var next = (queue || []).slice();
    if (!packet || !packet.movementId) return next;
    for (var i = 0; i < next.length; i++) if (next[i].movementId === packet.movementId) return next;
    next.push(packet);
    var cap = typeof limit === "number" && limit > 0 ? limit : QUEUE_LIMIT;
    if (next.length > cap) next = next.slice(next.length - cap);
    return next;
  }

  function replayPackets(model, now) {
    var at = typeof now === "number" ? now : Date.now();
    var list = (model && model.movements ? model.movements : []).filter(function (movement) {
      return inWindow(movement.occurredAt, at);
    });
    list.sort(function (a, b) {
      var ta = new Date(a.occurredAt).getTime() || 0;
      var tb = new Date(b.occurredAt).getTime() || 0;
      if (ta !== tb) return ta - tb;
      if (a.id < b.id) return -1;
      if (a.id > b.id) return 1;
      return 0;
    });
    var packets = [];
    list.forEach(function (movement) {
      var packet = movementPacket(movement, model);
      if (packet) packets.push(packet);
    });
    return packets;
  }

  function searchParams(search) {
    try { return new URLSearchParams(String(search || "").replace(/^\?/, "?")); }
    catch (e) { return new URLSearchParams(); }
  }

  function viewFromSearch(search) {
    var tab = String(searchParams(search).get("tab") || "").trim();
    return VIEWS.indexOf(tab) >= 0 ? tab : "";
  }

  function normaliseMissionView(value) {
    var name = String(value || "").trim().toLowerCase();
    return MISSION_VIEWS.indexOf(name) >= 0 ? name : "brain";
  }

  function missionViewFromSearch(search) {
    return normaliseMissionView(searchParams(search).get("view"));
  }

  function missionViewHref(search, viewName) {
    var params = searchParams(search);
    params.set("tab", "mission");
    params.set("view", normaliseMissionView(viewName));
    return "?" + params.toString();
  }

  function initialMotion(prefersReduced) {
    return prefersReduced !== true;
  }

  function mergeMovement(model, row, now) {
    var at = typeof now === "number" ? now : Date.now();
    var raw = model && model.movementsRaw ? model.movementsRaw.slice() : [];
    var id = row && row.id;
    if (id) raw = raw.filter(function (item) { return item.id !== id; });
    raw.push(row);
    var summary = {};
    if (model && model.summary) {
      Object.keys(model.summary).forEach(function (key) { summary[key] = model.summary[key]; });
    }
    delete summary.movements_24h;
    delete summary.active_bots_24h;
    delete summary.generated_at;
    var merged = {
      services: model && model.servicesRaw ? model.servicesRaw : [],
      movements: raw,
      summary: summary
    };
    if (model && Array.isArray(model.flowEdgesRaw)) merged.flow_edges = model.flowEdgesRaw;
    return buildMissionModel(merged, at);
  }

  function patchService(model, row, now) {
    if (!model || !row) return model;
    var at = typeof now === "number" ? now : Date.now();
    var raw = (model.servicesRaw || []).map(function (service) {
      var copy = {};
      Object.keys(service).forEach(function (key) { copy[key] = service[key]; });
      return copy;
    });
    var found = false;
    raw.forEach(function (service) {
      var idMatch = row.id && service.id === row.id;
      var codeMatch = row.code && service.code === row.code;
      if (!idMatch && !codeMatch) return;
      found = true;
      if (row.health_status) service.health_status = row.health_status;
      if (row.monitoring_paused != null) service.monitoring_paused = row.monitoring_paused === true;
      if (row.last_http_status != null) service.last_http_status = row.last_http_status;
      if (row.last_latency_ms != null) service.last_latency_ms = row.last_latency_ms;
      if (row.last_checked_at) service.last_checked_at = row.last_checked_at;
      if (row.owner_bot) service.owner_bot = row.owner_bot;
      if (row.open_tickets != null) service.open_tickets = row.open_tickets;
      if (row.open_work_items != null) service.open_work_items = row.open_work_items;
    });
    if (!found) raw.push(row);
    var summary = {};
    if (model.summary) Object.keys(model.summary).forEach(function (key) { summary[key] = model.summary[key]; });
    delete summary.healthy;
    delete summary.degraded;
    delete summary.down;
    delete summary.paused;
    delete summary.no_url;
    delete summary.generated_at;
    var patched = {
      services: raw,
      movements: model.movementsRaw || [],
      summary: summary
    };
    if (Array.isArray(model.flowEdgesRaw)) patched.flow_edges = model.flowEdgesRaw;
    return buildMissionModel(patched, at);
  }

  function botRing(name) {
    if (name === "ELON" || name === "Musk" || name === "Help Desk") return "core";
    if (name === "Uptime Monitor" || name === "Sentry") return "sentinel";
    return "middle";
  }

  function botSector(name, nodes) {
    var counts = {};
    (nodes || []).forEach(function (node) {
      if (node.kind !== "service" || node.ownerBot !== name) return;
      var id = node.groupId || "other";
      counts[id] = (counts[id] || 0) + 1;
    });
    var best = "";
    var bestN = 0;
    BUSINESS_GROUPS.forEach(function (group) {
      if ((counts[group.id] || 0) > bestN) {
        best = group.id;
        bestN = counts[group.id];
      }
    });
    if ((counts.other || 0) > bestN) best = "other";
    if (best) return best;
    if (OWNER_GROUP[name]) return OWNER_GROUP[name];
    return "other";
  }

  function polar(radius, angle) {
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  }

  function anglesFor(count, start, end) {
    var out = [];
    var i;
    if (count <= 0) return out;
    if (count === 1) return [(start + end) / 2];
    var step = (end - start) / (count - 1);
    for (i = 0; i < count; i++) out.push(start + step * i);
    return out;
  }

  function sectorSpan(ids) {
    var n = Math.max(1, ids.length);
    var sweep = (Math.PI * 2) / n;
    var gap = Math.min(0.12, sweep * 0.12);
    var map = {};
    ids.forEach(function (id, index) {
      var center = -Math.PI / 2 + index * sweep;
      map[id] = { start: center - sweep / 2 + gap, end: center + sweep / 2 - gap, center: center };
    });
    return map;
  }

  function ringSectors(nodes) {
    var ids = BUSINESS_GROUPS.map(function (group) { return group.id; });
    var needsOther = (nodes || []).some(function (node) {
      return node.sector === "other" && (node.ring === "middle" || node.ring === "outer");
    });
    if (needsOther) ids.push("other");
    var spans = sectorSpan(ids);
    return ids.map(function (id) {
      return {
        id: id,
        label: groupLabel(id),
        start: spans[id].start,
        end: spans[id].end,
        center: spans[id].center
      };
    });
  }

  function placeRings(nodes) {
    (nodes || []).forEach(function (node) {
      if (node.kind === "service") {
        node.ring = "outer";
        node.sector = node.groupId || "other";
        return;
      }
      node.ring = botRing(node.label);
      node.sector = botSector(node.label, nodes);
      node.compact = node.ring === "sentinel";
      if (node.compact) node.radius = Math.min(node.radius, 13);
    });
    var sectors = ringSectors(nodes);
    var spans = {};
    sectors.forEach(function (sector) { spans[sector.id] = sector; });
    var servicesBySector = {};
    nodes.forEach(function (node) {
      if (node.kind !== "service") return;
      var id = spans[node.sector] ? node.sector : sectors[0].id;
      if (!servicesBySector[id]) servicesBySector[id] = [];
      servicesBySector[id].push(node);
    });
    Object.keys(servicesBySector).forEach(function (id) {
      var span = spans[id];
      var list = servicesBySector[id].slice().sort(function (a, b) {
        var ao = a.ownerBot || "";
        var bo = b.ownerBot || "";
        if (ao < bo) return -1;
        if (ao > bo) return 1;
        if (a.code < b.code) return -1;
        if (a.code > b.code) return 1;
        return 0;
      });
      var owners = {};
      list.forEach(function (node) {
        var key = node.ownerBot || "";
        if (!owners[key]) owners[key] = [];
        owners[key].push(node);
      });
      var keys = Object.keys(owners).sort();
      var cursor = span.start;
      var width = span.end - span.start;
      keys.forEach(function (key) {
        var bunch = owners[key];
        var slice = width * (bunch.length / list.length);
        var angs = anglesFor(bunch.length, cursor, cursor + slice);
        bunch.forEach(function (node, index) {
          var point = polar(RING.outer, angs[index]);
          node.angle = angs[index];
          node.anchorX = point.x;
          node.anchorY = point.y;
        });
        cursor += slice;
      });
    });
    var middleBySector = {};
    nodes.forEach(function (node) {
      if (node.ring !== "middle") return;
      var id = spans[node.sector] ? node.sector : sectors[0].id;
      node.sector = id;
      if (!middleBySector[id]) middleBySector[id] = [];
      middleBySector[id].push(node);
    });
    Object.keys(middleBySector).forEach(function (id) {
      var span = spans[id];
      var list = middleBySector[id];
      list.forEach(function (node) {
        var owned = (servicesBySector[id] || []).filter(function (service) { return service.ownerBot === node.label; });
        node.owns = owned.length > 0;
        if (!owned.length) return;
        var sum = 0;
        owned.forEach(function (service) { sum += service.angle; });
        node.angle = sum / owned.length;
      });
      var rest = list.filter(function (node) { return node.angle == null; });
      var angs = anglesFor(rest.length, span.start, span.end);
      rest.forEach(function (node, index) { node.angle = angs[index]; });
      list.sort(function (a, b) { return a.angle - b.angle; });
      var minGap = Math.min(0.16, (span.end - span.start) / Math.max(1, list.length));
      var i;
      for (i = 1; i < list.length; i++) {
        var gap = list[i].angle - list[i - 1].angle;
        if (gap >= minGap * 0.65) continue;
        var need = minGap * 0.7 - gap;
        if (list[i - 1].owns && !list[i].owns) list[i].angle += need;
        else if (list[i].owns && !list[i - 1].owns) list[i - 1].angle -= need;
        else {
          list[i - 1].angle -= need / 2;
          list[i].angle += need / 2;
        }
      }
      var lanes = list.length > 8 ? 3 : 1;
      list.forEach(function (node, index) {
        node.angle = Math.max(span.start, Math.min(span.end, node.angle));
        var lane = lanes === 1 ? 0 : (index % lanes);
        var radius = RING.middle + (lane - (lanes - 1) / 2) * 58;
        if (lanes > 1) node.radius = Math.min(node.radius, 12);
        var point = polar(radius, node.angle);
        node.anchorX = point.x;
        node.anchorY = point.y;
      });
    });
    var core = {
      "ELON": { angle: 2.55, radius: 64 },
      "Help Desk": { angle: -0.45, radius: 64 },
      "Musk": { angle: spans.musk ? spans.musk.center : -2.62, radius: 78 }
    };
    var sentinel = {
      "Uptime Monitor": { angle: -Math.PI / 2 - 0.42, radius: RING.sentinel },
      "Sentry": { angle: -Math.PI / 2 + 0.42, radius: RING.sentinel }
    };
    nodes.forEach(function (node) {
      if (node.kind !== "bot") return;
      var spot = node.ring === "core" ? core[node.label] : (node.ring === "sentinel" ? sentinel[node.label] : null);
      if (!spot) return;
      var point = polar(spot.radius, spot.angle);
      node.angle = spot.angle;
      node.anchorX = point.x;
      node.anchorY = point.y;
    });
  }

  function sparklineGeometry(checks, width, height) {
    var w = width || 96;
    var h = height || 28;
    var rows = Array.isArray(checks) ? checks : [];
    var indexed = [];
    rows.forEach(function (row, index) {
      if (!row || row.responseMs == null || !isFinite(row.responseMs)) return;
      indexed.push({ index: index, ms: row.responseMs });
    });
    if (!indexed.length) return { empty: true, points: [], min: null, max: null, label: "" };
    var min = indexed[0].ms;
    var max = indexed[0].ms;
    indexed.forEach(function (row) {
      if (row.ms < min) min = row.ms;
      if (row.ms > max) max = row.ms;
    });
    var span = max - min || 1;
    var last = Math.max(1, rows.length - 1);
    var points = indexed.map(function (row) {
      var x = rows.length === 1 ? w / 2 : (row.index / last) * w;
      var y = (h - 2) - ((row.ms - min) / span) * (h - 4);
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ms: row.ms };
    });
    return { empty: false, points: points, min: min, max: max, label: String(min) + "-" + String(max) + " ms" };
  }

  function healthCounts(services) {
    var counts = { healthy: 0, degraded: 0, down: 0, paused: 0, unknown: 0 };
    (services || []).forEach(function (service) {
      if (service.paused) counts.paused += 1;
      else if (Object.prototype.hasOwnProperty.call(counts, service.health)) counts[service.health] += 1;
      else counts.unknown += 1;
    });
    return counts;
  }

  function groupDot(counts) {
    if (!counts) return "healthy";
    if (counts.down > 0) return "down";
    if (counts.degraded > 0) return "degraded";
    if (counts.healthy > 0) return "healthy";
    if (counts.paused > 0) return "paused";
    return "healthy";
  }

  function wallFilterName(filter) {
    return WALL_FILTERS.indexOf(filter) >= 0 ? filter : "all";
  }

  function serviceMatchesWall(service, filter, query) {
    var name = wallFilterName(filter);
    var q = String(query || "").trim().toLowerCase();
    if (q) {
      var hay = (service.name + " " + service.code).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    if (name === "paused") return service.paused === true;
    if (name === "healthy") return !service.paused && service.health === "healthy";
    if (name === "degraded") return !service.paused && service.health === "degraded";
    if (name === "down") return !service.paused && service.health === "down";
    return true;
  }

  function wallboardGroups(services, filter, query) {
    var list = (services || []).filter(function (service) {
      return serviceMatchesWall(service, filter, query);
    });
    var order = BUSINESS_GROUPS.map(function (group) { return group.id; }).concat(["other"]);
    var groups = [];
    order.forEach(function (id) {
      var items = list.filter(function (service) { return (service.groupId || "other") === id; });
      if (!items.length) return;
      items.sort(function (a, b) {
        if (a.name < b.name) return -1;
        if (a.name > b.name) return 1;
        return 0;
      });
      groups.push({ id: id, label: groupLabel(id), services: items, counts: healthCounts(items) });
    });
    return groups;
  }

  function flowNodeId(name) {
    if (name === "Ledger") return "flow:ledger";
    if (name === "User Tickets") return "flow:tickets";
    return "bot:" + name;
  }

  function buildFleetFlow(model) {
    var nodes = model && model.nodes ? model.nodes : [];
    var byLabel = {};
    nodes.forEach(function (node) {
      if (node.kind === "bot") byLabel[node.label] = node;
    });
    function botItem(label, column) {
      var node = byLabel[label];
      return {
        id: flowNodeId(label),
        label: label,
        kind: column === "triggers" && FLOW_TRIGGERS.indexOf(label) < 0 ? "trigger" : "bot",
        column: column,
        colour: node ? node.colour : "#94A3B8",
        active: node ? node.active : false,
        movementCount: node ? node.movementCount : 0
      };
    }
    var triggers = FLOW_TRIGGERS.map(function (label) { return botItem(label, "triggers"); });
    triggers.push({ id: "flow:tickets", label: "User Tickets", kind: "trigger", column: "triggers", colour: "#F59E0B", active: false, movementCount: 0 });
    triggers.push({ id: "flow:ledger", label: "Ledger", kind: "trigger", column: "triggers", colour: "#F59E0B", active: false, movementCount: 0 });
    var front = FLOW_FRONT.map(function (label) { return botItem(label, "front"); });
    var build = FLOW_BUILD.map(function (label) { return botItem(label, "build"); });
    var placed = {};
    FLOW_TRIGGERS.concat(FLOW_FRONT).concat(FLOW_BUILD).forEach(function (label) { placed[label] = true; });
    var ops = [];
    nodes.forEach(function (node) {
      if (node.kind !== "bot" || placed[node.label]) return;
      ops.push(botItem(node.label, "ops"));
    });
    ops.sort(function (a, b) {
      if (a.label < b.label) return -1;
      if (a.label > b.label) return 1;
      return 0;
    });
    var live = [];
    var ids = BUSINESS_GROUPS.map(function (group) { return group.id; });
    var extra = (model.services || []).some(function (service) { return service.groupId === "other"; });
    if (extra) ids.push("other");
    ids.forEach(function (id) {
      var items = (model.services || []).filter(function (service) { return service.groupId === id; });
      var counts = healthCounts(items);
      live.push({
        id: "group:" + id,
        label: groupLabel(id),
        kind: "group",
        column: "live",
        groupId: id,
        dot: groupDot(counts),
        counts: counts,
        openTickets: items.reduce(function (sum, service) { return sum + service.openTickets; }, 0),
        openWorkItems: items.reduce(function (sum, service) { return sum + service.openWorkItems; }, 0)
      });
    });
    var columns = [
      { id: "triggers", label: "Triggers", nodes: triggers },
      { id: "front", label: "Front Door", nodes: front },
      { id: "ops", label: "Ops Desks", nodes: ops },
      { id: "build", label: "Build & Infra", nodes: build },
      { id: "live", label: "Live Services", nodes: live }
    ];
    var known = {};
    columns.forEach(function (column) {
      column.nodes.forEach(function (node) { known[node.id] = node; });
    });
    var ribbons = [];
    (model.flowEdges || []).forEach(function (edge) {
      if (!edge || !edge.count) return;
      var fromId = flowNodeId(edge.fromBot);
      var toId = "";
      var toLabel = "";
      if (edge.toBot) {
        toId = flowNodeId(edge.toBot);
        toLabel = edge.toBot;
      } else if (edge.serviceCode) {
        var group = businessGroup(edge.serviceCode, "");
        toId = "group:" + group;
        toLabel = groupLabel(group);
      }
      if (!known[fromId] || !known[toId] || fromId === toId) return;
      ribbons.push({
        id: "route:" + edge.fromBot + "|" + (edge.toBot || edge.serviceCode),
        fromId: fromId,
        toId: toId,
        fromBot: edge.fromBot,
        toBot: toLabel,
        count: edge.count,
        errorCount: edge.errorCount || 0,
        movementType: edge.movementType || ""
      });
    });
    return { columns: columns, ribbons: ribbons };
  }

  function fleetHeadline(model) {
    var edges = (model && model.flowEdges ? model.flowEdges : []).filter(function (edge) {
      return edge && edge.toBot && edge.count > 0;
    });
    function byCount(a, b) {
      if (b.count !== a.count) return b.count - a.count;
      if (a.fromBot < b.fromBot) return -1;
      if (a.fromBot > b.fromBot) return 1;
      return 0;
    }
    var top = edges.slice().sort(byCount).slice(0, 3);
    var errors = edges.filter(function (edge) { return edge.errorCount > 0; }).sort(function (a, b) {
      if (b.errorCount !== a.errorCount) return b.errorCount - a.errorCount;
      return byCount(a, b);
    }).slice(0, 3);
    var busy = (model && model.services ? model.services : []).filter(function (service) {
      return service.openTickets > 0 || service.openWorkItems > 0;
    }).sort(function (a, b) {
      return (b.openTickets + b.openWorkItems) - (a.openTickets + a.openWorkItems);
    }).slice(0, 4);
    return {
      top: top,
      errors: errors,
      busy: busy,
      overdue: model && model.summary ? model.summary.overdue_work_items : 0
    };
  }

  function describeSelection(model, id) {
    if (!model || !id) return null;
    var direct = nodeById(model, id);
    if (direct) return direct;
    if (id === "flow:tickets" || id === "flow:ledger") {
      return {
        id: id,
        kind: "trigger",
        label: id === "flow:tickets" ? "User Tickets" : "Ledger",
        movementCount: 0
      };
    }
    var flow = buildFleetFlow(model);
    var found = null;
    flow.columns.forEach(function (column) {
      column.nodes.forEach(function (node) { if (node.id === id) found = node; });
    });
    if (found) return found;
    var i;
    for (i = 0; i < flow.ribbons.length; i++) {
      if (flow.ribbons[i].id !== id) continue;
      var ribbon = flow.ribbons[i];
      return {
        id: ribbon.id,
        kind: "route",
        label: ribbon.fromBot + " -> " + ribbon.toBot,
        count: ribbon.count,
        errorCount: ribbon.errorCount,
        movementType: ribbon.movementType,
        fromBot: ribbon.fromBot,
        toBot: ribbon.toBot
      };
    }
    return null;
  }

  return {
    DAY: DAY,
    POLL_MS: POLL_MS,
    FILTERS: FILTERS,
    VIEWS: VIEWS,
    MISSION_VIEWS: MISSION_VIEWS.slice(),
    WALL_FILTERS: WALL_FILTERS.slice(),
    BUSINESS_GROUPS: BUSINESS_GROUPS.map(function (group) {
      return { id: group.id, label: group.label, codes: group.codes.slice() };
    }),
    RING: RING,
    BOT_CATALOG: BOT_CATALOG.slice(),
    ROLE_COLOUR: ROLE_COLOUR,
    HEALTH_COLOUR: HEALTH_COLOUR,
    sanitiseText: sanitiseText,
    sanitiseStatus: sanitiseStatus,
    statusLabel: statusLabel,
    botRole: botRole,
    roleColour: roleColour,
    healthColour: healthColour,
    botRadius: botRadius,
    formatClock: formatClock,
    formatExpiry: formatExpiry,
    normaliseMovement: normaliseMovement,
    normaliseService: normaliseService,
    buildMissionModel: buildMissionModel,
    applyFilter: applyFilter,
    movementPacket: movementPacket,
    enqueuePackets: enqueuePackets,
    replayPackets: replayPackets,
    viewFromSearch: viewFromSearch,
    missionViewFromSearch: missionViewFromSearch,
    missionViewHref: missionViewHref,
    normaliseMissionView: normaliseMissionView,
    initialMotion: initialMotion,
    mergeMovement: mergeMovement,
    patchService: patchService,
    inWindow: inWindow,
    businessGroup: businessGroup,
    groupLabel: groupLabel,
    expiryCountdown: expiryCountdown,
    sparklineGeometry: sparklineGeometry,
    wallboardGroups: wallboardGroups,
    healthCounts: healthCounts,
    buildFleetFlow: buildFleetFlow,
    fleetHeadline: fleetHeadline,
    describeSelection: describeSelection
  };
});
