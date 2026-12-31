/* Owner-only Plans & White-Label tab. Manual plans only. Plans are assigned by invoice. */
(function (root) {
  var h = root.hdBatch3;
  if (!h) return;

  var bound = false;
  var plans = [];
  var tenants = [];
  var editingTenantId = "";

  function $(id) { return document.getElementById(id); }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function bridge() { return root.hdStaffBridge || null; }

  function isOwner() {
    var b = bridge();
    return !!(b && b.isOwner && b.isOwner());
  }

  function setMsg(id, text) {
    var node = $(id);
    if (node) node.textContent = text || "";
  }

  function fillServices() {
    var sel = $("b3-plan-service");
    var b = bridge();
    var rows = b && b.services ? b.services() : [];
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var first = el("option", "Choose a service");
    first.value = "";
    sel.appendChild(first);
    (rows || []).forEach(function (row) {
      var opt = el("option", (row.name || "Service") + " (" + (row.code || "") + ")");
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function paintPlans() {
    var host = $("b3-plan-list");
    if (!host) return;
    host.textContent = "";
    if (!plans.length) {
      host.appendChild(el("p", "No manual plan assignments yet.", "note"));
      return;
    }
    plans.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      var tierLabel = row.unassigned ? "Unassigned" : (row.subscriptionTier || "Unassigned");
      var modeLabel = row.unassigned ? "Unassigned" : (row.billingModeLabel || row.billingMode || "Unassigned");
      card.appendChild(el("b", (row.serviceName || "Service") + " · " + tierLabel));
      card.appendChild(el("p", "Billing mode: " + modeLabel + (row.invoiceReference ? (" · Invoice " + row.invoiceReference) : ""), "note"));
      card.appendChild(el("p", (row.monthlyPriceAud == null ? "No monthly price recorded" : ("A$" + row.monthlyPriceAud + " a month")) + (row.renewalDate ? (" · Renews " + row.renewalDate) : ""), "note"));
      var edit = el("button", "Edit plan", "btn sec");
      edit.type = "button";
      edit.addEventListener("click", function () { fillPlanForm(row); });
      card.appendChild(edit);
      host.appendChild(card);
    });
  }

  function paintTenants() {
    var host = $("b3-brand-list");
    if (!host) return;
    host.textContent = "";
    if (!tenants.length) {
      host.appendChild(el("p", "No tenant branding rows yet.", "note"));
      return;
    }
    tenants.forEach(function (row) {
      var card = el("article", null, "batch3-card");
      card.appendChild(el("b", row.brandName || row.tenantName || "Tenant"));
      card.appendChild(el("p", (row.isReseller ? "Reseller tenant" : "Standard tenant") + (row.supportDomain ? (" · " + row.supportDomain) : ""), "note"));
      card.appendChild(el("p", row.primaryColor ? ("Primary colour " + row.primaryColor) : "No primary colour set.", "note"));
      card.appendChild(el("p", row.showPoweredByArke ? "Shows Powered by Arke." : "Powered by Arke is hidden.", "note"));
      var edit = el("button", "Edit branding", "btn sec");
      edit.type = "button";
      edit.addEventListener("click", function () { fillBrandForm(row); });
      card.appendChild(edit);
      host.appendChild(card);
    });
  }

  function fillPlanForm(row) {
    if ($("b3-plan-service")) $("b3-plan-service").value = row ? row.serviceId : "";
    if ($("b3-plan-tier")) $("b3-plan-tier").value = row && row.subscriptionTier ? row.subscriptionTier : "essential";
    if ($("b3-plan-mode")) $("b3-plan-mode").value = row && !row.unassigned && row.billingMode ? row.billingMode : "manual_invoice";
    if ($("b3-plan-invoice")) $("b3-plan-invoice").value = row ? row.invoiceReference : "";
    if ($("b3-plan-price")) $("b3-plan-price").value = row && row.monthlyPriceAud != null ? String(row.monthlyPriceAud) : "";
    if ($("b3-plan-renewal")) $("b3-plan-renewal").value = row && row.renewalDate ? String(row.renewalDate).slice(0, 10) : "";
    if ($("b3-plan-entitlements")) $("b3-plan-entitlements").value = row ? JSON.stringify(row.entitlements || {}, null, 2) : "{}";
  }

  function fillBrandForm(row) {
    editingTenantId = row && row.tenantId ? row.tenantId : "";
    if ($("b3-brand-tenant")) $("b3-brand-tenant").value = editingTenantId;
    if ($("b3-brand-reseller")) $("b3-brand-reseller").checked = row ? row.isReseller : false;
    if ($("b3-brand-name")) $("b3-brand-name").value = row ? row.brandName : "";
    if ($("b3-brand-logo")) $("b3-brand-logo").value = row ? row.logoUrl : "";
    if ($("b3-brand-domain")) $("b3-brand-domain").value = row ? row.supportDomain : "";
    if ($("b3-brand-color")) $("b3-brand-color").value = row ? row.primaryColor : "";
    if ($("b3-brand-powered")) $("b3-brand-powered").checked = row ? row.showPoweredByArke : true;
    setMsg("b3-brand-msg", editingTenantId ? "Editing tenant branding." : "");
  }

  async function loadPlans() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_plan_assignments");
    var assigned = await b.sb().from("service_plan_assignments").select("service_id");
    if (r.error) {
      plans = [];
      paintPlans();
      setMsg("b3-plan-list-msg", h.honestError(r.error, "Could not load plan assignments."));
      return;
    }
    plans = h.planAssignmentList(r.data, assigned.error ? null : (assigned.data || []));
    paintPlans();
    setMsg("b3-plan-list-msg", "");
  }

  async function loadTenants() {
    var b = bridge();
    if (!b || !b.sb) return;
    var r = await b.sb().rpc("staff_list_tenant_branding");
    if (r.error) {
      tenants = [];
      paintTenants();
      setMsg("b3-brand-list-msg", h.honestError(r.error, "Could not load tenant branding."));
      return;
    }
    tenants = h.tenantBrandingList(r.data);
    var sel = $("b3-brand-tenant");
    if (sel) {
      var keep = sel.value;
      sel.textContent = "";
      var first = el("option", "Choose a tenant");
      first.value = "";
      sel.appendChild(first);
      tenants.forEach(function (row) {
        var opt = el("option", row.tenantName || row.brandName || row.tenantId);
        opt.value = row.tenantId;
        sel.appendChild(opt);
      });
      if (keep) sel.value = keep;
    }
    paintTenants();
    setMsg("b3-brand-list-msg", "");
  }

  async function savePlan() {
    if (!isOwner()) { setMsg("b3-plan-msg", "Only owners can assign manual plans."); return; }
    var b = bridge();
    var check = h.assignManualPlanArgs({
      serviceId: $("b3-plan-service") && $("b3-plan-service").value,
      subscriptionTier: $("b3-plan-tier") && $("b3-plan-tier").value,
      billingMode: $("b3-plan-mode") && $("b3-plan-mode").value,
      invoiceReference: $("b3-plan-invoice") && $("b3-plan-invoice").value,
      monthlyPriceAud: $("b3-plan-price") && $("b3-plan-price").value,
      renewalDate: $("b3-plan-renewal") && $("b3-plan-renewal").value,
      entitlements: $("b3-plan-entitlements") && $("b3-plan-entitlements").value
    });
    if (!check.ok) { setMsg("b3-plan-msg", check.error); return; }
    var r = await b.sb().rpc("staff_assign_manual_plan", check.args);
    if (r.error) { setMsg("b3-plan-msg", h.honestError(r.error, "Could not assign the manual plan.")); return; }
    await loadPlans();
    setMsg("b3-plan-msg", "Manual plan saved. Plans are assigned by invoice.");
  }

  async function saveBrand() {
    if (!isOwner()) { setMsg("b3-brand-msg", "Only owners can edit white-label branding."); return; }
    var b = bridge();
    var check = h.upsertTenantBrandingArgs({
      tenantId: ($("b3-brand-tenant") && $("b3-brand-tenant").value) || editingTenantId,
      isReseller: $("b3-brand-reseller") && $("b3-brand-reseller").checked,
      brandName: $("b3-brand-name") && $("b3-brand-name").value,
      logoUrl: $("b3-brand-logo") && $("b3-brand-logo").value,
      supportDomain: $("b3-brand-domain") && $("b3-brand-domain").value,
      primaryColor: $("b3-brand-color") && $("b3-brand-color").value,
      showPoweredByArke: $("b3-brand-powered") && $("b3-brand-powered").checked
    });
    if (!check.ok) { setMsg("b3-brand-msg", check.error); return; }
    var r = await b.sb().rpc("staff_upsert_tenant_branding", check.args);
    if (r.error) { setMsg("b3-brand-msg", h.honestError(r.error, "Could not save tenant branding.")); return; }
    await loadTenants();
    setMsg("b3-brand-msg", "Tenant branding saved.");
  }

  function onShow() {
    if (!isOwner()) return;
    fillServices();
    loadPlans();
    loadTenants();
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("b3-plan-save")) $("b3-plan-save").addEventListener("click", savePlan);
    if ($("b3-brand-save")) $("b3-brand-save").addEventListener("click", saveBrand);
    if ($("b3-brand-tenant")) $("b3-brand-tenant").addEventListener("change", function () {
      var id = $("b3-brand-tenant").value;
      var row = tenants.filter(function (item) { return item.tenantId === id; })[0];
      fillBrandForm(row || { tenantId: id });
    });
  }

  root.Batch3Plans = { bind: bind, onShow: onShow };
})(typeof globalThis !== "undefined" ? globalThis : this);
