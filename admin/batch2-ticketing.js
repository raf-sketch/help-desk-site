/* Staff ticket upgrades: New Ticket, internal notes, priority and SLA,
   merge, and email reply attachments. */
(function (root) {
  var h = root.hdBatch2;
  if (!h) return;

  var bound = false;
  var sites = [];
  var selectedAttachments = [];
  var slaTimer = null;
  var currentTicket = null;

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

  async function loadSites() {
    var b = bridge();
    if (!b) return;
    var r = await b.sb().rpc("staff_list_sites_and_tenants");
    if (!r.error) sites = h.sitesAndTenantsView(r.data).sites;
    else sites = [];
    fillSiteSelect();
  }

  function fillSiteSelect() {
    var sel = $("nt-site");
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var blank = el("option", "Choose a site");
    blank.value = "";
    sel.appendChild(blank);
    sites.forEach(function (row) {
      var opt = el("option", (row.name || "Site") + " (" + (row.code || "") + ")");
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function fillAssignees() {
    var sel = $("nt-assign");
    var b = bridge();
    if (!sel) return;
    var keep = sel.value;
    sel.textContent = "";
    var blank = el("option", "Unassigned");
    blank.value = "";
    sel.appendChild(blank);
    ((b && b.staff && b.staff()) || []).forEach(function (row) {
      if (row.role !== "owner" && row.role !== "agent") return;
      var opt = el("option", row.email || "Staff");
      opt.value = row.id;
      sel.appendChild(opt);
    });
    if (keep) sel.value = keep;
  }

  function openNewTicket() {
    var modal = $("new-ticket");
    if (!modal || !canWrite()) return;
    modal.classList.remove("hide");
    loadSites();
    fillAssignees();
    setMsg("nt-msg", "");
    if ($("nt-subject")) $("nt-subject").focus();
  }

  function closeNewTicket() {
    var modal = $("new-ticket");
    if (modal) modal.classList.add("hide");
  }

  async function saveNewTicket() {
    var b = bridge();
    if (!b || !canWrite()) return;
    var check = h.createTicketArgs({
      siteId: $("nt-site") && $("nt-site").value,
      subject: $("nt-subject") && $("nt-subject").value,
      body: $("nt-body") && $("nt-body").value,
      requesterName: $("nt-name") && $("nt-name").value,
      requesterEmail: $("nt-email") && $("nt-email").value,
      type: $("nt-type") && $("nt-type").value,
      priority: $("nt-priority") && $("nt-priority").value,
      assignedTo: $("nt-assign") && $("nt-assign").value
    });
    if (!check.ok) { setMsg("nt-msg", check.error); return; }
    setMsg("nt-msg", "Creating ticket...");
    var r = await b.sb().rpc("staff_create_ticket", check.args);
    if (r.error) { setMsg("nt-msg", h.honestError(r.error, "Could not create the ticket.")); return; }
    setMsg("nt-msg", "Ticket created.");
    closeNewTicket();
    if (b.reloadTickets) await b.reloadTickets();
  }

  function paintSla(ticket) {
    var box = $("d-sla");
    if (!box) return;
    box.textContent = "";
    var view = h.slaView(ticket, Date.now());
    box.appendChild(el("span", view.badge, "badge " + (view.breached ? "b-down" : "b-open")));
    box.appendChild(el("p", view.first.text, "note"));
    box.appendChild(el("p", view.resolution.text, "note"));
  }

  function startSlaTimer(ticket) {
    stopSlaTimer();
    paintSla(ticket);
    slaTimer = setInterval(function () {
      if (!currentTicket) return;
      paintSla(currentTicket);
    }, 30000);
  }

  function stopSlaTimer() {
    if (slaTimer) clearInterval(slaTimer);
    slaTimer = null;
  }

  async function loadInternalNotes(ticketId) {
    var b = bridge();
    var host = $("d-internal-list");
    if (!b || !host) return;
    host.textContent = "";
    var r = await b.sb().rpc("staff_list_internal_notes", { p_ticket_id: ticketId });
    if (r.error) {
      host.appendChild(el("p", h.rpcMissing(r.error) ? "Internal notes will appear here after the backend is updated." : h.honestError(r.error, "Could not load internal notes."), "note"));
      return;
    }
    var rows = h.asRows(r.data);
    if (!rows.length) {
      host.appendChild(el("p", "No internal notes yet.", "note"));
      return;
    }
    rows.forEach(function (row) {
      var card = el("article", null, "internal-note");
      card.appendChild(el("p", row.body || "", ""));
      card.appendChild(el("p", (row.author_email || "Staff") + " · " + h.formatBrisbane(row.created_at), "note"));
      host.appendChild(card);
    });
  }

  async function addInternalNote() {
    var b = bridge();
    if (!b || !canWrite() || !currentTicket) return;
    var check = h.internalNoteBody($("d-internal-body") && $("d-internal-body").value);
    if (!check.ok) { setMsg("d-internal-msg", check.error); return; }
    setMsg("d-internal-msg", "Saving note...");
    var r = await b.sb().rpc("staff_add_internal_note", { p_ticket_id: currentTicket.id, p_body: check.body });
    if (r.error) { setMsg("d-internal-msg", h.honestError(r.error, "Could not save the internal note.")); return; }
    if ($("d-internal-body")) $("d-internal-body").value = "";
    setMsg("d-internal-msg", "Internal note saved. Clients cannot see this.");
    await loadInternalNotes(currentTicket.id);
  }

  async function savePriority() {
    var b = bridge();
    if (!b || !canWrite() || !currentTicket) return;
    var priority = $("d-priority") ? $("d-priority").value : "";
    if (!h.priorityOk(priority)) { setMsg("d-priority-msg", "Choose a priority."); return; }
    setMsg("d-priority-msg", "Saving priority...");
    var r = await b.sb().rpc("staff_set_ticket_priority", { p_ticket_id: currentTicket.id, p_priority: priority });
    if (r.error) { setMsg("d-priority-msg", h.honestError(r.error, "Could not save priority.")); return; }
    currentTicket.priority = priority;
    setMsg("d-priority-msg", "Priority saved.");
  }

  function fillMergeTargets() {
    var sel = $("d-merge-target");
    var b = bridge();
    if (!sel) return;
    sel.textContent = "";
    var blank = el("option", "Choose a ticket");
    blank.value = "";
    sel.appendChild(blank);
    ((b && b.tickets && b.tickets()) || []).forEach(function (row) {
      if (!currentTicket || row.id === currentTicket.id) return;
      var opt = el("option", (row.number || "Ticket") + (row.subject ? " · " + row.subject : ""));
      opt.value = row.id;
      sel.appendChild(opt);
    });
  }

  async function mergeTicket() {
    var b = bridge();
    if (!b || !canWrite() || !currentTicket) return;
    var targetId = $("d-merge-target") ? $("d-merge-target").value : "";
    var target = ((b.tickets && b.tickets()) || []).filter(function (row) { return row.id === targetId; })[0];
    var check = h.mergeArgs(currentTicket.id, targetId, $("d-merge-reason") && $("d-merge-reason").value);
    if (!check.ok) { setMsg("d-merge-msg", check.error); return; }
    if (!confirm(h.mergeConfirmText(currentTicket.number, target && target.number))) return;
    setMsg("d-merge-msg", "Merging...");
    var r = await b.sb().rpc("staff_merge_tickets", check.args);
    if (r.error) { setMsg("d-merge-msg", h.honestError(r.error, "Could not merge the tickets.")); return; }
    setMsg("d-merge-msg", "Tickets merged.");
    if (b.reloadTickets) await b.reloadTickets();
  }

  async function paintAttachmentChoices(ticketId) {
    var b = bridge();
    var host = $("d-reply-attach");
    selectedAttachments = [];
    if (!host) return;
    host.textContent = "";
    if (!b) return;
    var r = await b.sb().from("ticket_attachments").select("id, ticket_id, original_filename, mime_type, size_bytes, created_at").eq("ticket_id", ticketId).order("created_at", { ascending: true });
    if (r.error) {
      host.appendChild(el("p", "Could not load ticket files for this reply.", "note"));
      return;
    }
    var rows = h.asRows(r.data);
    if (!rows.length) {
      host.appendChild(el("p", "No ticket files to attach.", "note"));
      return;
    }
    host.appendChild(el("p", "Attach ticket files to the email reply", "note"));
    rows.forEach(function (row) {
      var id = "reply-att-" + row.id;
      var wrap = el("label", null, "sw");
      wrap.setAttribute("for", id);
      var input = document.createElement("input");
      input.type = "checkbox";
      input.id = id;
      input.value = row.id;
      input.addEventListener("change", function () {
        selectedAttachments = selectedAttachments.filter(function (item) { return item !== row.id; });
        if (input.checked) selectedAttachments.push(row.id);
      });
      wrap.appendChild(input);
      wrap.appendChild(document.createTextNode(" " + (row.original_filename || "File")));
      host.appendChild(wrap);
    });
  }

  function onTicketOpen(ticket) {
    currentTicket = ticket || null;
    selectedAttachments = [];
    var write = canWrite();
    if ($("d-batch2")) $("d-batch2").classList.toggle("hide", !ticket);
    if ($("d-priority-box")) $("d-priority-box").classList.toggle("hide", !write);
    if ($("d-internal-box")) $("d-internal-box").classList.toggle("hide", !write);
    if ($("d-merge-box")) $("d-merge-box").classList.toggle("hide", !write);
    if ($("d-priority") && ticket) $("d-priority").value = h.priorityOk(ticket.priority) ? ticket.priority : "normal";
    if ($("d-internal-body")) $("d-internal-body").value = "";
    setMsg("d-internal-msg", "");
    setMsg("d-priority-msg", "");
    setMsg("d-merge-msg", "");
    if (!ticket) {
      stopSlaTimer();
      return;
    }
    startSlaTimer(ticket);
    loadInternalNotes(ticket.id);
    fillMergeTargets();
    paintAttachmentChoices(ticket.id);
  }

  function onTicketClose() {
    currentTicket = null;
    selectedAttachments = [];
    stopSlaTimer();
  }

  function emailReplyExtras() {
    return selectedAttachments.length ? { attachment_ids: selectedAttachments.slice() } : {};
  }

  function bind() {
    if (bound) return;
    bound = true;
    if ($("ticket-new")) $("ticket-new").addEventListener("click", openNewTicket);
    if ($("nt-save")) $("nt-save").addEventListener("click", saveNewTicket);
    if ($("nt-close")) $("nt-close").addEventListener("click", closeNewTicket);
    if ($("d-internal-save")) $("d-internal-save").addEventListener("click", addInternalNote);
    if ($("d-priority-save")) $("d-priority-save").addEventListener("click", savePriority);
    if ($("d-merge-save")) $("d-merge-save").addEventListener("click", mergeTicket);
    if ($("dclose")) $("dclose").addEventListener("click", onTicketClose);
  }

  root.Batch2Ticketing = {
    bind: bind,
    onTicketOpen: onTicketOpen,
    onTicketClose: onTicketClose,
    emailReplyExtras: emailReplyExtras,
    openNewTicket: openNewTicket
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
