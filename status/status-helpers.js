/* Pure helpers for the public Arke Help status page. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.statusPage = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var SB_URL = "https://otzizwvltiiaaimjnwzd.supabase.co";
  var SB_ANON = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asRows(value) {
    return Array.isArray(value) ? value : [];
  }

  function text(value) {
    if (value == null) return "";
    return String(value).trim();
  }

  function statusKey(value) {
    var key = text(value).toLowerCase().replace(/\s+/g, "_");
    if (key === "ok" || key === "up" || key === "healthy" || key === "operational" || key === "pass") return "operational";
    if (key === "degraded" || key === "partial" || key === "warn" || key === "warning") return "degraded";
    if (key === "down" || key === "outage" || key === "major_outage" || key === "failed" || key === "error") return "outage";
    if (key === "maintenance" || key === "paused") return "maintenance";
    return key || "unknown";
  }

  function statusLabel(value) {
    var key = statusKey(value);
    if (key === "operational") return "Operational";
    if (key === "degraded") return "Degraded";
    if (key === "outage") return "Outage";
    if (key === "maintenance") return "Maintenance";
    return "Unknown";
  }

  function statusClass(value) {
    var key = statusKey(value);
    if (key === "operational") return "st-ok";
    if (key === "degraded") return "st-warn";
    if (key === "outage") return "st-bad";
    if (key === "maintenance") return "st-maint";
    return "st-unknown";
  }

  function uptimeLabel(value) {
    var n = Number(value);
    if (value == null || value === "" || !isFinite(n)) return "Not available";
    if (n <= 1 && n >= 0) n = n * 100;
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n.toFixed(2) + "%";
  }

  function publicStatusUrl(base) {
    return String(base || SB_URL).replace(/\/+$/, "") + "/functions/v1/public-status";
  }

  function parsePublicStatus(payload) {
    var src = asObject(payload);
    var nested = asObject(src.data);
    var body = Object.keys(nested).length ? nested : src;
    var components = asRows(body.components).map(function (row) {
      var item = asObject(row);
      return {
        name: text(item.name || item.component || item.label) || "Component",
        status: statusKey(item.status || item.state),
        statusLabel: statusLabel(item.status || item.state),
        detail: text(item.detail || item.summary || item.description)
      };
    });
    var incidents = asRows(body.incidents).map(function (row) {
      var item = asObject(row);
      return {
        title: text(item.title || item.name) || "Incident",
        status: text(item.status || item.state) || "open",
        severity: text(item.severity),
        startedAt: text(item.started_at || item.opened_at || item.created_at),
        resolvedAt: text(item.resolved_at),
        summary: text(item.summary || item.description)
      };
    }).filter(function (row) {
      var key = row.status.toLowerCase();
      return key !== "closed";
    });
    var maintenanceSource = asObject(body.maintenance_windows);
    var maintenance = asRows(maintenanceSource.windows);
    if (!maintenance.length) maintenance = asRows(body.maintenance_windows);
    if (!maintenance.length) maintenance = asRows(body.maintenance);
    maintenance = maintenance.map(function (row) {
      var item = asObject(row);
      return {
        title: text(item.title || item.name) || "Maintenance",
        startsAt: text(item.starts_at || item.start_at),
        endsAt: text(item.ends_at || item.end_at),
        notes: text(item.notes || item.summary)
      };
    });
    var overall = body.status || body.overall || body.overall_status || body.platform_status;
    var summary = asObject(body.summary);
    var uptime = summary.uptime_24h_pct;
    if (uptime == null) uptime = body.uptime_24h_pct;
    if (uptime == null) uptime = body.uptime_24h;
    if (uptime == null) uptime = body.uptime24h;
    if (uptime == null) uptime = body.aggregate_uptime_24h;
    if (uptime == null) uptime = body.uptime;
    return {
      ok: true,
      overall: statusKey(overall),
      overallLabel: statusLabel(overall),
      uptime24h: uptimeLabel(uptime),
      components: components,
      incidents: incidents,
      maintenanceWindows: maintenance,
      generatedAt: text(body.generated_at || body.updated_at || body.checked_at)
    };
  }

  function summaryCounts(view) {
    var src = view || {};
    var components = asRows(src.components);
    var counts = { operational: 0, degraded: 0, outage: 0, maintenance: 0, unknown: 0 };
    components.forEach(function (row) {
      var key = statusKey(row && row.status);
      if (counts[key] == null) counts.unknown += 1;
      else counts[key] += 1;
    });
    return {
      overall: statusKey(src.overall),
      overallLabel: src.overallLabel || statusLabel(src.overall),
      components: components.length,
      operational: counts.operational,
      degraded: counts.degraded,
      outage: counts.outage,
      incidents: asRows(src.incidents).length,
      maintenance: asRows(src.maintenanceWindows).length
    };
  }

  function fallbackState(kind) {
    if (kind === "loading") {
      return {
        kind: "loading",
        title: "Checking platform status",
        message: "Loading the latest public status."
      };
    }
    if (kind === "missing") {
      return {
        kind: "missing",
        title: "Status feed is not available yet",
        message: "The public status endpoint is not deployed yet. This page will show live platform status when that feed is available."
      };
    }
    return {
      kind: "error",
      title: "Could not load platform status",
      message: "The public status feed could not be reached. Please try again shortly."
    };
  }

  return {
    SB_URL: SB_URL,
    SB_ANON: SB_ANON,
    statusKey: statusKey,
    statusLabel: statusLabel,
    statusClass: statusClass,
    uptimeLabel: uptimeLabel,
    publicStatusUrl: publicStatusUrl,
    parsePublicStatus: parsePublicStatus,
    summaryCounts: summaryCounts,
    fallbackState: fallbackState
  };
});
