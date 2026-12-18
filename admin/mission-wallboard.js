/* 27-service wallboard. DOM only. Labels come from the sanitised mission model. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.mw = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  var SVG = "http://www.w3.org/2000/svg";

  function el(doc, tag, text, cls) {
    var node = doc.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function tone(service) {
    if (service.paused) return "paused";
    if (service.health === "healthy" || service.health === "degraded" || service.health === "down") return service.health;
    return "unknown";
  }

  function healthWord(service) {
    if (service.paused) return "Paused";
    if (service.health === "healthy") return "Healthy";
    if (service.health === "degraded") return "Degraded";
    if (service.health === "down") return "Down";
    if (service.health === "no_url") return "No URL";
    return "Unknown";
  }

  function sparkline(doc, checks) {
    var geo = root.mg.sparklineGeometry(checks, 96, 28);
    if (geo.empty) return el(doc, "p", "No checks yet", "mc-spark-empty");
    var svg = doc.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 96 28");
    svg.setAttribute("class", "mc-spark");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Latency " + geo.label);
    var title = doc.createElementNS(SVG, "title");
    title.textContent = "Latency " + geo.label;
    svg.appendChild(title);
    var poly = doc.createElementNS(SVG, "polyline");
    poly.setAttribute("points", geo.points.map(function (point) { return point.x + "," + point.y; }).join(" "));
    poly.setAttribute("fill", "none");
    poly.setAttribute("stroke", "#F26A1B");
    poly.setAttribute("stroke-width", "2");
    poly.setAttribute("stroke-linejoin", "round");
    poly.setAttribute("stroke-linecap", "round");
    svg.appendChild(poly);
    var wrap = el(doc, "div", null, "mc-spark-wrap");
    wrap.appendChild(svg);
    wrap.appendChild(el(doc, "p", geo.label, "mc-spark-label"));
    return wrap;
  }

  function expiryBadge(doc, prefix, raw, now) {
    var countdown = root.mg.expiryCountdown(raw, now);
    if (!countdown || countdown.tone === "none") return null;
    return el(doc, "span", prefix + " " + countdown.label, "mc-exp mc-exp-" + countdown.tone);
  }

  function countPills(doc, counts) {
    var row = el(doc, "div", null, "mc-pills-row");
    ["healthy", "degraded", "down", "paused"].forEach(function (key) {
      var n = counts[key] || 0;
      if (!n) return;
      row.appendChild(el(doc, "span", String(n) + " " + key, "badge b-" + key));
    });
    return row;
  }

  function render(host, state) {
    if (!host || !root.mg) return;
    var doc = host.ownerDocument;
    var model = state && state.model ? state.model : {};
    var now = state && state.now ? state.now : Date.now();
    host.textContent = "";
    var groups = root.mg.wallboardGroups(model.services || [], state && state.filter, state && state.query);
    if (!groups.length) {
      host.appendChild(el(doc, "p", "No services match", "note"));
      return;
    }
    groups.forEach(function (group) {
      var section = el(doc, "section", null, "mc-wall-group");
      section.setAttribute("aria-label", group.label);
      var head = el(doc, "div", null, "mc-grouphead");
      head.appendChild(el(doc, "h3", group.label));
      head.appendChild(countPills(doc, group.counts));
      section.appendChild(head);
      var grid = el(doc, "div", null, "mc-tiles");
      group.services.forEach(function (service) {
        var nodeId = "svc:" + service.id;
        var tile = el(doc, "button", null, "mc-tile mc-tile-" + tone(service));
        tile.type = "button";
        tile.setAttribute("data-service-id", nodeId);
        var title = el(doc, "span", null, "mc-tile-title");
        title.appendChild(el(doc, "span", service.name, "mc-tile-name"));
        title.appendChild(el(doc, "span", service.code, "mc-tile-code"));
        tile.appendChild(title);
        tile.appendChild(el(doc, "span", healthWord(service), "badge b-" + tone(service)));
        var http = service.httpStatus == null ? "-" : String(service.httpStatus);
        var latency = service.latencyMs == null ? "-" : String(service.latencyMs) + " ms";
        tile.appendChild(el(doc, "span", "HTTP " + http + " · " + latency, "mc-meta"));
        tile.appendChild(sparkline(doc, service.recentChecks));
        var badges = el(doc, "span", null, "mc-pills-row");
        var ssl = expiryBadge(doc, "SSL", service.sslExpiryAt, now);
        var domain = expiryBadge(doc, "Domain", service.domainExpiryAt, now);
        if (ssl) badges.appendChild(ssl);
        if (domain) badges.appendChild(domain);
        badges.appendChild(el(doc, "span", service.ownerBot || "Unassigned", "pill"));
        badges.appendChild(el(doc, "span", String(service.openTickets) + " open tickets", "badge"));
        badges.appendChild(el(doc, "span", String(service.openWorkItems) + " work items", "badge"));
        tile.appendChild(badges);
        tile.addEventListener("click", function () {
          if (state && state.onSelect) state.onSelect(nodeId);
        });
        grid.appendChild(tile);
      });
      section.appendChild(grid);
      host.appendChild(section);
    });
  }

  return { render: render };
});
