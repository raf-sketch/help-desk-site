(function () {
  var helpers = window.statusPage;
  var SB_URL = helpers.SB_URL;
  var SB_ANON = helpers.SB_ANON;
  var lastView = null;
  var filterKey = "";

  function $(id) { return document.getElementById(id); }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function setHidden(id, hidden) {
    var node = $(id);
    if (node) node.hidden = hidden;
  }

  function bindActivate(node, handler) {
    node.addEventListener("click", handler);
    node.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handler();
      }
    });
  }

  function setFilter(next) {
    filterKey = filterKey === next ? "" : next;
    if (lastView) paintStatus(lastView);
  }

  function clearFilter() {
    filterKey = "";
    if (lastView) paintStatus(lastView);
  }

  function paintBanner() {
    var banner = $("st-filter-banner");
    var text = $("st-filter-text");
    if (!banner || !text) return;
    if (!filterKey) {
      banner.hidden = true;
      text.textContent = "";
      return;
    }
    var labels = {
      overall: "Showing overall platform status.",
      operational: "Showing operational components.",
      degraded: "Showing degraded components.",
      outage: "Showing components in outage.",
      incidents: "Showing active incidents.",
      maintenance: "Showing maintenance windows."
    };
    banner.hidden = false;
    text.textContent = labels[filterKey] || "Showing a filtered status view.";
  }

  function paintKpis(view) {
    var host = $("st-kpis");
    if (!host) return;
    host.textContent = "";
    host.hidden = false;
    var counts = helpers.summaryCounts(view);
    [
      ["overall", "Overall", counts.overallLabel],
      ["operational", "Operational", String(counts.operational)],
      ["degraded", "Degraded", String(counts.degraded)],
      ["outage", "Outage", String(counts.outage)],
      ["incidents", "Incidents", String(counts.incidents)],
      ["maintenance", "Maintenance", String(counts.maintenance)]
    ].forEach(function (item) {
      var btn = el("button", null, "st-kpi");
      btn.type = "button";
      btn.id = "st-kpi-" + item[0];
      btn.setAttribute("aria-pressed", filterKey === item[0] ? "true" : "false");
      btn.appendChild(el("strong", item[2]));
      btn.appendChild(el("span", item[1]));
      btn.addEventListener("click", function () { setFilter(item[0]); });
      host.appendChild(btn);
    });
  }

  function makeRow(title, pressed) {
    var card = el("button", null, "st-row");
    card.type = "button";
    card.setAttribute("aria-pressed", pressed ? "true" : "false");
    card.appendChild(el("b", title));
    return card;
  }

  function paintFallback(kind) {
    var state = helpers.fallbackState(kind);
    lastView = null;
    filterKey = "";
    $("st-overall").textContent = state.title;
    $("st-overall").className = "st-badge st-unknown";
    $("st-uptime").textContent = "Not available";
    $("st-components").textContent = "";
    $("st-incidents").textContent = "";
    if ($("st-maintenance")) $("st-maintenance").textContent = "";
    $("st-message").textContent = state.message;
    $("st-message").hidden = false;
    $("st-updated").textContent = "";
    if ($("st-kpis")) {
      $("st-kpis").textContent = "";
      $("st-kpis").hidden = true;
    }
    paintBanner();
    setHidden("st-live", true);
  }

  function paintStatus(view) {
    lastView = view;
    $("st-overall").textContent = view.overallLabel;
    $("st-overall").className = "st-badge " + helpers.statusClass(view.overall);
    $("st-uptime").textContent = view.uptime24h;
    $("st-message").hidden = true;
    $("st-message").textContent = "";
    $("st-updated").textContent = view.generatedAt ? ("Updated " + view.generatedAt) : "";
    paintKpis(view);
    paintBanner();
    var components = $("st-components");
    var incidents = $("st-incidents");
    var maintenance = $("st-maintenance");
    components.textContent = "";
    incidents.textContent = "";
    if (maintenance) maintenance.textContent = "";
    var componentRows = view.components.filter(function (row) {
      if (filterKey === "operational" || filterKey === "degraded" || filterKey === "outage") return row.status === filterKey;
      if (filterKey === "incidents" || filterKey === "maintenance") return false;
      return true;
    });
    var incidentRows = view.incidents.filter(function () {
      return !filterKey || filterKey === "overall" || filterKey === "incidents";
    });
    var maintenanceRows = (view.maintenanceWindows || []).filter(function () {
      return !filterKey || filterKey === "overall" || filterKey === "maintenance";
    });
    if (!componentRows.length) {
      components.appendChild(el("p", filterKey ? "No components match this filter." : "No component rows were returned.", "note"));
    } else {
      componentRows.forEach(function (row) {
        var card = makeRow(row.name, false);
        card.appendChild(el("span", row.statusLabel, "st-badge " + helpers.statusClass(row.status)));
        if (row.detail) card.appendChild(el("p", row.detail, "note"));
        bindActivate(card, function () {
          var open = card.getAttribute("aria-pressed") === "true";
          card.setAttribute("aria-pressed", open ? "false" : "true");
        });
        components.appendChild(card);
      });
    }
    if (!incidentRows.length) {
      incidents.appendChild(el("p", filterKey && filterKey !== "incidents" && filterKey !== "overall" ? "No incidents match this filter." : "No active incidents", "note"));
    } else {
      incidentRows.forEach(function (row) {
        var card = makeRow(row.title, false);
        card.appendChild(el("span", row.status, "note"));
        if (row.severity) card.appendChild(el("span", row.severity, "note"));
        if (row.summary) card.appendChild(el("p", row.summary, "note"));
        if (row.startedAt) card.appendChild(el("p", "Started " + row.startedAt, "note"));
        if (row.resolvedAt) card.appendChild(el("p", "Resolved " + row.resolvedAt, "note"));
        incidents.appendChild(card);
      });
    }
    if (maintenance) {
      if (!maintenanceRows.length) {
        maintenance.appendChild(el("p", filterKey && filterKey !== "maintenance" && filterKey !== "overall" ? "No maintenance windows match this filter." : "No scheduled maintenance", "note"));
      } else {
        maintenanceRows.forEach(function (row) {
          var card = makeRow(row.title, false);
          if (row.startsAt || row.endsAt) card.appendChild(el("p", (row.startsAt || "") + (row.endsAt ? (" to " + row.endsAt) : ""), "note"));
          if (row.notes) card.appendChild(el("p", row.notes, "note"));
          maintenance.appendChild(card);
        });
      }
    }
    setHidden("st-live", false);
    var jump = filterKey === "incidents" ? $("st-incidents-title") : filterKey === "maintenance" ? $("st-maintenance-title") : $("st-components-title");
    if (filterKey && jump && jump.scrollIntoView) jump.scrollIntoView({ block: "nearest" });
  }

  async function loadStatus() {
    paintFallback("loading");
    try {
      var res = await fetch(helpers.publicStatusUrl(SB_URL), {
        method: "GET",
        headers: { apikey: SB_ANON }
      });
      if (res.status === 404) {
        paintFallback("missing");
        return;
      }
      if (!res.ok) {
        paintFallback("error");
        return;
      }
      var payload = await res.json().catch(function () { return null; });
      if (!payload) {
        paintFallback("error");
        return;
      }
      paintStatus(helpers.parsePublicStatus(payload));
    } catch (err) {
      paintFallback("error");
    }
  }

  if ($("st-retry")) $("st-retry").addEventListener("click", loadStatus);
  if ($("st-filter-clear")) $("st-filter-clear").addEventListener("click", clearFilter);
  loadStatus();
})();
