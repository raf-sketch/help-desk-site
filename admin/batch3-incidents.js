/* Staff Incidents & Maintenance tab. */
(function (root) {
  var h = root.hdBatch3;
  if (!h) return;

  var bound = false;
  var incidents = [];
  var windows = [];
  var editingIncidentId = "";
  var editingWindowId = "";

  function $(id) { return document.getElementById(id); }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function bridge() { return root.hdStaffBridge || null; }

  function canWrite() {
    var b = bridge();
    return !!(b && b.canWrite && b.canWrite());
  }

  function setMsg(id, text) {
    var node = $(id);
    if (node) node.textContent = text || "";
  }

  function fillServices(selectId, includeAll) {
    var sel = $(selectId);
    var b = bridge();
    var rows = b && b.services ? b.services() : [];
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var first = el("option", includeAll ? "All services" : "Choose a service");
    first.value = "";
    sel.appendChild(first);
    (rows || []).forEach(function (row) {
      var opt = el("option", (row.name || "Service") + " (" + (row.code || "") + ")");
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function localValue(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  async function invokeNotify(body) {
    var b = bridge();
    if (!b || !b.sb) return { ok: false, message: "Staff session is not ready." };
    var sess = await b.sb().auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) return { ok: false, message: "Sign in again to continue." };
    var res;
    try {
      res = await fetch(h.functionUrl("staff-notify-incident"), {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          apikey: h.SB_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body || {})
      });
    } catch (err) {
      return { ok: false, message: "Could not reach the incident notification service." };
    }
    var json = await res.json().catch(function () { return {}; });
    if (!res.ok && json.mode !== "unconfigured") {
      return { ok: false, message: h.honestError(json, "Could not notify clients.") };
    }
    return h.notifyIncidentStatus(json);
  }

  var incidentKpi = "";

  function paintIncidentKpis() {
    var host = $("incident-kpis");
    if (!host) return;
    host.textContent = "";
    var open = incidents.filter(function (row) { return row.status !== "resolved"; }).length;
    [
      { key: "", label: "All incidents", value: incidents.length },
      { key: "open", label: "Open incidents", value: open },
      { key: "windows", label: "Maintenance windows", value: windows.length }
    ].forEach(function (item) {
      var card = el("button", null, "stat");
      card.type = "button";
      card.setAttribute("aria-pressed", incidentKpi === item.key ? "true" : "false");
      card.appendChild(el("b", String(item.value)));
      card.appendChild(el("span", item.label));
      card.addEventListener("click", function () {
        incidentKpi = incidentKpi === item.key ? "" : item.key;
        if (item.key === "windows") {
          var target = $("b3-window-list");
          if (target && target.scrollIntoView) target.scrollIntoView({ block: "start" });
        } else if ($("b3-inc-filter-status")) {
          $("b3-inc-filter-status").value = "";
          paintIncidents();
        }
        paintIncidentKpis();
      });
      host.appendChild(card);
    });
  }

  function paintIncidents() {
    var host = $("b3-incident-list");
    if (!host) return;
    host.textContent = "";
    paintIncidentKpis();
    var rows = incidents.filter(function (row) {
      return incidentKpi !== "open" || row.status !== "resolved";
    });
    incidents = incidents;
    if (!rows.length) {
      host.appendChild(el("p", "No incidents match these filters.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", row.title));
      card.appendChild(el("p", (row.serviceName || "Service") + " · " + row.severity + " · " + row.status, "note"));
      if (row.summary) card.appendChild(el("p", row.summary));
      card.appendChild(el("p", "Started " + h.formatBrisbane(row.startedAt) + (row.resolvedAt ? (". Resolved " + h.formatBrisbane(row.resolvedAt)) : ""), "note"));
      card.appendChild(el("p", row.isPublic ? "Visible on the public status page." : "Internal only.", "note"));
      var acts = el("div", null, "batch3-actions");
      if (canWrite()) {
        var edit = el("button", "Edit", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillIncidentForm(row); });
        acts.appendChild(edit);
        if (row.status !== "resolved") {
          var resolve = el("button", "Resolve", "btn");
          resolve.type = "button";
          resolve.addEventListener("click", function () { resolveIncident(row); });
          acts.appendChild(resolve);
        }
        var notify = el("button", "Notify clients", "btn sec");
        notify.type = "button";
        notify.addEventListener("click", function () { notifyIncident(row); });
        acts.appendChild(notify);
      }
      card.appendChild(acts);
      host.appendChild(card);
    });
  }

  function paintWindows() {
    var host = $("b3-window-list");
    if (!host) return;
    host.textContent = "";
    if (!windows.length) {
      host.appendChild(el("p", "No maintenance windows match these filters.", "note"));
      return;
    }
    windows.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", row.title));
      card.appendChild(el("p", (row.serviceName || "Service") + " · " + h.formatBrisbane(row.startsAt) + " to " + h.formatBrisbane(row.endsAt), "note"));
      card.appendChild(el("p", row.suppressAlerts ? "Alerts suppressed during this window." : "Alerts stay active during this window.", "note"));
      if (row.notes) card.appendChild(el("p", row.notes));
      if (canWrite()) {
        var acts = el("div", null, "batch3-actions");
        var edit = el("button", "Edit", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillWindowForm(row); });
        acts.appendChild(edit);
        var del = el("button", "Delete", "btn sec");
        del.type = "button";
        del.addEventListener("click", function () { deleteWindow(row); });
        acts.appendChild(del);
        card.appendChild(acts);
      }
      host.appendChild(card);
    });
  }

  function fillIncidentForm(row) {
    editingIncidentId = row && row.id ? row.id : "";
    if ($("b3-inc-service")) $("b3-inc-service").value = row ? row.serviceId : "";
    if ($("b3-inc-title")) $("b3-inc-title").value = row ? row.title : "";
    if ($("b3-inc-summary")) $("b3-inc-summary").value = row ? row.summary : "";
    if ($("b3-inc-severity")) $("b3-inc-severity").value = row ? row.severity : "minor";
    if ($("b3-inc-status")) $("b3-inc-status").value = row ? row.status : "investigating";
    if ($("b3-inc-public")) $("b3-inc-public").checked = row ? row.isPublic : true;
    if ($("b3-inc-note")) $("b3-inc-note").value = "";
    setMsg("b3-inc-msg", editingIncidentId ? "Editing incident." : "");
  }

  function fillWindowForm(row) {
    editingWindowId = row && row.id ? row.id : "";
    if ($("b3-win-service")) $("b3-win-service").value = row ? row.serviceId : "";
    if ($("b3-win-title")) $("b3-win-title").value = row ? row.title : "";
    if ($("b3-win-start")) $("b3-win-start").value = row ? localValue(row.startsAt) : "";
    if ($("b3-win-end")) $("b3-win-end").value = row ? localValue(row.endsAt) : "";
    if ($("b3-win-suppress")) $("b3-win-suppress").checked = row ? row.suppressAlerts : true;
    if ($("b3-win-notes")) $("b3-win-notes").value = row ? row.notes : "";
    setMsg("b3-win-msg", editingWindowId ? "Editing maintenance window." : "");
  }

  async function loadIncidents() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_incidents", h.listIncidentsArgs($("b3-inc-filter-service") && $("b3-inc-filter-service").value, $("b3-inc-filter-status") && $("b3-inc-filter-status").value, 50));
    if (r.error) {
      incidents = [];
      paintIncidents();
      setMsg("b3-inc-list-msg", h.honestError(r.error, "Could not load incidents."));
      return;
    }
    incidents = h.incidentList(r.data);
    paintIncidents();
    setMsg("b3-inc-list-msg", "");
  }

  async function loadWindows() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_maintenance_windows", h.listMaintenanceArgs($("b3-win-filter-service") && $("b3-win-filter-service").value, $("b3-win-active") && $("b3-win-active").checked));
    if (r.error) {
      windows = [];
      paintWindows();
      setMsg("b3-win-list-msg", h.honestError(r.error, "Could not load maintenance windows."));
      return;
    }
    windows = h.maintenanceList(r.data);
    paintWindows();
    setMsg("b3-win-list-msg", "");
  }

  async function saveIncident() {
    if (!canWrite()) return;
    var b = bridge();
    var check = h.upsertIncidentArgs({
      id: editingIncidentId,
      serviceId: $("b3-inc-service") && $("b3-inc-service").value,
      title: $("b3-inc-title") && $("b3-inc-title").value,
      summary: $("b3-inc-summary") && $("b3-inc-summary").value,
      severity: $("b3-inc-severity") && $("b3-inc-severity").value,
      status: $("b3-inc-status") && $("b3-inc-status").value,
      isPublic: $("b3-inc-public") && $("b3-inc-public").checked,
      updateNote: $("b3-inc-note") && $("b3-inc-note").value
    });
    if (!check.ok) { setMsg("b3-inc-msg", check.error); return; }
    setMsg("b3-inc-msg", "Saving incident...");
    var r = await b.sb().rpc("staff_upsert_incident", check.args);
    if (r.error) { setMsg("b3-inc-msg", h.honestError(r.error, "Could not save the incident.")); return; }
    fillIncidentForm(null);
    await loadIncidents();
    setMsg("b3-inc-msg", "Incident saved.");
  }

  async function resolveIncident(row) {
    if (!canWrite() || !row) return;
    var b = bridge();
    var check = h.upsertIncidentArgs({
      id: row.id,
      serviceId: row.serviceId,
      title: row.title,
      summary: row.summary,
      severity: row.severity,
      status: "resolved",
      isPublic: row.isPublic,
      updateNote: "Resolved from the staff dashboard."
    });
    if (!check.ok) { setMsg("b3-inc-msg", check.error); return; }
    var r = await b.sb().rpc("staff_upsert_incident", check.args);
    if (r.error) { setMsg("b3-inc-msg", h.honestError(r.error, "Could not resolve the incident.")); return; }
    await loadIncidents();
    setMsg("b3-inc-msg", "Incident resolved.");
  }

  async function notifyIncident(row) {
    if (!canWrite() || !row) return;
    var message = $("b3-inc-notify") ? $("b3-inc-notify").value : "";
    var check = h.notifyIncidentBody(row.id, message || row.summary || row.title);
    if (!check.ok) { setMsg("b3-inc-msg", check.error); return; }
    setMsg("b3-inc-msg", "Notifying clients...");
    var status = await invokeNotify(check.body);
    setMsg("b3-inc-msg", status.message);
  }

  async function saveWindow() {
    if (!canWrite()) return;
    var b = bridge();
    var check = h.upsertMaintenanceArgs({
      id: editingWindowId,
      serviceId: $("b3-win-service") && $("b3-win-service").value,
      title: $("b3-win-title") && $("b3-win-title").value,
      startsAt: $("b3-win-start") && $("b3-win-start").value,
      endsAt: $("b3-win-end") && $("b3-win-end").value,
      suppressAlerts: $("b3-win-suppress") && $("b3-win-suppress").checked,
      notes: $("b3-win-notes") && $("b3-win-notes").value
    });
    if (!check.ok) { setMsg("b3-win-msg", check.error); return; }
    setMsg("b3-win-msg", "Saving maintenance window...");
    var r = await b.sb().rpc("staff_upsert_maintenance_window", check.args);
    if (r.error) { setMsg("b3-win-msg", h.honestError(r.error, "Could not save the maintenance window.")); return; }
    fillWindowForm(null);
    await loadWindows();
    setMsg("b3-win-msg", "Maintenance window saved.");
  }

  async function deleteWindow(row) {
    if (!canWrite() || !row) return;
    var b = bridge();
    var r = await b.sb().rpc("staff_delete_maintenance_window", { p_id: row.id });
    if (r.error) { setMsg("b3-win-msg", h.honestError(r.error, "Could not delete the maintenance window.")); return; }
    if (editingWindowId === row.id) fillWindowForm(null);
    await loadWindows();
    setMsg("b3-win-msg", "Maintenance window deleted.");
  }

  function onShow() {
    fillServices("b3-inc-filter-service", true);
    fillServices("b3-inc-service", false);
    fillServices("b3-win-filter-service", true);
    fillServices("b3-win-service", false);
    loadIncidents();
    loadWindows();
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("b3-inc-filter-service")) $("b3-inc-filter-service").addEventListener("change", loadIncidents);
    if ($("b3-inc-filter-status")) $("b3-inc-filter-status").addEventListener("change", loadIncidents);
    if ($("b3-inc-save")) $("b3-inc-save").addEventListener("click", saveIncident);
    if ($("b3-inc-reset")) $("b3-inc-reset").addEventListener("click", function () { fillIncidentForm(null); });
    if ($("b3-win-filter-service")) $("b3-win-filter-service").addEventListener("change", loadWindows);
    if ($("b3-win-active")) $("b3-win-active").addEventListener("change", loadWindows);
    if ($("b3-win-save")) $("b3-win-save").addEventListener("click", saveWindow);
    if ($("b3-win-reset")) $("b3-win-reset").addEventListener("click", function () { fillWindowForm(null); });
  }

  root.Batch3Incidents = { bind: bind, onShow: onShow };
})(typeof globalThis !== "undefined" ? globalThis : this);
