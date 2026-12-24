/* Staff on-demand checks, SSL/DNS, broken links, performance, and Sites & Tenants. */
(function (root) {
  var h = root.hdBatch2;
  if (!h) return;

  var bound = false;
  var checkTab = "ssl";
  var directory = { tenants: [], sites: [] };
  var editingTenant = null;
  var editingSite = null;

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

  function fillServiceSelect(id, includeAll) {
    var sel = $(id);
    var b = bridge();
    var rows = b && b.services ? b.services() : [];
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var blank = el("option", includeAll ? "All services" : "Choose a service");
    blank.value = "";
    sel.appendChild(blank);
    (rows || []).forEach(function (row) {
      var opt = el("option", (row.name || "Service") + " (" + (row.code || "") + ")");
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  async function invokeCheck(serviceId, checkType) {
    var b = bridge();
    if (!b || !b.sb) return { ok: false, message: "Staff session is not ready." };
    var sess = await b.sb().auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) return { ok: false, message: "Sign in again to continue." };
    var res;
    try {
      res = await fetch(h.functionUrl("staff-run-check-now"), {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          apikey: h.SB_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(h.runCheckBody(serviceId, checkType))
      });
    } catch (err) {
      return { ok: false, message: "Could not reach the check runner." };
    }
    var json = await res.json().catch(function () { return {}; });
    json.httpStatus = res.status;
    return json;
  }

  function paintRunButtons(host, serviceId, msgId) {
    if (!host) return;
    host.textContent = "";
    if (!canWrite()) {
      host.appendChild(el("p", "Viewers can inspect results. Running a check needs an owner or agent.", "note"));
      return;
    }
    h.CHECK_TYPES.forEach(function (type) {
      var btn = el("button", "Run check now: " + h.CHECK_LABELS[type], "btn sec");
      btn.type = "button";
      btn.setAttribute("data-check-type", type);
      btn.addEventListener("click", function () { runCheck(serviceId, type, btn, msgId); });
      host.appendChild(btn);
    });
  }

  async function runCheck(serviceId, checkType, btn, msgId) {
    if (!serviceId) { setMsg(msgId, "Choose a service first."); return; }
    if (!h.checkTypeOk(checkType)) { setMsg(msgId, "Unknown check type."); return; }
    if (btn) btn.disabled = true;
    setMsg(msgId, "Running " + (h.CHECK_LABELS[checkType] || checkType) + "...");
    var json = await invokeCheck(serviceId, checkType);
    if (btn) btn.disabled = false;
    var status = h.runCheckStatus(json);
    if (json.httpStatus && json.httpStatus !== 200 && !status.unconfigured) {
      setMsg(msgId, json.message || json.error || status.message);
      return;
    }
    setMsg(msgId, status.message);
    if ($("v-checks") && !$("v-checks").classList.contains("hide")) loadCheckTab();
  }

  function onServiceOpen(row) {
    var host = $("svc-run-checks");
    if (!host) return;
    paintRunButtons(host, row && row.id, "svc-run-checks-msg");
  }

  function paintCheckKpis() {
    var host = $("check-kpis");
    if (!host) return;
    host.textContent = "";
    [
      { key: "ssl", label: "SSL and DNS" },
      { key: "links", label: "Broken links" },
      { key: "perf", label: "Performance" }
    ].forEach(function (item) {
      var card = el("button", null, "stat");
      card.type = "button";
      card.setAttribute("aria-pressed", checkTab === item.key ? "true" : "false");
      card.appendChild(el("b", item.key === checkTab ? "Open" : "View"));
      card.appendChild(el("span", item.label));
      card.addEventListener("click", function () { setCheckTab(item.key); paintCheckKpis(); });
      host.appendChild(card);
    });
  }

  function setCheckTab(name) {
    checkTab = name || "ssl";
    document.querySelectorAll("#v-checks [data-check-tab]").forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.getAttribute("data-check-tab") === checkTab ? "true" : "false");
    });
    ["ssl", "links", "perf"].forEach(function (key) {
      var panel = $("check-panel-" + key);
      if (panel) panel.classList.toggle("hide", key !== checkTab);
    });
    loadCheckTab();
  }

  async function loadCheckTab() {
    if (checkTab === "ssl") return loadDomainChecks();
    if (checkTab === "links") return loadBrokenLinks();
    return loadPerformance();
  }

  function selectedService(id) {
    return $(id) ? $(id).value : "";
  }

  async function loadDomainChecks() {
    var b = bridge();
    var host = $("check-panel-ssl");
    if (!b || !host) return;
    host.textContent = "";
    host.appendChild(el("p", "Loading SSL and DNS checks...", "note"));
    var r = await b.sb().rpc("staff_list_domain_checks", {
      p_service_id: selectedService("checks-service") || null,
      p_limit: 50
    });
    host.textContent = "";
    if (r.error) {
      host.appendChild(el("p", h.honestError(r.error, "Could not load SSL and DNS checks."), "note"));
      return;
    }
    var rows = h.domainCheckList(r.data);
    if (!rows.length) {
      host.appendChild(el("p", "No SSL or DNS checks recorded yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.appendChild(el("b", "Checked " + h.formatBrisbane(row.checkedAt)));
      var dl = document.createElement("dl");
      dl.className = "kv-mini";
      addMini(dl, "SSL expiry", h.formatBrisbane(row.sslExpiresAt));
      addMini(dl, "Domain expiry", h.formatBrisbane(row.domainExpiresAt));
      addMini(dl, "SPF", h.boolLabel(row.spfOk));
      addMini(dl, "DMARC", h.boolLabel(row.dmarcOk));
      addMini(dl, "CAA", h.boolLabel(row.caaOk));
      addMini(dl, "HSTS", h.boolLabel(row.hstsOk));
      addMini(dl, "CSP", h.boolLabel(row.cspOk));
      addMini(dl, "X-Content-Type-Options", h.boolLabel(row.contentTypeOptionsOk));
      addMini(dl, "Referrer-Policy", h.boolLabel(row.referrerPolicyOk));
      addMini(dl, "Frame protection", h.boolLabel(row.frameProtectionOk));
      card.appendChild(dl);
      host.appendChild(card);
    });
  }

  async function loadBrokenLinks() {
    var b = bridge();
    var host = $("check-panel-links");
    if (!b || !host) return;
    host.textContent = "";
    host.appendChild(el("p", "Loading broken link runs...", "note"));
    var r = await b.sb().rpc("staff_list_broken_link_runs", {
      p_service_id: selectedService("checks-service") || null,
      p_limit: 20
    });
    host.textContent = "";
    if (r.error) {
      host.appendChild(el("p", h.honestError(r.error, "Could not load broken link runs."), "note"));
      return;
    }
    var rows = h.brokenLinkRunList(r.data);
    if (!rows.length) {
      host.appendChild(el("p", "No broken link runs recorded yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.appendChild(el("b", "Status: " + row.status));
      card.appendChild(el("p", "Discovered " + row.discovered + ", checked " + row.checked + ", broken " + row.broken, "note"));
      card.appendChild(el("p", "Started " + h.formatBrisbane(row.startedAt), "note"));
      if (row.errorMessage) card.appendChild(el("p", row.errorMessage, "note"));
      if (!row.findings.length) card.appendChild(el("p", "No broken link findings.", "note"));
      row.findings.forEach(function (finding) {
        card.appendChild(el("p", (finding.url || "Link") + " · " + (finding.status || "-") + " · " + (finding.reason || "Broken"), "note"));
      });
      host.appendChild(card);
    });
  }

  async function loadPerformance() {
    var b = bridge();
    var host = $("check-panel-perf");
    if (!b || !host) return;
    host.textContent = "";
    host.appendChild(el("p", "Loading performance runs...", "note"));
    var r = await b.sb().rpc("staff_list_performance_runs", {
      p_service_id: selectedService("checks-service") || null,
      p_limit: 20
    });
    host.textContent = "";
    if (r.error) {
      var missing = h.rpcMissing(r.error);
      host.appendChild(el("p", missing ? h.performanceEmptyState([], true) : h.honestError(r.error, "Could not load performance runs."), "note"));
      return;
    }
    var rows = h.performanceRunList(r.data);
    var unconfigured = rows.some(function (row) {
      return row.status === "unavailable" || row.errorCode === "unconfigured" || row.errorCode === "missing_api_key";
    }) && rows.every(function (row) { return row.mobileScore == null && row.desktopScore == null; });
    var empty = h.performanceEmptyState(rows, unconfigured);
    if (empty) {
      host.appendChild(el("p", empty, "note"));
      if (!rows.length) return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.appendChild(el("b", "Status: " + row.status));
      if (row.errorCode) card.appendChild(el("p", "Error: " + row.errorCode, "note"));
      var dl = document.createElement("dl");
      dl.className = "kv-mini";
      addMini(dl, "Mobile score", h.scoreLabel(row.mobileScore));
      addMini(dl, "Desktop score", h.scoreLabel(row.desktopScore));
      addMini(dl, "Mobile LCP", h.msLabel(row.mobileLcp));
      addMini(dl, "Desktop LCP", h.msLabel(row.desktopLcp));
      addMini(dl, "Mobile INP", h.msLabel(row.mobileInp));
      addMini(dl, "Desktop INP", h.msLabel(row.desktopInp));
      addMini(dl, "Mobile CLS", h.clsLabel(row.mobileCls));
      addMini(dl, "Desktop CLS", h.clsLabel(row.desktopCls));
      addMini(dl, "Started", h.formatBrisbane(row.startedAt));
      card.appendChild(dl);
      host.appendChild(card);
    });
  }

  function addMini(dl, label, value) {
    dl.appendChild(el("dt", label));
    dl.appendChild(el("dd", value == null || value === "" ? "-" : String(value)));
  }

  function onChecksShow() {
    fillServiceSelect("checks-service", true);
    var host = $("checks-run");
    paintRunButtons(host, selectedService("checks-service"), "checks-run-msg");
    setCheckTab(checkTab);
    paintCheckKpis();
  }

  async function loadDirectory() {
    var b = bridge();
    var host = $("st-list");
    if (!b || !host) return;
    host.textContent = "";
    host.appendChild(el("p", "Loading sites and tenants...", "note"));
    var r = await b.sb().rpc("staff_list_sites_and_tenants");
    host.textContent = "";
    if (r.error) {
      host.appendChild(el("p", h.honestError(r.error, "Could not load sites and tenants."), "note"));
      return;
    }
    directory = h.sitesAndTenantsView(r.data);
    paintDirectory();
    fillTenantSelect();
  }

  function paintDirectory() {
    var host = $("st-list");
    if (!host) return;
    host.textContent = "";
    host.appendChild(el("h2", "Tenants", "sh"));
    if (!directory.tenants.length) host.appendChild(el("p", "No tenants yet.", "note"));
    directory.tenants.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.appendChild(el("b", row.name || row.slug));
      card.appendChild(el("p", (row.slug || "") + " · " + (row.status || "active"), "note"));
      if (isOwner()) {
        var edit = el("button", "Edit tenant", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillTenantForm(row); });
        card.appendChild(edit);
      }
      host.appendChild(card);
    });
    host.appendChild(el("h2", "Sites", "sh"));
    if (!directory.sites.length) host.appendChild(el("p", "No sites yet.", "note"));
    directory.sites.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.appendChild(el("b", (row.name || "Site") + " (" + (row.code || "") + ")"));
      card.appendChild(el("p", "Owner bot: " + (row.ownerBot || "none"), "note"));
      card.appendChild(el("p", "Aliases: " + (row.aliases.length ? row.aliases.join(", ") : "none"), "note"));
      card.appendChild(el("p", "Notify: " + (row.notifyEmails.length ? row.notifyEmails.join(", ") : "none"), "note"));
      card.appendChild(el("p", (row.isHealthcare ? "Healthcare" : "Standard") + " · attachments " + (row.attachmentsEnabled ? "on" : "off") + " · " + (row.matchable ? "matchable" : "not matchable"), "note"));
      if (isOwner()) {
        var edit = el("button", "Edit site", "btn sec");
        edit.type = "button";
        edit.addEventListener("click", function () { fillSiteForm(row); });
        card.appendChild(edit);
      }
      host.appendChild(card);
    });
  }

  function fillTenantSelect() {
    var sel = $("st-site-tenant");
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var blank = el("option", "Choose a tenant");
    blank.value = "";
    sel.appendChild(blank);
    directory.tenants.forEach(function (row) {
      var opt = el("option", row.name || row.slug);
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function fillTenantForm(row) {
    editingTenant = row || null;
    if ($("st-tenant-name")) $("st-tenant-name").value = row ? row.name : "";
    if ($("st-tenant-slug")) $("st-tenant-slug").value = row ? row.slug : "";
    if ($("st-tenant-status")) $("st-tenant-status").value = row ? row.status : "active";
    setMsg("st-tenant-msg", row ? "Editing tenant." : "");
  }

  function fillSiteForm(row) {
    editingSite = row || null;
    fillTenantSelect();
    if ($("st-site-tenant")) $("st-site-tenant").value = row ? row.tenantId : "";
    if ($("st-site-code")) $("st-site-code").value = row ? row.code : "";
    if ($("st-site-name")) $("st-site-name").value = row ? row.name : "";
    if ($("st-site-bot")) $("st-site-bot").value = row ? row.ownerBot : "";
    if ($("st-site-aliases")) $("st-site-aliases").value = row ? row.aliases.join("\n") : "";
    if ($("st-site-emails")) $("st-site-emails").value = row ? row.notifyEmails.join("\n") : "";
    if ($("st-site-health")) $("st-site-health").checked = !!(row && row.isHealthcare);
    if ($("st-site-attach")) $("st-site-attach").checked = row ? row.attachmentsEnabled : true;
    if ($("st-site-match")) $("st-site-match").checked = !!(row && row.matchable);
    setMsg("st-site-msg", row ? "Editing site." : "");
  }

  async function saveTenant() {
    var b = bridge();
    if (!b || !isOwner()) return;
    var check = h.upsertTenantArgs({
      id: editingTenant && editingTenant.id,
      name: $("st-tenant-name") && $("st-tenant-name").value,
      slug: $("st-tenant-slug") && $("st-tenant-slug").value,
      status: $("st-tenant-status") && $("st-tenant-status").value
    });
    if (!check.ok) { setMsg("st-tenant-msg", check.error); return; }
    setMsg("st-tenant-msg", "Saving tenant...");
    var r = await b.sb().rpc("staff_upsert_tenant", check.args);
    if (r.error) { setMsg("st-tenant-msg", h.honestError(r.error, "Could not save the tenant.")); return; }
    setMsg("st-tenant-msg", "Tenant saved.");
    editingTenant = null;
    await loadDirectory();
  }

  async function saveSite() {
    var b = bridge();
    if (!b || !isOwner()) return;
    var check = h.upsertSiteArgs({
      id: editingSite && editingSite.id,
      tenantId: $("st-site-tenant") && $("st-site-tenant").value,
      code: $("st-site-code") && $("st-site-code").value,
      name: $("st-site-name") && $("st-site-name").value,
      ownerBot: $("st-site-bot") && $("st-site-bot").value,
      aliases: $("st-site-aliases") && $("st-site-aliases").value,
      notifyEmails: $("st-site-emails") && $("st-site-emails").value,
      isHealthcare: $("st-site-health") && $("st-site-health").checked,
      attachmentsEnabled: $("st-site-attach") && $("st-site-attach").checked,
      matchable: $("st-site-match") && $("st-site-match").checked
    });
    if (!check.ok) { setMsg("st-site-msg", check.error); return; }
    setMsg("st-site-msg", "Saving site...");
    var r = await b.sb().rpc("staff_upsert_site", check.args);
    if (r.error) { setMsg("st-site-msg", h.honestError(r.error, "Could not save the site.")); return; }
    setMsg("st-site-msg", "Site saved.");
    editingSite = null;
    await loadDirectory();
  }

  function onSitesShow() {
    loadDirectory();
  }

  function bind() {
    if (bound) return;
    bound = true;
    document.querySelectorAll("#v-checks [data-check-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { setCheckTab(btn.getAttribute("data-check-tab")); });
    });
    if ($("checks-service")) $("checks-service").addEventListener("change", function () {
      paintRunButtons($("checks-run"), selectedService("checks-service"), "checks-run-msg");
      loadCheckTab();
    });
    if ($("st-tenant-save")) $("st-tenant-save").addEventListener("click", saveTenant);
    if ($("st-site-save")) $("st-site-save").addEventListener("click", saveSite);
    if ($("st-tenant-new")) $("st-tenant-new").addEventListener("click", function () { fillTenantForm(null); });
    if ($("st-site-new")) $("st-site-new").addEventListener("click", function () { fillSiteForm(null); });
  }

  root.Batch2Checks = {
    bind: bind,
    onChecksShow: onChecksShow,
    onSitesShow: onSitesShow,
    onServiceOpen: onServiceOpen
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
