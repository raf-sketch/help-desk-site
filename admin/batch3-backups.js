/* Staff Backups & Restore tab. Daily backups, stored in Sydney, show when the target is configured. */
(function (root) {
  var h = root.hdBatch3;
  if (!h) return;

  var bound = false;
  var targets = [];
  var runs = [];
  var requests = [];
  var selectedTargetId = "";
  var editingTargetId = "";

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

  function isOwner() {
    var b = bridge();
    return !!(b && b.isOwner && b.isOwner());
  }

  function setMsg(id, text) {
    var node = $(id);
    if (node) node.textContent = text || "";
  }

  function fillServices() {
    var sel = $("b3-bak-service");
    var filter = $("b3-bak-filter-service");
    var b = bridge();
    var rows = b && b.services ? b.services() : [];
    [sel, filter].forEach(function (node) {
      if (!node) return;
      var keep = node.value;
      node.textContent = "";
      var first = el("option", node === filter ? "All services" : "Choose a service");
      first.value = "";
      node.appendChild(first);
      (rows || []).forEach(function (row) {
        var opt = el("option", (row.name || "Service") + " (" + (row.code || "") + ")");
        opt.value = row.id;
        node.appendChild(opt);
      });
      if (keep) node.value = keep;
    });
  }

  var backupFilter = "";

  function paintBackupKpis() {
    var host = $("backup-kpis");
    if (!host) return;
    host.textContent = "";
    var parked = targets.filter(function (row) { return !row.s3Configured; }).length;
    [
      { key: "", label: "Backup targets", value: targets.length },
      { key: "parked", label: "Coming soon", value: parked },
      { key: "requests", label: "Restore requests", value: requests.length }
    ].forEach(function (item) {
      var card = el("button", null, "stat");
      card.type = "button";
      card.setAttribute("aria-pressed", backupFilter === item.key ? "true" : "false");
      card.appendChild(el("b", String(item.value)));
      card.appendChild(el("span", item.label));
      card.addEventListener("click", function () {
        backupFilter = backupFilter === item.key ? "" : item.key;
        if (item.key === "requests") {
          var target = $("b3-restore-list");
          if (target && target.scrollIntoView) target.scrollIntoView({ block: "start" });
        }
        paintTargets();
      });
      host.appendChild(card);
    });
  }

  function paintTargets() {
    var host = $("b3-bak-list");
    if (!host) return;
    host.textContent = "";
    paintBackupKpis();
    var rows = targets.filter(function (row) {
      return backupFilter !== "parked" || !row.s3Configured;
    });
    if (!rows.length) {
      host.appendChild(el("p", "No backup targets yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", (row.serviceName || "Service") + " · " + (row.targetType || "target")));
      card.appendChild(el("span", row.s3Badge, "badge " + (row.s3Configured ? "b-ok" : "b-warn")));
      card.appendChild(el("p", row.s3Copy, "note"));
      card.appendChild(el("p", "Region " + row.storageRegion + ". Retention " + row.retentionDays + " days. " + (row.scheduleLabel || "No schedule label") + ".", "note"));
      card.appendChild(el("p", row.enabled ? "Target enabled." : "Target disabled.", "note"));
      var acts = el("div", null, "batch3-actions");
      var history = el("button", "Run history", "btn");
      history.type = "button";
      history.addEventListener("click", function () { selectedTargetId = row.id; loadRuns(); });
      acts.appendChild(history);
      if (isOwner()) {
        var edit = el("button", "Edit target", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillTargetForm(row); });
        acts.appendChild(edit);
      }
      if (canWrite()) {
        var drill = el("button", "Log restore drill", "btn sec");
        drill.type = "button";
        drill.addEventListener("click", function () { selectedTargetId = row.id; setMsg("b3-drill-msg", "Logging a drill for this target."); });
        acts.appendChild(drill);
      }
      card.appendChild(acts);
      host.appendChild(card);
    });
  }

  function paintRuns() {
    var host = $("b3-bak-runs");
    if (!host) return;
    host.textContent = "";
    if (!runs.length) {
      host.appendChild(el("p", "No backup runs recorded yet.", "note"));
      return;
    }
    runs.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", row.status || "unknown"));
      card.appendChild(el("p", h.formatBrisbane(row.startedAt) + (row.sizeBytes == null ? "" : (" · " + h.sizeLabel(row.sizeBytes))), "note"));
      if (row.notes) card.appendChild(el("p", row.notes));
      host.appendChild(card);
    });
  }

  function paintRequests() {
    var host = $("b3-restore-list");
    if (!host) return;
    host.textContent = "";
    if (!requests.length) {
      host.appendChild(el("p", "No restore requests in this queue.", "note"));
      return;
    }
    requests.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", (row.serviceName || "Service") + " · " + row.status));
      card.appendChild(el("p", (row.targetType || "target") + " · " + (row.pointInTimeLabel || "No point-in-time label"), "note"));
      if (row.reason) card.appendChild(el("p", row.reason));
      if (canWrite()) {
        var status = document.createElement("select");
        status.setAttribute("aria-label", "Restore request status");
        h.RESTORE_STATUSES.forEach(function (value) {
          var opt = el("option", value.replace("_", " "));
          opt.value = value;
          status.appendChild(opt);
        });
        status.value = row.status;
        var notes = document.createElement("textarea");
        notes.rows = 2;
        notes.maxLength = 2000;
        notes.value = row.staffNotes || "";
        notes.setAttribute("aria-label", "Staff notes");
        var save = el("button", "Update request", "btn");
        save.type = "button";
        save.addEventListener("click", function () { updateRequest(row, status.value, notes.value); });
        card.appendChild(status);
        card.appendChild(notes);
        card.appendChild(save);
      }
      host.appendChild(card);
    });
  }

  function fillTargetForm(row) {
    editingTargetId = row && row.id ? row.id : "";
    if ($("b3-bak-service")) $("b3-bak-service").value = row ? row.serviceId : "";
    if ($("b3-bak-type")) $("b3-bak-type").value = row ? row.targetType : "database";
    if ($("b3-bak-schedule")) $("b3-bak-schedule").value = row ? row.scheduleLabel : "";
    if ($("b3-bak-retention")) $("b3-bak-retention").value = row ? String(row.retentionDays) : "30";
    if ($("b3-bak-region")) $("b3-bak-region").value = row ? row.storageRegion : "ap-southeast-2";
    if ($("b3-bak-enabled")) $("b3-bak-enabled").checked = row ? row.enabled : true;
    setMsg("b3-bak-msg", editingTargetId ? "Editing backup target." : "");
  }

  async function loadTargets() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_backup_targets", h.listBackupTargetsArgs($("b3-bak-filter-service") && $("b3-bak-filter-service").value));
    if (r.error) {
      targets = [];
      paintTargets();
      setMsg("b3-bak-list-msg", h.honestError(r.error, "Could not load backup targets."));
      return;
    }
    targets = h.backupTargetList(r.data);
    paintTargets();
    setMsg("b3-bak-list-msg", "");
  }

  async function loadRuns() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_backup_runs", h.listBackupRunsArgs(selectedTargetId, $("b3-bak-filter-service") && $("b3-bak-filter-service").value, 50));
    if (r.error) {
      runs = [];
      paintRuns();
      setMsg("b3-bak-run-msg", h.honestError(r.error, "Could not load backup runs."));
      return;
    }
    runs = h.backupRunList(r.data);
    paintRuns();
    setMsg("b3-bak-run-msg", "");
  }

  async function loadRequests() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_restore_requests", h.listRestoreRequestsArgs($("b3-restore-filter") && $("b3-restore-filter").value, 50));
    if (r.error) {
      requests = [];
      paintRequests();
      setMsg("b3-restore-msg", h.honestError(r.error, "Could not load restore requests."));
      return;
    }
    requests = h.restoreRequestList(r.data);
    paintRequests();
    setMsg("b3-restore-msg", "");
  }

  async function saveTarget() {
    if (!isOwner()) { setMsg("b3-bak-msg", "Only owners can add or edit backup targets."); return; }
    var b = bridge();
    var check = h.upsertBackupTargetArgs({
      id: editingTargetId,
      serviceId: $("b3-bak-service") && $("b3-bak-service").value,
      targetType: $("b3-bak-type") && $("b3-bak-type").value,
      scheduleLabel: $("b3-bak-schedule") && $("b3-bak-schedule").value,
      retentionDays: $("b3-bak-retention") && $("b3-bak-retention").value,
      storageRegion: $("b3-bak-region") && $("b3-bak-region").value,
      enabled: $("b3-bak-enabled") && $("b3-bak-enabled").checked
    });
    if (!check.ok) { setMsg("b3-bak-msg", check.error); return; }
    setMsg("b3-bak-msg", "Saving backup target...");
    var r = await b.sb().rpc("staff_upsert_backup_target", check.args);
    if (r.error) { setMsg("b3-bak-msg", h.honestError(r.error, "Could not save the backup target.")); return; }
    fillTargetForm(null);
    await loadTargets();
    setMsg("b3-bak-msg", "Backup target saved.");
  }

  async function logDrill() {
    if (!canWrite()) return;
    var b = bridge();
    var check = h.logBackupDrillArgs({
      targetId: selectedTargetId,
      status: $("b3-drill-status") && $("b3-drill-status").value,
      notes: $("b3-drill-notes") && $("b3-drill-notes").value,
      sizeBytes: $("b3-drill-size") && $("b3-drill-size").value
    });
    if (!check.ok) { setMsg("b3-drill-msg", check.error); return; }
    var r = await b.sb().rpc("staff_log_backup_drill", check.args);
    if (r.error) { setMsg("b3-drill-msg", h.honestError(r.error, "Could not log the restore drill.")); return; }
    setMsg("b3-drill-msg", "Restore drill logged.");
  }

  async function updateRequest(row, status, notes) {
    if (!canWrite() || !row) return;
    var b = bridge();
    var check = h.updateRestoreRequestArgs({ id: row.id, status: status, staffNotes: notes });
    if (!check.ok) { setMsg("b3-restore-msg", check.error); return; }
    var r = await b.sb().rpc("staff_update_restore_request", check.args);
    if (r.error) { setMsg("b3-restore-msg", h.honestError(r.error, "Could not update the restore request.")); return; }
    await loadRequests();
    setMsg("b3-restore-msg", "Restore request updated.");
  }

  function onShow() {
    fillServices();
    var ownerBox = $("b3-bak-owner");
    if (ownerBox) ownerBox.classList.toggle("hide", !isOwner());
    loadTargets();
    loadRuns();
    loadRequests();
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("b3-bak-filter-service")) $("b3-bak-filter-service").addEventListener("change", function () { loadTargets(); loadRuns(); });
    if ($("b3-bak-save")) $("b3-bak-save").addEventListener("click", saveTarget);
    if ($("b3-bak-reset")) $("b3-bak-reset").addEventListener("click", function () { fillTargetForm(null); });
    if ($("b3-drill-save")) $("b3-drill-save").addEventListener("click", logDrill);
    if ($("b3-restore-filter")) $("b3-restore-filter").addEventListener("change", loadRequests);
  }

  root.Batch3Backups = { bind: bind, onShow: onShow };
})(typeof globalThis !== "undefined" ? globalThis : this);
