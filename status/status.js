(function () {
  var helpers = window.statusPage;
  var SB_URL = helpers.SB_URL;
  var SB_ANON = helpers.SB_ANON;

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

  function paintFallback(kind) {
    var state = helpers.fallbackState(kind);
    $("st-overall").textContent = state.title;
    $("st-overall").className = "st-badge st-unknown";
    $("st-uptime").textContent = "Not available";
    $("st-components").textContent = "";
    $("st-incidents").textContent = "";
    if ($("st-maintenance")) $("st-maintenance").textContent = "";
    $("st-message").textContent = state.message;
    $("st-message").hidden = false;
    $("st-updated").textContent = "";
    setHidden("st-live", true);
  }

  function paintStatus(view) {
    $("st-overall").textContent = view.overallLabel;
    $("st-overall").className = "st-badge " + helpers.statusClass(view.overall);
    $("st-uptime").textContent = view.uptime24h;
    $("st-message").hidden = true;
    $("st-message").textContent = "";
    $("st-updated").textContent = view.generatedAt ? ("Updated " + view.generatedAt) : "";
    var components = $("st-components");
    var incidents = $("st-incidents");
    var maintenance = $("st-maintenance");
    components.textContent = "";
    incidents.textContent = "";
    if (maintenance) maintenance.textContent = "";
    if (!view.components.length) {
      components.appendChild(el("p", "No component rows were returned.", "note"));
    } else {
      view.components.forEach(function (row) {
        var card = el("article", null, "st-row");
        card.appendChild(el("b", row.name));
        card.appendChild(el("span", row.statusLabel, "st-badge " + helpers.statusClass(row.status)));
        if (row.detail) card.appendChild(el("p", row.detail, "note"));
        components.appendChild(card);
      });
    }
    if (!view.incidents.length) {
      incidents.appendChild(el("p", "No active incidents", "note"));
    } else {
      view.incidents.forEach(function (row) {
        var card = el("article", null, "st-row");
        card.appendChild(el("b", row.title));
        card.appendChild(el("span", row.status, "note"));
        if (row.severity) card.appendChild(el("span", row.severity, "note"));
        if (row.summary) card.appendChild(el("p", row.summary, "note"));
        if (row.startedAt) card.appendChild(el("p", "Started " + row.startedAt, "note"));
        if (row.resolvedAt) card.appendChild(el("p", "Resolved " + row.resolvedAt, "note"));
        incidents.appendChild(card);
      });
    }
    if (maintenance) {
      var windows = view.maintenanceWindows || [];
      if (!windows.length) {
        maintenance.appendChild(el("p", "No scheduled maintenance", "note"));
      } else {
        windows.forEach(function (row) {
          var card = el("article", null, "st-row");
          card.appendChild(el("b", row.title));
          if (row.startsAt || row.endsAt) card.appendChild(el("p", (row.startsAt || "") + (row.endsAt ? (" to " + row.endsAt) : ""), "note"));
          if (row.notes) card.appendChild(el("p", row.notes, "note"));
          maintenance.appendChild(card);
        });
      }
    }
    setHidden("st-live", false);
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
  loadStatus();
})();
