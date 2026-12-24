/* Staff Visual Regression tab. */
(function (root) {
  var h = root.hdBatch3;
  if (!h) return;

  var bound = false;
  var pages = [];
  var runs = [];
  var selectedPageId = "";
  var selectedRunId = "";
  var editingPageId = "";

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

  function fillServices() {
    var sel = $("b3-vis-service");
    var filter = $("b3-vis-filter-service");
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

  var visualFilter = "";

  function paintVisualKpis() {
    var host = $("visual-kpis");
    if (!host) return;
    host.textContent = "";
    var changed = pages.filter(function (row) { return Number(row.lastDiffPct) > 0; }).length;
    [
      { key: "", label: "Watched pages", value: pages.length },
      { key: "changed", label: "Visual diffs", value: changed }
    ].forEach(function (item) {
      var card = el("button", null, "stat");
      card.type = "button";
      card.setAttribute("aria-pressed", visualFilter === item.key ? "true" : "false");
      card.appendChild(el("b", String(item.value)));
      card.appendChild(el("span", item.label));
      card.addEventListener("click", function () {
        visualFilter = visualFilter === item.key ? "" : item.key;
        paintPages();
      });
      host.appendChild(card);
    });
  }

  function paintPages() {
    var host = $("b3-vis-list");
    if (!host) return;
    host.textContent = "";
    paintVisualKpis();
    var rows = pages.filter(function (row) {
      return visualFilter !== "changed" || Number(row.lastDiffPct) > 0;
    });
    if (!rows.length) {
      host.appendChild(el("p", "No watched pages yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", row.name));
      card.appendChild(el("p", (row.serviceName || "Service") + " · " + row.url, "note"));
      card.appendChild(el("p", "Viewport " + row.viewportWidth + " x " + row.viewportHeight + ". Threshold " + row.diffThresholdPct + "%.", "note"));
      card.appendChild(el("p", "Last run: " + (row.lastRunStatus || "none") + (row.lastDiffPct == null ? "" : (" · " + row.lastDiffPct + "%")) + (row.lastRunAt ? (" · " + h.formatBrisbane(row.lastRunAt)) : ""), "note"));
      var acts = el("div", null, "batch3-actions");
      var inspect = el("button", "Inspect runs", "btn");
      inspect.type = "button";
      inspect.addEventListener("click", function () { selectedPageId = row.id; loadRuns(); });
      acts.appendChild(inspect);
      if (canWrite()) {
        var edit = el("button", "Edit", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillPageForm(row); });
        acts.appendChild(edit);
        var del = el("button", "Delete", "btn sec");
        del.type = "button";
        del.addEventListener("click", function () { deletePage(row); });
        acts.appendChild(del);
      }
      card.appendChild(acts);
      host.appendChild(card);
    });
  }

  function paintRuns() {
    var host = $("b3-vis-runs");
    if (!host) return;
    host.textContent = "";
    if (!selectedPageId) {
      host.appendChild(el("p", "Choose a watched page to inspect runs.", "note"));
      return;
    }
    if (!runs.length) {
      host.appendChild(el("p", "No visual regression runs recorded yet.", "note"));
      return;
    }
    runs.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", "Run " + (row.status || "unknown")));
      card.appendChild(el("p", (row.diffPct == null ? "Diff not recorded" : (row.diffPct + "% diff")) + (row.createdAt ? (" · " + h.formatBrisbane(row.createdAt)) : ""), "note"));
      var open = el("button", "Open viewer", "btn sec");
      open.type = "button";
      open.addEventListener("click", function () { openViewer(row); });
      card.appendChild(open);
      host.appendChild(card);
    });
  }

  function fillPageForm(row) {
    editingPageId = row && row.id ? row.id : "";
    if ($("b3-vis-service")) $("b3-vis-service").value = row ? row.serviceId : "";
    if ($("b3-vis-name")) $("b3-vis-name").value = row ? row.name : "";
    if ($("b3-vis-url")) $("b3-vis-url").value = row ? row.url : "";
    if ($("b3-vis-width")) $("b3-vis-width").value = row ? String(row.viewportWidth) : "1280";
    if ($("b3-vis-height")) $("b3-vis-height").value = row ? String(row.viewportHeight) : "800";
    if ($("b3-vis-threshold")) $("b3-vis-threshold").value = row ? String(row.diffThresholdPct) : "1";
    if ($("b3-vis-active")) $("b3-vis-active").checked = row ? row.active : true;
    setMsg("b3-vis-msg", editingPageId ? "Editing watched page." : "");
  }

  async function loadPages() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_visual_diff_pages", h.listVisualPagesArgs($("b3-vis-filter-service") && $("b3-vis-filter-service").value));
    if (r.error) {
      pages = [];
      paintPages();
      setMsg("b3-vis-list-msg", h.honestError(r.error, "Could not load watched pages."));
      return;
    }
    pages = h.visualPageList(r.data);
    paintPages();
    setMsg("b3-vis-list-msg", "");
  }

  async function loadRuns() {
    var b = bridge();
    if (!b || !b.sb || !selectedPageId) { paintRuns(); return; }
    var r = await b.sb().rpc("staff_list_visual_diff_runs", h.listVisualRunsArgs(selectedPageId, 20));
    if (r.error) {
      runs = [];
      paintRuns();
      setMsg("b3-vis-run-msg", h.honestError(r.error, "Could not load visual regression runs."));
      return;
    }
    runs = h.visualRunList(r.data);
    paintRuns();
    setMsg("b3-vis-run-msg", "");
  }

  async function savePage() {
    if (!canWrite()) return;
    var b = bridge();
    var check = h.upsertVisualPageArgs({
      id: editingPageId,
      serviceId: $("b3-vis-service") && $("b3-vis-service").value,
      name: $("b3-vis-name") && $("b3-vis-name").value,
      url: $("b3-vis-url") && $("b3-vis-url").value,
      viewportWidth: $("b3-vis-width") && $("b3-vis-width").value,
      viewportHeight: $("b3-vis-height") && $("b3-vis-height").value,
      diffThresholdPct: $("b3-vis-threshold") && $("b3-vis-threshold").value,
      active: $("b3-vis-active") && $("b3-vis-active").checked
    });
    if (!check.ok) { setMsg("b3-vis-msg", check.error); return; }
    setMsg("b3-vis-msg", "Saving watched page...");
    var r = await b.sb().rpc("staff_upsert_visual_diff_page", check.args);
    if (r.error) { setMsg("b3-vis-msg", h.honestError(r.error, "Could not save the watched page.")); return; }
    fillPageForm(null);
    await loadPages();
    setMsg("b3-vis-msg", "Watched page saved.");
  }

  async function deletePage(row) {
    if (!canWrite() || !row) return;
    var b = bridge();
    var r = await b.sb().rpc("staff_delete_visual_diff_page", { p_id: row.id });
    if (r.error) { setMsg("b3-vis-msg", h.honestError(r.error, "Could not delete the watched page.")); return; }
    if (selectedPageId === row.id) { selectedPageId = ""; runs = []; paintRuns(); }
    await loadPages();
    setMsg("b3-vis-msg", "Watched page deleted.");
  }

  async function fetchEvidence(runId, kind) {
    var b = bridge();
    if (!b || !b.sb) return "";
    var check = h.visualEvidenceBody(runId, kind);
    if (!check.ok) return "";
    var sess = await b.sb().auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) return "";
    var res;
    try {
      res = await fetch(h.functionUrl("staff-visual-diff-evidence-url"), {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          apikey: h.SB_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(check.body)
      });
    } catch (err) {
      return "";
    }
    var json = await res.json().catch(function () { return {}; });
    return h.signedUrlFromPayload(json, h.SB_URL);
  }

  function setImage(id, url, alt) {
    var img = $(id);
    if (!img) return;
    if (!url) {
      img.removeAttribute("src");
      img.hidden = true;
      img.alt = alt + " unavailable";
      return;
    }
    img.hidden = false;
    img.alt = alt;
    img.src = url;
  }

  async function openViewer(row) {
    selectedRunId = row && row.id ? row.id : "";
    setMsg("b3-vis-view-msg", "Loading signed screenshots...");
    var baseline = await fetchEvidence(selectedRunId, "baseline");
    var current = await fetchEvidence(selectedRunId, "current");
    var diff = await fetchEvidence(selectedRunId, "diff");
    setImage("b3-vis-baseline", baseline, "Baseline screenshot");
    setImage("b3-vis-current", current, "Current screenshot");
    setImage("b3-vis-diff", diff, "Diff screenshot");
    if (!baseline && !current && !diff) {
      setMsg("b3-vis-view-msg", "Signed screenshot URLs were missing or not pinned to Storage.");
      return;
    }
    setMsg("b3-vis-view-msg", "Baseline, current and diff screenshots.");
  }

  async function approveBaseline() {
    if (!canWrite() || !selectedRunId) {
      setMsg("b3-vis-view-msg", "Open a run before approving a new baseline.");
      return;
    }
    var b = bridge();
    var r = await b.sb().rpc("staff_approve_visual_baseline", { p_run_id: selectedRunId });
    if (r.error) { setMsg("b3-vis-view-msg", h.honestError(r.error, "Could not approve the new baseline.")); return; }
    await loadPages();
    await loadRuns();
    setMsg("b3-vis-view-msg", "Approved as the new baseline.");
  }

  function onShow() {
    fillServices();
    loadPages();
    paintRuns();
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("b3-vis-filter-service")) $("b3-vis-filter-service").addEventListener("change", loadPages);
    if ($("b3-vis-save")) $("b3-vis-save").addEventListener("click", savePage);
    if ($("b3-vis-reset")) $("b3-vis-reset").addEventListener("click", function () { fillPageForm(null); });
    if ($("b3-vis-approve")) $("b3-vis-approve").addEventListener("click", approveBaseline);
  }

  root.Batch3Visual = { bind: bind, onShow: onShow };
})(typeof globalThis !== "undefined" ? globalThis : this);
