/* Staff Monthly Reports tab. Talks to staff_list_monthly_reports,
   staff_update_monthly_report_notes, staff_release_monthly_report,
   and staff-monthly-report-action. */
(function (root) {
  var h = root.hdBatch2;
  if (!h) return;

  var bound = false;
  var reports = [];
  var selectedId = "";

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
    var sel = $("mr-service");
    var gen = $("mr-gen-service");
    var b = bridge();
    var rows = b && b.services ? b.services() : [];
    [sel, gen].forEach(function (node) {
      if (!node) return;
      var keep = node.value;
      node.textContent = "";
      if (node === sel) {
        var all = el("option", "All services");
        all.value = "";
        node.appendChild(all);
      } else {
        var blank = el("option", "Choose a service");
        blank.value = "";
        node.appendChild(blank);
      }
      (rows || []).forEach(function (row) {
        var opt = el("option", (row.name || "Service") + " (" + (row.code || "") + ")");
        opt.value = row.id;
        node.appendChild(opt);
      });
      if (keep) node.value = keep;
    });
  }

  async function invokeAction(body) {
    var b = bridge();
    if (!b || !b.sb) return { ok: false, message: "Staff session is not ready." };
    var sess = await b.sb().auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) return { ok: false, message: "Sign in again to continue." };
    var res;
    try {
      res = await fetch(h.functionUrl("staff-monthly-report-action"), {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          apikey: h.SB_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body || {})
      });
    } catch (err) {
      return { ok: false, message: "Could not reach the monthly report service." };
    }
    var json = await res.json().catch(function () { return {}; });
    json.httpStatus = res.status;
    if (res.status !== 200) {
      json.ok = false;
      json.message = json.message || json.error || "The monthly report service returned an error.";
    }
    return json;
  }

  var reportFilter = "";

  function paintReportKpis() {
    var host = $("report-kpis");
    if (!host) return;
    host.textContent = "";
    var released = reports.filter(function (row) { return row.clientVisible; }).length;
    var staffOnly = reports.length - released;
    [
      { key: "", label: "All reports", value: reports.length },
      { key: "released", label: "Released reports", value: released },
      { key: "staff", label: "Staff only reports", value: staffOnly }
    ].forEach(function (item) {
      var card = el("button", null, "stat");
      card.type = "button";
      card.setAttribute("aria-pressed", reportFilter === item.key ? "true" : "false");
      card.appendChild(el("b", String(item.value)));
      card.appendChild(el("span", item.label));
      card.addEventListener("click", function () {
        reportFilter = reportFilter === item.key ? "" : item.key;
        paintList();
      });
      host.appendChild(card);
    });
  }

  function paintList() {
    var host = $("mr-list");
    if (!host) return;
    host.textContent = "";
    paintReportKpis();
    var rows = reports.filter(function (row) {
      if (reportFilter === "released") return row.clientVisible;
      if (reportFilter === "staff") return !row.clientVisible;
      return true;
    });
    if (!rows.length) {
      host.appendChild(el("p", "No monthly reports match this filter.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "batch2-card");
      card.setAttribute("data-report-id", row.id);
      card.appendChild(el("b", (row.serviceName || "Service") + " · " + h.formatMonth(row.periodMonth)));
      card.appendChild(el("p", "Generated " + h.formatBrisbane(row.generatedAt), "note"));
      card.appendChild(el("span", row.clientVisible ? "Released to portal" : "Staff only", "badge " + (row.clientVisible ? "b-open" : "b-closed")));
      var open = el("button", selectedId === row.id ? "Selected" : "Preview", "btn sec");
      open.type = "button";
      open.addEventListener("click", function () { selectedId = row.id; paintList(); paintPreview(); });
      card.appendChild(open);
      host.appendChild(card);
    });
  }

  function paintPreview() {
    var box = $("mr-preview");
    if (!box) return;
    box.textContent = "";
    var row = reports.filter(function (item) { return item.id === selectedId; })[0];
    if (!row) {
      box.appendChild(el("p", "Select a report to preview staff notes, download the PDF, or release it.", "note"));
      return;
    }
    box.appendChild(el("h3", (row.serviceName || "Service") + " · " + h.formatMonth(row.periodMonth)));
    var label = el("label", "Staff summary notes");
    label.setAttribute("for", "mr-notes");
    var notes = document.createElement("textarea");
    notes.id = "mr-notes";
    notes.rows = 6;
    notes.maxLength = h.NOTES_MAX;
    notes.value = row.notes || "";
    notes.disabled = !canWrite();
    box.appendChild(label);
    box.appendChild(notes);
    var acts = el("div", null, "acts");
    if (canWrite()) {
      var save = el("button", "Save notes", "btn");
      save.type = "button";
      save.id = "mr-save-notes";
      save.addEventListener("click", saveNotes);
      acts.appendChild(save);
    }
    var download = el("button", "Download PDF", "btn sec");
    download.type = "button";
    download.id = "mr-download";
    download.addEventListener("click", downloadPdf);
    acts.appendChild(download);
    if (canWrite()) {
      var release = el("button", row.clientVisible ? "Hide from portal" : "Release to Portal", "btn sec");
      release.type = "button";
      release.id = "mr-release";
      release.addEventListener("click", toggleRelease);
      acts.appendChild(release);
      var email = el("button", "Email to clients", "btn sec");
      email.type = "button";
      email.id = "mr-email-open";
      email.addEventListener("click", openEmail);
      acts.appendChild(email);
    }
    box.appendChild(acts);
    box.appendChild(el("p", "", "note"));
    box.lastChild.id = "mr-preview-msg";
    box.lastChild.setAttribute("role", "status");
  }

  async function loadReports() {
    var b = bridge();
    var host = $("mr-list");
    if (!b || !host) return;
    fillServices();
    host.textContent = "";
    host.appendChild(el("p", "Loading reports...", "note"));
    var serviceId = $("mr-service") ? $("mr-service").value : "";
    var r = await b.sb().rpc("staff_list_monthly_reports", h.listMonthlyReportsArgs(serviceId || null, 50));
    if (r.error) {
      reports = [];
      host.textContent = "";
      host.appendChild(el("p", h.honestError(r.error, "Could not load monthly reports."), "note"));
      paintPreview();
      return;
    }
    reports = h.monthlyReportList(r.data);
    if (selectedId && !reports.some(function (row) { return row.id === selectedId; })) selectedId = reports[0] ? reports[0].id : "";
    if (!selectedId && reports[0]) selectedId = reports[0].id;
    paintList();
    paintPreview();
  }

  async function generateReport() {
    if (!canWrite()) return;
    var serviceId = $("mr-gen-service") ? $("mr-gen-service").value : "";
    var month = $("mr-gen-month") ? $("mr-gen-month").value : "";
    var body = h.generateReportBody(serviceId, month);
    if (!body.service_id) { setMsg("mr-gen-msg", "Choose a service."); return; }
    if (!body.period_month) { setMsg("mr-gen-msg", "Choose a period month."); return; }
    setMsg("mr-gen-msg", "Generating...");
    var json = await invokeAction(body);
    if (json.ok === false || json.httpStatus !== 200) {
      setMsg("mr-gen-msg", json.message || "Could not generate the report.");
      return;
    }
    setMsg("mr-gen-msg", "Report generated.");
    if (json.report_id || json.id) selectedId = json.report_id || json.id;
    await loadReports();
  }

  async function saveNotes() {
    var b = bridge();
    if (!b || !canWrite() || !selectedId) return;
    var check = h.notesValue($("mr-notes") ? $("mr-notes").value : "");
    if (!check.ok) { setMsg("mr-preview-msg", check.error); return; }
    setMsg("mr-preview-msg", "Saving notes...");
    var r = await b.sb().rpc("staff_update_monthly_report_notes", { p_report_id: selectedId, p_notes: check.notes });
    if (r.error) { setMsg("mr-preview-msg", h.honestError(r.error, "Could not save notes.")); return; }
    await loadReports();
    setMsg("mr-preview-msg", "Notes saved.");
  }

  async function downloadPdf() {
    if (!selectedId) return;
    setMsg("mr-preview-msg", "Preparing download...");
    var json = await invokeAction(h.downloadReportBody(selectedId));
    var url = h.signedUrlFromPayload(json, h.SB_URL);
    if (!url) {
      setMsg("mr-preview-msg", "Could not prepare a signed download from this project.");
      return;
    }
    var a = document.createElement("a");
    a.href = url;
    a.rel = "noopener noreferrer";
    a.target = "_blank";
    a.textContent = "Open PDF";
    var box = $("mr-preview");
    if (box) box.appendChild(a);
    a.click();
    setMsg("mr-preview-msg", "Download ready.");
  }

  async function toggleRelease() {
    var b = bridge();
    var row = reports.filter(function (item) { return item.id === selectedId; })[0];
    if (!b || !canWrite() || !row) return;
    var next = !row.clientVisible;
    setMsg("mr-preview-msg", next ? "Releasing to portal..." : "Hiding from portal...");
    var r = await b.sb().rpc("staff_release_monthly_report", { p_report_id: row.id, p_visible: next });
    if (r.error) { setMsg("mr-preview-msg", h.honestError(r.error, "Could not update portal visibility.")); return; }
    await loadReports();
    setMsg("mr-preview-msg", next ? "Released to the client portal." : "Hidden from the client portal.");
  }

  function openEmail() {
    var modal = $("mr-email");
    if (!modal) return;
    modal.classList.remove("hide");
    setMsg("mr-email-msg", "");
    if ($("mr-email-to")) $("mr-email-to").focus();
  }

  function closeEmail() {
    var modal = $("mr-email");
    if (modal) modal.classList.add("hide");
  }

  async function sendEmail() {
    if (!canWrite() || !selectedId) return;
    var emails = h.parseRecipientEmails($("mr-email-to") ? $("mr-email-to").value : "");
    if (!emails.length) { setMsg("mr-email-msg", "Enter at least one client email address."); return; }
    setMsg("mr-email-msg", "Sending...");
    var json = await invokeAction(h.emailClientsBody(selectedId, emails));
    var status = h.emailClientsStatus(json);
    setMsg("mr-email-msg", status.message);
  }

  function onShow() {
    fillServices();
    if ($("mr-gen-month") && !$("mr-gen-month").value) $("mr-gen-month").value = h.currentPeriodMonth();
    loadReports();
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("mr-service")) $("mr-service").addEventListener("change", loadReports);
    if ($("mr-generate")) $("mr-generate").addEventListener("click", generateReport);
    if ($("mr-email-send")) $("mr-email-send").addEventListener("click", sendEmail);
    if ($("mr-email-close")) $("mr-email-close").addEventListener("click", closeEmail);
  }

  root.Batch2Reports = {
    bind: bind,
    onShow: onShow,
    loadReports: loadReports
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
