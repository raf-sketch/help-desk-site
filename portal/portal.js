(function () {
  var SB_URL = portal.SB_URL;
  var SB_KEY = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
  var sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: {
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      storageKey: portal.STORAGE_KEY
    }
  });
  var $ = function (id) { return document.getElementById(id); };
  var session = null;
  var services = [];
  var currentId = "";
  var shotUrl = "";
  var restoreView = portal.restoreDrillView([], { unavailable: true });
  var ecoTab = "overview";
  var lastOverview = null;
  var lastBillingPayload = null;
  var lastBillingLive = false;
  var portalFilter = "";
  var lastJourneys = [];
  var lastIncidents = [];
  var lastReports = [];

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function svgEl(name) {
    return document.createElementNS("http://www.w3.org/2000/svg", name);
  }

  function show(id) {
    ["loading", "login", "denied", "app"].forEach(function (key) {
      $(key).classList.toggle("hide", key !== id);
    });
  }

  function setText(id, text) {
    var node = $(id);
    if (node) node.textContent = text == null ? "" : String(text);
  }

  function showError(id, message) {
    var node = $(id);
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("hide", !message);
  }

  function requestedServiceId() {
    try {
      return new URLSearchParams(location.search).get("service") || "";
    } catch (e) {
      return "";
    }
  }

  function paintRing(score, bandClass) {
    var host = $("score-ring");
    portal.clearNode(host);
    var svg = svgEl("svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", score == null ? "Health score unavailable" : ("Health score " + score + " out of 100"));
    var track = svgEl("circle");
    track.setAttribute("cx", "60");
    track.setAttribute("cy", "60");
    track.setAttribute("r", "48");
    track.setAttribute("fill", "none");
    track.setAttribute("stroke", "#E5E7EB");
    track.setAttribute("stroke-width", "10");
    var arc = svgEl("circle");
    var radius = 48;
    var circ = 2 * Math.PI * radius;
    var pct = score == null ? 0 : Math.max(0, Math.min(100, score)) / 100;
    arc.setAttribute("cx", "60");
    arc.setAttribute("cy", "60");
    arc.setAttribute("r", String(radius));
    arc.setAttribute("fill", "none");
    arc.setAttribute("stroke", bandClass === "band-healthy" ? "#0F6B61" : bandClass === "band-attention" ? "#7A4A00" : bandClass === "band-risk" ? "#9A3412" : "#9F2A12");
    arc.setAttribute("stroke-width", "10");
    arc.setAttribute("stroke-linecap", "round");
    arc.setAttribute("stroke-dasharray", String(circ));
    arc.setAttribute("stroke-dashoffset", String(circ * (1 - pct)));
    arc.setAttribute("transform", "rotate(-90 60 60)");
    svg.appendChild(track);
    svg.appendChild(arc);
    host.appendChild(svg);
  }

  function paintPortfolio() {
    var host = $("portfolio");
    portal.clearNode(host);
    services.forEach(function (row) {
      var btn = el("button", null, "svc-card");
      btn.type = "button";
      btn.setAttribute("aria-pressed", row.serviceId === currentId ? "true" : "false");
      btn.appendChild(el("strong", row.name));
      btn.appendChild(el("span", row.code, "note"));
      if (row.paused) btn.appendChild(el("span", "Monitoring paused", "pill paused"));
      else if (row.score != null) btn.appendChild(el("span", String(row.score) + " / 100 · " + portal.bandLabel(row.scoreBand), portal.bandClass(row.scoreBand) + " band"));
      else btn.appendChild(el("span", "Score pending", "note"));
      btn.addEventListener("click", function () { openService(row.serviceId); });
      host.appendChild(btn);
    });
    $("switcher-wrap").classList.toggle("hide", services.length < 2);
    var select = $("service-switch");
    portal.clearNode(select);
    services.forEach(function (row) {
      var opt = document.createElement("option");
      opt.value = row.serviceId;
      opt.textContent = row.name;
      if (row.serviceId === currentId) opt.selected = true;
      select.appendChild(opt);
    });
  }

  function scrollToId(id) {
    var node = $(id);
    if (node && node.scrollIntoView) node.scrollIntoView({ block: "start" });
  }

  function setPortalFilter(next, targetId) {
    portalFilter = portalFilter === next ? "" : next;
    paintPortalBanner();
    paintPortalKpis();
    if (lastOverview) {
      paintPillars(portal.scoreView(lastOverview));
      paintMetrics(lastOverview);
    }
    paintJourneys(lastJourneys);
    paintIncidents(lastIncidents);
    paintReports(lastReports);
    if (portalFilter && targetId) scrollToId(targetId);
  }

  function paintPortalBanner() {
    var banner = $("portal-filter-banner");
    var text = $("portal-filter-text");
    if (!banner || !text) return;
    if (!portalFilter) {
      banner.classList.add("hide");
      text.textContent = "";
      return;
    }
    banner.classList.remove("hide");
    text.textContent = "Showing " + portalFilter.replace(/-/g, " ") + ".";
  }

  function paintPortalKpis() {
    var host = $("portal-kpis");
    if (!host) return;
    portal.clearNode(host);
    var metrics = lastOverview ? portal.overviewMetrics(cadenceSource(lastOverview)) : null;
    [
      ["health", "Service health", metrics ? metrics.status.label : "Open a service", "metrics-title"],
      ["journeys", "Journeys", String(lastJourneys.length), "journeys-title"],
      ["incidents", "Open incidents", metrics ? String(metrics.openIncidents) : "0", "incidents-title"],
      ["reports", "Monthly reports", String(lastReports.length), "reports-title"],
      ["tickets", "Tickets", "Open tickets", "portal-tickets-title"],
      ["backups", "Backups", metrics && metrics.backup.included ? "Included" : "Not included", "backup-title"]
    ].forEach(function (item) {
      var btn = el("button", null, "metric");
      btn.type = "button";
      btn.id = "portal-kpi-" + item[0];
      btn.setAttribute("aria-pressed", portalFilter === item[0] ? "true" : "false");
      btn.appendChild(el("h3", item[1]));
      btn.appendChild(el("p", item[2]));
      btn.addEventListener("click", function () { setPortalFilter(item[0], item[3]); });
      host.appendChild(btn);
    });
  }

  function paintPillars(view) {
    var host = $("pillars");
    portal.clearNode(host);
    view.pillars.forEach(function (pillar) {
      var card = el("button", null, "pillar");
      card.type = "button";
      card.setAttribute("aria-pressed", portalFilter === ("pillar-" + pillar.key) ? "true" : "false");
      card.appendChild(el("h3", pillar.label));
      card.appendChild(el("span", pillar.stateLabel, "badge st-" + pillar.state));
      card.appendChild(el("p", "Weight " + pillar.weight, "note"));
      card.appendChild(el("p", pillar.reason));
      card.addEventListener("click", function () { setPortalFilter("pillar-" + pillar.key, "pillars-title"); });
      host.appendChild(card);
    });
    setText("pillars-note", view.pillarsNote);
  }

  function currentServiceRow() {
    var i;
    for (i = 0; i < services.length; i++) {
      if (services[i].serviceId === currentId) return services[i];
    }
    return {};
  }

  function cadenceSource(overview) {
    var listed = currentServiceRow();
    var src = Object.assign({}, listed, overview || {});
    if ((overview == null || overview.uptime_interval_seconds == null || overview.uptime_interval_seconds === "") && listed.uptimeIntervalSeconds != null) {
      src.uptime_interval_seconds = listed.uptimeIntervalSeconds;
    }
    return src;
  }

  function paintUptimeCadence(overview) {
    var cadence = portal.uptimeCadence(cadenceSource(overview));
    var badge = $("uptime-cadence");
    if (!badge) return cadence;
    badge.className = "badge " + cadence.className;
    badge.textContent = cadence.label;
    return cadence;
  }

  function paintMetrics(overview) {
    var metrics = portal.overviewMetrics(cadenceSource(overview));
    var cadence = paintUptimeCadence(overview);
    var host = $("metrics");
    portal.clearNode(host);
    [
      ["30-day uptime", metrics.uptime],
      ["p95 latency", metrics.p95],
      ["SSL expiry", metrics.ssl],
      ["Domain renewal", metrics.domain],
      ["Open incidents", String(metrics.openIncidents)]
    ].forEach(function (pair) {
      var key = pair[0].toLowerCase().replace(/[^a-z0-9]+/g, "-");
      var card = el("button", null, "metric");
      card.type = "button";
      card.setAttribute("aria-pressed", portalFilter === key ? "true" : "false");
      card.appendChild(el("h3", pair[0]));
      card.appendChild(el("p", pair[1]));
      if (pair[0] === "30-day uptime") card.appendChild(el("span", cadence.label, "badge " + cadence.className));
      card.addEventListener("click", function () {
        var target = pair[0] === "Open incidents" ? "incidents-title" : pair[0] === "SSL expiry" || pair[0] === "Domain renewal" ? "security-title" : "trends-title";
        setPortalFilter(key, target);
      });
      host.appendChild(card);
    });
    var pill = $("status-pill");
    pill.className = "pill " + metrics.status.key;
    pill.textContent = metrics.status.label;
    setText("uptime-banner", metrics.uptime === "-" ? "30-day uptime unavailable" : ("30-day uptime " + metrics.uptime));

    var backup = $("backup");
    var restoreBadge;
    portal.clearNode(backup);
    if (!metrics.backup.included) {
      backup.appendChild(el("p", "Off-site backups are not included for this service."));
    } else {
      backup.appendChild(el("p", "Last successful off-site backup: " + metrics.backup.lastSuccessLabel));
      backup.appendChild(el("p", "Storage region: " + metrics.backup.region));
      backup.appendChild(el("p", "Successful backups in 30 days: " + metrics.backup.success30d + " of " + metrics.backup.runs30d));
    }
    restoreBadge = el("p", restoreView.label, "badge restore-badge restore-" + restoreView.tone);
    restoreBadge.id = "restore-drill";
    restoreBadge.setAttribute("role", "status");
    backup.appendChild(restoreBadge);
    if (restoreView.pitrActive === true && restoreView.pitrLabel) {
      var pitrBadge = el("p", restoreView.pitrLabel, "badge restore-badge restore-pitr");
      pitrBadge.id = "restore-pitr";
      pitrBadge.setAttribute("role", "status");
      backup.appendChild(pitrBadge);
    }

    var security = $("security");
    portal.clearNode(security);
    metrics.security.forEach(function (row) {
      var line = el("p");
      line.appendChild(el("strong", row.name + ": "));
      line.appendChild(document.createTextNode(row.label));
      security.appendChild(line);
    });
  }

  function paintTrends(rows) {
    var host = $("trends");
    portal.clearNode(host);
    if (!rows.length) {
      host.appendChild(el("p", "No daily trend data yet.", "note"));
      return;
    }
    var bars = el("div", null, "bars");
    bars.setAttribute("role", "img");
    bars.setAttribute("aria-label", "Daily uptime for the last 30 days");
    rows.forEach(function (row) {
      var bar = el("div", null, "bar" + (row.uptimePct != null && row.uptimePct < 99 ? " low" : ""));
      var height = row.uptimePct == null ? 8 : Math.max(8, Math.round(row.uptimePct));
      bar.style.height = height + "%";
      bar.title = (row.day || "Day") + ": " + (row.uptimePct == null ? "no checks" : portal.formatPercent(row.uptimePct));
      bars.appendChild(bar);
    });
    host.appendChild(bars);
    var last = rows[rows.length - 1];
    host.appendChild(el("p", "Latest day p95 latency: " + portal.formatMs(last && last.p95Ms), "note"));
  }

  function paintJourneys(rows) {
    var host = $("journeys");
    lastJourneys = rows || [];
    portal.clearNode(host);
    if (!rows.length) {
      host.appendChild(el("p", "No enabled customer journeys for this service.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("button", null, "journey");
      card.type = "button";
      card.setAttribute("aria-pressed", portalFilter === "journeys" ? "true" : "false");
      card.addEventListener("click", function () { setPortalFilter("journeys", "journeys-title"); });
      card.appendChild(el("h3", row.name));
      card.appendChild(el("p", row.critical ? "Critical journey" : "Journey", "note"));
      card.appendChild(el("p", "Last status: " + (row.lastStatus || "Pending initial check")));
      card.appendChild(el("p", "Last passed: " + portal.formatBrisbane(row.lastPassedAt)));
      card.appendChild(el("p", "30-day pass rate: " + portal.formatPercent(row.passRate)));
      card.appendChild(el("p", "Average duration: " + portal.formatMs(row.avgDurationMs)));
      if (row.screenshotRunId) {
        var img = document.createElement("img");
        img.className = "shot";
        img.alt = "Masked screenshot for " + row.name;
        img.hidden = true;
        card.appendChild(img);
        loadScreenshot(row.screenshotRunId, img, row.name);
      }
      host.appendChild(card);
    });
  }

  function paintIncidents(rows) {
    var host = $("incidents");
    lastIncidents = rows || [];
    portal.clearNode(host);
    if (!rows.length) {
      host.appendChild(el("p", "No recent incidents.", "note"));
      return;
    }
    var list = el("ol", null, "tl");
    rows.forEach(function (row) {
      var item = el("li");
      var btn = el("button", null, "incident-row");
      btn.type = "button";
      btn.setAttribute("aria-pressed", portalFilter === "incidents" ? "true" : "false");
      btn.appendChild(el("strong", row.category));
      btn.appendChild(el("span", " · " + (row.status || "open")));
      btn.appendChild(el("div", "Opened " + portal.formatBrisbane(row.openedAt), "note"));
      btn.appendChild(el("div", "Updated " + portal.formatBrisbane(row.updatedAt), "note"));
      btn.addEventListener("click", function () { setPortalFilter("incidents", "incidents-title"); });
      item.appendChild(btn);
      list.appendChild(item);
    });
    host.appendChild(list);
  }

  function helpHealthFromOverview(overview) {
    var src = overview || {};
    var view = portal.scoreView(src);
    var status = portal.statusPill(src);
    return {
      score: view.paused ? null : view.score,
      statusLabel: status.label,
      bandLabel: view.paused ? "" : view.bandLabel,
      paused: view.paused
    };
  }

  function paintEcoLink(host, row) {
    var link;
    if (!row || !row.href) return;
    link = document.createElement("a");
    link.href = row.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = row.linkLabel || (row.sso ? "Open with SSO" : ("Open " + row.label));
    host.appendChild(link);
  }

  function paintEcoMetrics(host, row) {
    if (!row) return;
    if (row.liveMetrics) {
      if (row.scoreLabel) host.appendChild(el("p", row.scoreLabel, "eco-score"));
      if (row.bandLabel) host.appendChild(el("p", row.bandLabel));
      if (row.statusLabel) {
        if (row.key === "arke_help") host.appendChild(el("p", row.statusLabel, "note"));
        else host.appendChild(el("span", row.statusLabel, "badge eco-status"));
      }
      if (row.summaryText) host.appendChild(el("p", row.summaryText));
      if (row.checkedLabel) host.appendChild(el("p", "Checked " + row.checkedLabel, "note eco-checked"));
      return;
    }
    host.appendChild(el("p", row.metricsNote, "note"));
  }

  function paintEcoCard(row) {
    var card = el("article", null, "eco-card");
    card.setAttribute("data-product", row.key);
    card.appendChild(el("h3", row.label));
    card.appendChild(el("p", row.entitlementLabel, "note"));
    paintEcoMetrics(card, row);
    if (row.upgradeNote) card.appendChild(el("p", row.upgradeNote, "note"));
    paintEcoLink(card, row);
    return card;
  }

  function setHelpOnlyVisible(visible) {
    var nodes = document.querySelectorAll(".help-only");
    var i;
    for (i = 0; i < nodes.length; i += 1) {
      if (nodes[i].id === "paused-banner" || nodes[i].id === "outage-banner" || nodes[i].id === "score-panel") continue;
      nodes[i].classList.toggle("hide", !visible);
    }
    if (!visible) {
      $("paused-banner").classList.add("hide");
      $("outage-banner").classList.add("hide");
      $("score-panel").classList.add("hide");
    } else if (lastOverview) {
      paintOverview(lastOverview);
    }
  }

  function paintEcosystem() {
    var view;
    var host;
    var productHost;
    var selected;
    var tabs = $("eco-switch");
    if (!tabs || typeof billing === "undefined" || !billing.ecosystemView) return;
    view = billing.ecosystemView(
      lastBillingLive ? lastBillingPayload : null,
      lastOverview && lastOverview.subscription_tier,
      { live: lastBillingLive },
      helpHealthFromOverview(lastOverview)
    );
    portal.clearNode(tabs);
    (view.switcher || []).forEach(function (item) {
      var btn = el("button", item.label);
      btn.type = "button";
      btn.id = "eco-tab-" + item.key;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", item.key === ecoTab ? "true" : "false");
      btn.setAttribute("aria-controls", item.key === "overview" ? "eco-overview" : "eco-product");
      btn.addEventListener("click", function () {
        ecoTab = item.key;
        paintEcosystem();
      });
      tabs.appendChild(btn);
    });
    host = $("eco-overview");
    productHost = $("eco-product");
    portal.clearNode(host);
    portal.clearNode(productHost);
    if (ecoTab === "overview") {
      host.classList.remove("hide");
      productHost.classList.add("hide");
      (view.products || []).forEach(function (row) {
        host.appendChild(paintEcoCard(row));
      });
      setHelpOnlyVisible(true);
      return;
    }
    host.classList.add("hide");
    productHost.classList.remove("hide");
    selected = (view.products || []).filter(function (row) { return row.key === ecoTab; })[0];
    if (selected) {
      productHost.setAttribute("aria-labelledby", "eco-tab-" + selected.key);
      productHost.appendChild(el("h3", selected.label));
      productHost.appendChild(el("p", selected.entitlementLabel));
      paintEcoMetrics(productHost, selected);
      if (selected.upgradeNote) productHost.appendChild(el("p", selected.upgradeNote, "note"));
      paintEcoLink(productHost, selected);
    }
    setHelpOnlyVisible(ecoTab === "arke_help");
  }

  function paintBilling(view) {
    var host = $("billing");
    var status;
    var grid;
    var planCard;
    var productCard;
    var addonCard;
    portal.clearNode(host);
    if (!view) {
      host.appendChild(el("p", billing.FALLBACK_BILLING, "billing-status"));
      return;
    }
    status = el("p", view.billingStatus, "billing-status" + (view.stripeActive ? " active" : ""));
    status.setAttribute("role", "status");
    host.appendChild(status);
    grid = el("div", null, "billing-grid");
    planCard = el("article", null, "billing-card");
    planCard.appendChild(el("h3", view.planLabel));
    if (view.priceLabel) planCard.appendChild(el("p", view.priceLabel));
    planCard.appendChild(el("p", view.bundleActive ? view.bundleLabel : "Standalone Arke Help plan", "note"));
    planCard.appendChild(el("p", view.engineeringLabel));
    if (view.rolloverCapMinutes) planCard.appendChild(el("p", "Rollover cap: " + view.rolloverCapMinutes + " minutes", "note"));
    else planCard.appendChild(el("p", view.rolloverLabel || "No rollover", "note"));
    if (view.journeyLabel) planCard.appendChild(el("p", view.journeyLabel, "note"));
    if (view.savingsLabel) planCard.appendChild(el("p", view.savingsLabel));
    if (view.consolidatedInvoice) planCard.appendChild(el("p", view.invoiceLabel, "note"));
    if (view.priceLabel) planCard.appendChild(el("p", "Prices in Australian dollars, all-inclusive.", "note"));
    if (view.enterpriseNote) planCard.appendChild(el("p", view.enterpriseNote, "note"));
    grid.appendChild(planCard);
    productCard = el("article", null, "billing-card");
    productCard.appendChild(el("h3", "Product entitlements"));
    var products = el("ul", null, "entitlement-list");
    (view.products || []).forEach(function (row) {
      var item = el("li");
      item.appendChild(el("span", row.label));
      item.appendChild(el("strong", row.stateLabel));
      products.appendChild(item);
    });
    productCard.appendChild(products);
    grid.appendChild(productCard);
    addonCard = el("article", null, "billing-card");
    addonCard.appendChild(el("h3", "Add-ons"));
    var addons = el("ul", null, "addon-list");
    (view.addons || []).forEach(function (row) {
      var item = el("li");
      var copy = el("div");
      copy.appendChild(el("span", row.label));
      copy.appendChild(el("div", row.priceLabel, "note"));
      item.appendChild(copy);
      item.appendChild(el("strong", row.stateLabel));
      addons.appendChild(item);
    });
    addonCard.appendChild(addons);
    grid.appendChild(addonCard);
    host.appendChild(grid);
    host.appendChild(el("p", view.readOnlyNote, "note"));
  }

  async function loadBilling(serviceId, overview) {
    var payload = null;
    var live = false;
    var sess = await sb.auth.getSession();
    var token;
    if (serviceId !== currentId) return;
    token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (token && serviceId) {
      try {
        var res = await fetch(billing.entitlementsUrl(SB_URL, serviceId), {
          method: "GET",
          headers: {
            Authorization: "Bearer " + token,
            apikey: SB_KEY
          }
        });
        if (serviceId !== currentId) return;
        if (res.status === 200) payload = await res.json().catch(function () { return null; });
        if (serviceId !== currentId) return;
      } catch (e) {
        if (serviceId !== currentId) return;
        payload = null;
      }
    }
    if (serviceId !== currentId) return;
    if (billing.hasEntitlementPayload(payload)) live = true;
    else payload = null;
    lastBillingPayload = payload;
    lastBillingLive = live;
    paintBilling(billing.entitlementsView(payload, overview && overview.subscription_tier, { live: live }));
    paintEcosystem();
  }

  function paintReports(rows) {
    var host = $("reports");
    lastReports = rows || [];
    portal.clearNode(host);
    if (!rows.length) {
      host.appendChild(el("p", "No released monthly reports yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var line = el("div", null, "report");
      var meta = el("div");
      meta.appendChild(el("strong", portal.formatMonth(row.periodMonth)));
      meta.appendChild(el("div", "Released " + portal.formatBrisbane(row.generatedAt) + " · " + portal.formatBytes(row.sizeBytes), "note"));
      var btn = el("button", "Download PDF", "btn sec");
      btn.type = "button";
      btn.addEventListener("click", function () { downloadReport(row.id, btn); });
      line.appendChild(meta);
      line.appendChild(btn);
      host.appendChild(line);
    });
  }

  async function invokeSigned(name, body) {
    var sess = await sb.auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) return "";
    var res = await fetch(SB_URL + "/functions/v1/" + name, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
    var json = await res.json().catch(function () { return {}; });
    if (res.status !== 200) return "";
    return portal.signedUrlFromPayload(json);
  }

  async function loadScreenshot(runId, img, name) {
    var url = await invokeSigned("client-journey-evidence-url", { run_id: runId });
    if (!url) return;
    img.src = url;
    img.hidden = false;
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.addEventListener("click", function () { openShot(url, name); });
    img.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openShot(url, name);
      }
    });
  }

  function openShot(url, name) {
    shotUrl = url;
    var box = $("shot-view");
    var img = $("shot-image");
    img.src = url;
    img.alt = "Masked screenshot for " + (name || "journey");
    box.classList.remove("hide");
    $("shot-close").focus();
  }

  function closeShot() {
    $("shot-view").classList.add("hide");
    $("shot-image").removeAttribute("src");
    shotUrl = "";
  }

  async function downloadReport(reportId, btn) {
    var original = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Preparing...";
    var url = await invokeSigned("client-monthly-report-url", { report_id: reportId });
    btn.disabled = false;
    btn.textContent = original;
    if (!url) {
      showError("apperr", "Could not prepare the report download.");
      return;
    }
    var a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("rel", "noopener noreferrer");
    a.setAttribute("target", "_blank");
    a.textContent = "Open PDF";
    btn.parentNode.appendChild(a);
    a.click();
  }

  function paintOverview(overview) {
    var view = portal.scoreView(overview);
    $("paused-banner").classList.toggle("hide", !view.paused);
    $("score-panel").classList.toggle("hide", view.paused);
    $("outage-banner").classList.toggle("hide", !view.outageCapped);
    if (view.outageCapped) {
      setText("outage-banner", "Critical Outage: health score is capped at 25/100 while this service is offline.");
    }
    if (view.paused) {
      setText("service-title", overview.name || "Service");
      return;
    }
    setText("service-title", overview.name || "Service");
    setText("score-value", view.score == null ? "-" : String(view.score));
    var band = $("score-band");
    band.className = "band " + view.bandClass;
    band.textContent = view.bandLabel;
    paintRing(view.score, view.bandClass);
    paintPillars(view);
    paintMetrics(overview);
    if (view.caps.length) setText("caps-note", "Caps applied: " + view.caps.join(", "));
    else setText("caps-note", "");
  }

  async function loadRestoreDrills(serviceId) {
    var res;
    try {
      res = await sb.from("backup_restore_drills")
        .select("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at")
        .eq("service_id", serviceId)
        .order("drilled_at", { ascending: false })
        .limit(20);
    } catch (e) {
      return { rows: [], unavailable: true };
    }
    if (!res || res.error) return { rows: [], unavailable: true };
    return { rows: portal.asRows(res.data), unavailable: false };
  }

  async function openService(serviceId) {
    currentId = serviceId || "";
    restoreView = portal.restoreDrillView([], { unavailable: true });
    portalFilter = "";
    lastJourneys = [];
    lastIncidents = [];
    lastReports = [];
    paintPortfolio();
    showError("apperr", "");
    $("detail").classList.add("hide");
    $("missing").classList.add("hide");
    if (!currentId) return;
    var overview = await sb.rpc("client_service_overview", { p_service_id: currentId });
    if (overview.error) {
      if (portal.rpcErrorKind(overview.error) === "not_found") {
        $("missing").classList.remove("hide");
        setText("missing", portal.notFoundMessage());
        return;
      }
      showError("apperr", "Could not load this service.");
      return;
    }
    var data = overview.data || {};
    lastOverview = data;
    lastBillingPayload = null;
    lastBillingLive = false;
    ecoTab = "overview";
    $("detail").classList.remove("hide");
    if (window.PortalTickets) PortalTickets.onService(currentId);
    paintOverview(data);
    var drills = await loadRestoreDrills(currentId);
    if (currentId !== serviceId) return;
    restoreView = portal.restoreDrillView(drills.rows, { unavailable: drills.unavailable });
    paintMetrics(data);
    paintEcosystem();
    await loadBilling(currentId, data);
    var incidents = await sb.rpc("client_list_incidents", { p_service_id: currentId, p_limit: 20 });
    paintIncidents(incidents.error ? [] : portal.incidentList(incidents.data));
    var journeys = await sb.rpc("client_list_journeys", { p_service_id: currentId });
    paintJourneys(journeys.error ? [] : portal.journeyList(journeys.data));
    var series = await sb.rpc("client_uptime_series", { p_service_id: currentId, p_days: 30 });
    paintTrends(series.error ? [] : portal.uptimeSeries(series.data));
    var reports = await sb.rpc("client_list_monthly_reports", { p_service_id: currentId });
    paintReports(reports.error ? [] : portal.reportList(reports.data));
    paintPortalKpis();
    paintPortalBanner();
    if (window.PortalBatch3) PortalBatch3.onService(currentId);
  }

  async function loadPortal() {
    var sessionRes = await sb.rpc("client_portal_session");
    if (sessionRes.error) {
      show("denied");
      setText("denied-copy", "Could not confirm portal access.");
      await sb.auth.signOut({ scope: "local" });
      return;
    }
    var view = portal.sessionView(sessionRes.data);
    if (!view.client) {
      show("denied");
      setText("denied-copy", portal.noAccessMessage() + " " + portal.staffHintMessage());
      await sb.auth.signOut({ scope: "local" });
      return;
    }
    session = view;
    setText("who", view.displayName || "Client");
    show("app");
    if (window.PortalBatch3) await PortalBatch3.afterSignIn(sb);
    var listed = await sb.rpc("client_list_services");
    if (listed.error) {
      showError("apperr", "Could not load your services.");
      return;
    }
    services = portal.serviceList(listed.data);
    var wanted = requestedServiceId();
    if (!services.length && !wanted) {
      paintPortfolio();
      $("empty-services").classList.remove("hide");
      return;
    }
    $("empty-services").classList.add("hide");
    var start = wanted || (services[0] && services[0].serviceId) || "";
    await openService(start);
  }

  async function boot() {
    var got = await sb.auth.getSession();
    var current = got.data && got.data.session;
    if (!current) {
      show("login");
      return;
    }
    await loadPortal();
  }

  $("login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    showError("loginerr", "");
    var check = portal.validateEmail($("email").value);
    if (!check.ok) {
      showError("loginerr", check.error);
      return;
    }
    var args = portal.otpArgs(check.email);
    $("login-btn").disabled = true;
    sb.auth.signInWithOtp({
      email: args.email,
      options: {
        emailRedirectTo: args.options.emailRedirectTo,
        shouldCreateUser: false
      }
    }).then(function (res) {
      $("login-btn").disabled = false;
      if (res && res.error) {
        showError("loginerr", "Could not send a sign-in link. Use the email address you were invited with.");
        return;
      }
      setText("login-status", "Check your email for a sign-in link.");
    }, function () {
      $("login-btn").disabled = false;
      showError("loginerr", "Could not send a sign-in link. Please try again.");
    });
  });

  $("signout").addEventListener("click", function () {
    sb.auth.signOut({ scope: "local" }).then(function () {
      session = null;
      services = [];
      currentId = "";
      lastOverview = null;
      lastBillingPayload = null;
      lastBillingLive = false;
      ecoTab = "overview";
      show("login");
    });
  });
  $("service-switch").addEventListener("change", function () {
    openService($("service-switch").value);
  });
  if ($("portal-filter-clear")) {
    $("portal-filter-clear").addEventListener("click", function () {
      portalFilter = "";
      paintPortalBanner();
      paintPortalKpis();
      if (lastOverview) {
        paintPillars(portal.scoreView(lastOverview));
        paintMetrics(lastOverview);
      }
      paintJourneys(lastJourneys);
      paintIncidents(lastIncidents);
      paintReports(lastReports);
    });
  }
  $("shot-close").addEventListener("click", closeShot);
  $("shot-view").addEventListener("click", function (ev) {
    if (ev.target === $("shot-view")) closeShot();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !$("shot-view").classList.contains("hide")) closeShot();
  });

  sb.auth.onAuthStateChange(function (ev) {
    if (ev === "SIGNED_OUT") {
      session = null;
    }
  });
  if (window.PortalTickets) PortalTickets.bind(sb);
  if (window.PortalBatch3) PortalBatch3.bind(sb);
  boot().catch(function () { show("login"); });
})();
