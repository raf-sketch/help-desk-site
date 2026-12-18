/* Fleet flow swimlane. DOM and SVG only. Route text comes from the sanitised model. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.mf = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  var SVG = "http://www.w3.org/2000/svg";

  function el(doc, tag, text, cls) {
    var node = doc.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function svgEl(doc, tag) {
    return doc.createElementNS(SVG, tag);
  }

  function findNode(rootEl, id) {
    var nodes = rootEl.querySelectorAll("[data-flow-id]");
    var i;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-flow-id") === id) return nodes[i];
    }
    return null;
  }

  function ribbonColour(ribbon) {
    if (ribbon.errorCount > 0 && ribbon.errorCount * 2 >= Math.max(1, ribbon.count)) return "#EF4444";
    if (ribbon.errorCount > 0) return "#F59E0B";
    return "#F26A1B";
  }

  function drawRibbons(map, svg, ribbons, state) {
    var box = map.getBoundingClientRect();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (box.width < 2 || box.height < 2) return;
    svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
    svg.setAttribute("width", String(Math.round(box.width)));
    svg.setAttribute("height", String(Math.round(box.height)));
    ribbons.forEach(function (ribbon) {
      var from = findNode(map, ribbon.fromId);
      var to = findNode(map, ribbon.toId);
      if (!from || !to) return;
      var a = from.getBoundingClientRect();
      var b = to.getBoundingClientRect();
      var ax = a.left + a.width / 2 - box.left;
      var ay = a.top + a.height / 2 - box.top;
      var bx = b.left + b.width / 2 - box.left;
      var by = b.top + b.height / 2 - box.top;
      if (bx >= ax) {
        ax = a.right - box.left;
        bx = b.left - box.left;
      } else {
        ax = a.left - box.left;
        bx = b.right - box.left;
      }
      var c1 = ax + (bx - ax) * 0.55;
      var d = "M " + round(ax) + " " + round(ay) + " C " + round(c1) + " " + round(ay) + ", " + round(c1) + " " + round(by) + ", " + round(bx) + " " + round(by);
      var width = 1.6 + Math.min(8, Math.sqrt(ribbon.count || 0) * 1.7);
      var hit = svgEl(map.ownerDocument, "path");
      hit.setAttribute("d", d);
      hit.setAttribute("fill", "none");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", String(Math.max(14, width + 8)));
      hit.setAttribute("class", "mc-ribbon-hit");
      hit.setAttribute("data-route", ribbon.id);
      hit.addEventListener("click", function () {
        if (state && state.onSelect) state.onSelect(ribbon.id);
      });
      svg.appendChild(hit);
      var path = svgEl(map.ownerDocument, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", ribbonColour(ribbon));
      path.setAttribute("stroke-width", String(Math.round(width * 10) / 10));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("class", ribbon.count > 0 ? "mc-ribbon is-active" : "mc-ribbon");
      path.setAttribute("data-route", ribbon.id);
      svg.appendChild(path);
    });
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function routeChip(doc, edge, state) {
    var btn = el(doc, "button", null, "mc-chip");
    btn.type = "button";
    btn.appendChild(el(doc, "span", edge.fromBot + " -> " + edge.toBot + " · " + String(edge.count)));
    if (edge.errorCount) btn.appendChild(el(doc, "span", String(edge.errorCount) + " errors", "mc-chip-err"));
    btn.addEventListener("click", function () {
      if (state && state.onSelect) state.onSelect("route:" + edge.fromBot + "|" + edge.toBot);
    });
    return btn;
  }

  function summary(doc, headline, state) {
    var box = el(doc, "div", null, "mc-flow-summary");
    box.appendChild(el(doc, "h3", "Busiest routes and bottlenecks", "sh"));
    var top = el(doc, "div", null, "mc-flow-row");
    top.appendChild(el(doc, "b", "Top routes"));
    if (!headline.top.length) top.appendChild(el(doc, "span", "No routed traffic yet", "note"));
    headline.top.forEach(function (edge) { top.appendChild(routeChip(doc, edge, state)); });
    box.appendChild(top);
    var errors = el(doc, "div", null, "mc-flow-row");
    errors.appendChild(el(doc, "b", "Errors"));
    if (!headline.errors.length) errors.appendChild(el(doc, "span", "No error routes", "note"));
    headline.errors.forEach(function (edge) { errors.appendChild(routeChip(doc, edge, state)); });
    box.appendChild(errors);
    var busy = el(doc, "div", null, "mc-flow-row");
    busy.appendChild(el(doc, "b", "Open work"));
    if (headline.overdue) busy.appendChild(el(doc, "span", String(headline.overdue) + " overdue work items", "badge b-down"));
    if (!headline.busy.length && !headline.overdue) busy.appendChild(el(doc, "span", "No open tickets or work items", "note"));
    headline.busy.forEach(function (service) {
      var label = service.name + " · " + String(service.openTickets) + " tickets · " + String(service.openWorkItems) + " work";
      var btn = el(doc, "button", label, "mc-chip");
      btn.type = "button";
      btn.addEventListener("click", function () {
        if (state && state.onSelect) state.onSelect("svc:" + service.id);
      });
      busy.appendChild(btn);
    });
    box.appendChild(busy);
    return box;
  }

  function columnNode(doc, node, state) {
    var btn = el(doc, "button", null, "mc-node");
    btn.type = "button";
    btn.setAttribute("data-flow-id", node.id);
    if (node.kind === "group") {
      var row = el(doc, "span", null, "mc-node-row");
      row.appendChild(el(doc, "span", "", "mc-healthdot is-" + (node.dot || "healthy")));
      row.appendChild(el(doc, "span", node.label, "mc-node-label"));
      btn.appendChild(row);
      var counts = node.counts || {};
      var bits = [];
      if (counts.healthy) bits.push(String(counts.healthy) + " healthy");
      if (counts.degraded) bits.push(String(counts.degraded) + " degraded");
      if (counts.down) bits.push(String(counts.down) + " down");
      if (counts.paused) bits.push(String(counts.paused) + " paused");
      btn.appendChild(el(doc, "span", bits.join(", ") || "No services", "mc-meta"));
    } else {
      btn.appendChild(el(doc, "span", node.label, "mc-node-label"));
    }
    btn.addEventListener("click", function () {
      if (state && state.onSelect) state.onSelect(node.id);
    });
    return btn;
  }

  function render(host, state) {
    if (!host || !root.mg) return;
    var doc = host.ownerDocument;
    var model = state && state.model ? state.model : {};
    var flow = root.mg.buildFleetFlow(model);
    var headline = root.mg.fleetHeadline(model);
    host.textContent = "";
    host.classList.toggle("is-paused", !(state && state.motion));
    host.appendChild(summary(doc, headline, state));
    var scroll = el(doc, "div", null, "mc-flow-scroll");
    var map = el(doc, "div", null, "mc-flow-map");
    var svg = svgEl(doc, "svg");
    svg.setAttribute("class", "mc-flow-svg");
    svg.setAttribute("aria-hidden", "true");
    map.appendChild(svg);
    var cols = el(doc, "div", null, "mc-flow-cols");
    flow.columns.forEach(function (column) {
      var section = el(doc, "section", null, "mc-col");
      section.setAttribute("aria-label", column.label);
      section.appendChild(el(doc, "h3", column.label));
      column.nodes.forEach(function (node) { section.appendChild(columnNode(doc, node, state)); });
      cols.appendChild(section);
    });
    map.appendChild(cols);
    scroll.appendChild(map);
    host.appendChild(scroll);
    drawRibbons(map, svg, flow.ribbons, state);
    if (host.__flowObserver) host.__flowObserver.disconnect();
    if (typeof ResizeObserver === "function") {
      host.__flowObserver = new ResizeObserver(function () { drawRibbons(map, svg, flow.ribbons, state); });
      host.__flowObserver.observe(map);
    }
  }

  return { render: render };
});
