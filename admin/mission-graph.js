/* Mission Control graph data for ledger 1218-hd-14.
   Pure helpers: nodes, edges, filters, packets, and safe labels.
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
  var VIEWS = ["mission", "jobs", "tickets", "work", "services", "projects", "releases", "staff", "chats", "approvals", "with_bot", "workload"];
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
  var BOT_ROLES = {
    "ELON": "hub",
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
    "Uptime Monitor": "security",
    "Sentry": "security"
  };
  var BOT_CATALOG = [
    "ELON",
    "Help Desk",
    "Repo Desk",
    "Cursor Desk",
    "Grok Lovable",
    "Server Desk",
    "Site Security",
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
      openTickets: asCount(row.open_tickets),
      openWorkItems: asCount(row.open_work_items)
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

  function addEdge(edges, seen, kind, fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    var id = edgeId(kind, fromId, toId);
    if (seen[id]) return;
    seen[id] = true;
    edges.push({ id: id, kind: kind, fromId: fromId, toId: toId });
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
      generated_at: src.generated_at || new Date(now).toISOString()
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
      if (service) services.push(service);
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
        sentry: service.sentry,
        openTickets: service.openTickets,
        openWorkItems: service.openWorkItems,
        checkedAt: service.checkedAt
      };
      node.active = node.movementCount > 0;
      serviceIds[service.code] = node.id;
      nodes.push(node);
    });
    var edges = [];
    var seenEdges = {};
    services.forEach(function (service) {
      var serviceId = "svc:" + service.id;
      if (service.ownerBot) addEdge(edges, seenEdges, "service", "bot:" + service.ownerBot, serviceId);
      if (service.ownerBot !== "Help Desk") addEdge(edges, seenEdges, "service", "bot:Help Desk", serviceId);
    });
    movements.forEach(function (movement) {
      if (movement.toBot) addEdge(edges, seenEdges, "bot", "bot:" + movement.fromBot, "bot:" + movement.toBot);
      else if (movement.serviceCode && serviceIds[movement.serviceCode]) addEdge(edges, seenEdges, "service", "bot:" + movement.fromBot, serviceIds[movement.serviceCode]);
    });
    var summary = summaryFrom(src.summary, countsFrom(services, movements, at), at);
    return {
      nodes: nodes,
      edges: edges,
      movements: movements,
      services: services,
      servicesRaw: Array.isArray(src.services) ? src.services : [],
      movementsRaw: Array.isArray(src.movements) ? src.movements : [],
      summary: summary,
      kpis: kpiItems(summary),
      feed: feedRows(movements)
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
          visible: !!(keep[edge.fromId] && keep[edge.toId])
        };
      })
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

  function viewFromSearch(search) {
    var params;
    try { params = new URLSearchParams(String(search || "").replace(/^\?/, "?")); }
    catch (e) { return ""; }
    var tab = String(params.get("tab") || "").trim();
    return VIEWS.indexOf(tab) >= 0 ? tab : "";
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
    return buildMissionModel({
      services: model && model.servicesRaw ? model.servicesRaw : [],
      movements: raw,
      summary: summary
    }, at);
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
    return buildMissionModel({
      services: raw,
      movements: model.movementsRaw || [],
      summary: summary
    }, at);
  }

  return {
    DAY: DAY,
    POLL_MS: POLL_MS,
    FILTERS: FILTERS,
    VIEWS: VIEWS,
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
    initialMotion: initialMotion,
    mergeMovement: mergeMovement,
    patchService: patchService,
    inWindow: inWindow
  };
});
