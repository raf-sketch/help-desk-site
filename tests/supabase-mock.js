/* Browser stand-in for @supabase/supabase-js. Reads window.__hdMock. Never calls the network. */
(function () {
  function result(data, error) {
    return { data: data == null ? null : data, error: error || null };
  }

  function run(state) {
    var m = window.__hdMock || {};
    var rows = [];
    if (state.table === "staff_users") rows = (m.staff || []).slice();
    else if (state.table === "staff_tickets_v") rows = visibleTickets(m);
    else if (state.table === "sites") rows = (m.sites || []).slice();
    else if (state.table === "ticket_handoffs") rows = (m.handoffs || []).slice();
    else if (state.table === "ticket_assignments") rows = (m.assignments || []).slice();
    else if (state.table === "reply_drafts") rows = (m.drafts || []).slice();
    else if (state.table === "client_users") {
      if (!m.portalReady) return result(null, { message: "Could not find the table public.client_users", code: "42P01" });
      rows = (m.clientUsers || []).slice();
    }
    else if (state.table === "client_service_access") {
      if (!m.portalReady) return result(null, { message: "Could not find the table public.client_service_access", code: "42P01" });
      if (m.failClientAccess) return result(null, { message: "client_service_access unavailable", code: "57014" });
      rows = (m.clientAccess || []).slice();
    }
    else if (state.table === "ticket_attachments") {
      m.calls = m.calls || [];
      m.calls.push({ table: state.table, op: state.op, filters: state.filters.slice(), order: state.order });
      if (m.failTicketAttachments) return result(null, { message: "ticket_attachments unavailable", code: "42P01" });
      rows = (m.ticketAttachments || []).slice();
      if (!isOwner(m)) {
        rows = rows.filter(function (row) { return ticketVisible(m, row.ticket_id); });
      }
    }
    else if (state.table === "backup_restore_drills") {
      m.calls = m.calls || [];
      m.calls.push({ table: state.table, op: state.op, select: state.select, filters: state.filters.slice(), order: state.order, limit: state.limit });
      if (m.backupRestoreDrillsMissing) return result(null, { message: "Could not find the table public.backup_restore_drills", code: "42P01" });
      if (m.failBackupRestoreDrills) return result(null, { message: "backup_restore_drills unavailable", code: "57014" });
      rows = (m.backupRestoreDrills || []).slice();
    }
    else if (state.table === "messages") {
      m.calls = m.calls || [];
      m.calls.push({ table: state.table, op: state.op, select: state.select, filters: state.filters.slice(), order: state.order, limit: state.limit });
      if (currentRole(m) === "viewer") return result([]);
      rows = (m.messages || []).slice();
      if (!isOwner(m)) {
        rows = rows.filter(function (row) { return ticketVisible(m, row.ticket_id); });
      }
    }
    else if (state.table === "service_plan_assignments") {
      m.calls = m.calls || [];
      m.calls.push({ table: state.table, op: state.op, select: state.select, filters: state.filters.slice(), order: state.order, limit: state.limit });
      if (!isOwner(m)) return forbidden();
      rows = (m.planAssignments || []).filter(function (row) {
        var mode;
        if (!row || row.assigned === false || row.has_assignment === false) return false;
        if (Object.prototype.hasOwnProperty.call(row, "plan_code") && !String(row.plan_code || "").trim()) return false;
        mode = String(row.billing_mode || "").trim().toLowerCase();
        if (!mode || mode === "unassigned") return false;
        return true;
      }).map(function (row) {
        return { service_id: row.service_id };
      });
    }
    if (state.op !== "select") {
      m.calls = m.calls || [];
      m.calls.push({ table: state.table, op: state.op, payload: state.payload, filters: state.filters });
      return result(null);
    }
    state.filters.forEach(function (pair) {
      rows = rows.filter(function (row) { return row[pair[0]] === pair[1]; });
    });
    if (state.order) {
      var key = state.order.key;
      var dir = state.order.asc ? 1 : -1;
      rows.sort(function (a, b) {
        var x = a[key];
        var y = b[key];
        if (x == null) x = "";
        if (y == null) y = "";
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
    }
    if (state.limit != null) rows = rows.slice(0, state.limit);
    if (state.single) return result(rows[0] || null);
    return result(rows);
  }

  function builder(table) {
    var state = { table: table, filters: [], op: "select", select: null, order: null, limit: null, single: false, payload: null };
    var api = {
      select: function (cols) { state.op = "select"; state.select = cols == null ? "*" : cols; return api; },
      insert: function (row) { state.op = "insert"; state.payload = row; return api; },
      update: function (row) { state.op = "update"; state.payload = row; return api; },
      delete: function () { state.op = "delete"; return api; },
      eq: function (key, value) { state.filters.push([key, value]); return api; },
      order: function (key, opts) { state.order = { key: key, asc: !!(opts && opts.ascending) }; return api; },
      limit: function (n) { state.limit = n; return api; },
      maybeSingle: function () { state.single = true; return api; },
      then: function (resolve, reject) { return Promise.resolve(run(state)).then(resolve, reject); }
    };
    return api;
  }

  function ticketNumber(mock, ticketId) {
    var found = (mock.tickets || []).filter(function (row) { return row.id === ticketId; })[0];
    return found ? found.number : "";
  }

  function currentRole(mock) {
    var person = currentStaff(mock);
    return person ? person.role : "";
  }

  function currentStaff(mock) {
    return (mock.staff || []).filter(function (row) { return row.email === mock.email; })[0] || null;
  }

  function currentStaffId(mock) {
    var person = currentStaff(mock);
    return person ? person.id : null;
  }

  function isOwner(mock) {
    return currentRole(mock) === "owner";
  }

  function forbidden() {
    return result(null, { message: "forbidden", code: "42501" });
  }

  function visibleTickets(mock) {
    var rows = mock.tickets || [];
    if (isOwner(mock)) return rows.slice();
    var id = currentStaffId(mock);
    return rows.filter(function (row) { return row.assigned_to === id; });
  }

  function visibleWorkItems(mock) {
    var rows = mock.workItems || [];
    if (isOwner(mock)) return rows.slice();
    var id = currentStaffId(mock);
    return rows.filter(function (row) { return row.assigned_to === id; });
  }

  function visibleProjects(mock) {
    var rows = mock.projects || [];
    if (isOwner(mock)) return rows.slice();
    var id = currentStaffId(mock);
    var related = {};
    visibleWorkItems(mock).forEach(function (row) {
      if (row.project_id) related[row.project_id] = true;
    });
    return rows.filter(function (row) { return row.owner_id === id || related[row.id]; });
  }

  function visibleServiceIds(mock) {
    var ids = {};
    if (isOwner(mock)) {
      (mock.services || []).forEach(function (row) { if (row && row.id) ids[row.id] = true; });
      return ids;
    }
    visibleWorkItems(mock).forEach(function (row) { if (row.service_id) ids[row.service_id] = true; });
    visibleProjects(mock).forEach(function (row) { if (row.service_id) ids[row.service_id] = true; });
    var tickets = visibleTickets(mock);
    (mock.services || []).forEach(function (service) {
      tickets.forEach(function (ticket) {
        if (ticket.site_tag && ticket.site_tag === service.code) ids[service.id] = true;
        if (ticket.site_code && ticket.site_code === service.code) ids[service.id] = true;
        if (ticket.site_id && (ticket.site_id === service.site_id || ticket.site_id === service.id)) ids[service.id] = true;
      });
    });
    return ids;
  }

  function visibleServices(mock) {
    var ids = visibleServiceIds(mock);
    return (mock.services || []).filter(function (row) { return ids[row.id]; });
  }

  function ticketVisible(mock, ticketId) {
    return visibleTickets(mock).some(function (row) { return row.id === ticketId; });
  }

  function workVisible(mock, workItemId) {
    return visibleWorkItems(mock).some(function (row) { return row.id === workItemId; });
  }

  function serviceVisible(mock, serviceId) {
    return !!visibleServiceIds(mock)[serviceId];
  }

  function visibleHandoffs(mock) {
    var rows = mock.handoffs || [];
    if (isOwner(mock)) return rows.slice();
    return rows.filter(function (row) {
      if (row.ticket_id) return ticketVisible(mock, row.ticket_id);
      if (row.work_item_id) return workVisible(mock, row.work_item_id);
      return false;
    });
  }

  function scopedCounts(mock) {
    var tickets = visibleTickets(mock);
    var handoffs = visibleHandoffs(mock);
    var now = Date.now();
    return {
      new: tickets.filter(function (row) { return row.status === "new"; }).length,
      assigned: tickets.filter(function (row) {
        return row.assigned_to && (row.status === "new" || row.status === "open" || row.status === "waiting");
      }).length,
      with_bot: handoffs.filter(function (row) {
        return row.status === "queued" || row.status === "sent" || row.status === "in_progress";
      }).length,
      awaiting_approval: handoffs.filter(function (row) { return row.status === "proposed"; }).length,
      overdue: tickets.filter(function (row) {
        if (row.is_overdue === true) return true;
        if (row.status !== "open" && row.status !== "new") return false;
        var created = new Date(row.created_at).getTime();
        return !isNaN(created) && now - created >= 24 * 60 * 60 * 1000 && row.status === "open";
      }).length,
      stale_handoffs: handoffs.filter(function (row) { return row.is_stale === true; }).length
    };
  }

  function scopedOverview(mock) {
    var tickets = visibleTickets(mock);
    var bySite = {};
    tickets.forEach(function (ticket) {
      var code = ticket.site_tag || ticket.site_code || ticket.site_name || "unknown";
      if (!bySite[code]) {
        bySite[code] = {
          site_code: code,
          site_name: ticket.site_name || code,
          total: 0,
          new_count: 0,
          open_count: 0,
          waiting_count: 0,
          resolved_count: 0,
          closed_count: 0,
          health_flagged: 0
        };
      }
      var row = bySite[code];
      row.total += 1;
      if (ticket.status === "new") row.new_count += 1;
      if (ticket.status === "open") row.open_count += 1;
      if (ticket.status === "waiting") row.waiting_count += 1;
      if (ticket.status === "resolved") row.resolved_count += 1;
      if (ticket.status === "closed") row.closed_count += 1;
      if (ticket.health_flag) row.health_flagged += 1;
    });
    return Object.keys(bySite).map(function (key) { return bySite[key]; });
  }

  function includesQuery(parts, query) {
    if (!query) return true;
    var q = String(query).toLowerCase();
    return parts.join(" ").toLowerCase().indexOf(q) >= 0;
  }

  function pageOf(rows, limit, offset) {
    var lim = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    var off = Math.max(0, parseInt(offset, 10) || 0);
    return rows.slice(off, off + lim).map(function (row) {
      var copy = Object.assign({}, row);
      copy.total_count = rows.length;
      return copy;
    });
  }

  function handleRpc(name, args) {
    var m = window.__hdMock;
    m.calls = m.calls || [];
    m.calls.push({ name: name, args: args });
    if (m.failRpc && m.failRpc[name]) return result(null, { message: m.failRpc[name], code: m.failRpc[name] });
    if (m.rpcError && m.rpcError[name]) return result(null, { message: m.rpcError[name], code: "22023" });
    if (name === "staff_overview") return result(isOwner(m) ? (m.overview || []) : scopedOverview(m));
    if (name === "staff_dashboard_counts") return result(isOwner(m) ? (m.counts || {}) : scopedCounts(m));
    if (name === "staff_assign_ticket") {
      if (!isOwner(m)) return forbidden();
      var ticket = (m.tickets || []).filter(function (row) { return row.id === args.p_ticket_id; })[0];
      var person = (m.staff || []).filter(function (row) { return row.id === args.p_staff_id; })[0];
      var staffId = person ? person.id : null;
      if (ticket) {
        ticket.assigned_to = staffId;
        ticket.assigned_to_email = person ? person.email : null;
      }
      m.assignments = m.assignments || [];
      m.assignments.unshift({
        id: "a-new-" + String(m.assignments.length + 1),
        ticket_id: args.p_ticket_id,
        assigned_to: staffId,
        assigned_by: "staff-owner",
        created_at: "2026-12-16T03:00:00.000Z"
      });
      return result(null);
    }
    if (name === "staff_create_handoff") {
      if (currentRole(m) === "viewer") return forbidden();
      if (!isOwner(m) && !ticketVisible(m, args.p_ticket_id)) return forbidden();
      m.handoffs = m.handoffs || [];
      var created = {
        id: "h-new-" + String(m.handoffs.length + 1),
        ticket_id: args.p_ticket_id,
        bot: args.p_bot,
        status: "queued",
        bot_note: null,
        destructive: args.p_destructive === true,
        priority: args.p_priority === true,
        ask: args.p_ask,
        created_at: "2026-12-16T02:10:00.000Z",
        ticket_number: ticketNumber(m, args.p_ticket_id),
        is_stale: false,
        age_minutes: 1
      };
      m.handoffs.unshift(created);
      return result(created.id);
    }
    if (name === "staff_decide_handoff") {
      if (!isOwner(m)) return forbidden();
      var handoff = (m.handoffs || []).filter(function (row) { return row.id === args.p_handoff_id; })[0];
      if (handoff && (args.p_decision === "approved" || args.p_decision === "rejected")) {
        handoff.status = args.p_decision;
        handoff.decision_note = args.p_note;
        handoff.decided_by_email = m.email;
        handoff.decided_at = "2026-12-16T02:20:00.000Z";
      }
      return result(null);
    }
    if (name === "staff_list_assignees") {
      if (currentRole(m) === "viewer") return forbidden();
      var assignees = (m.staff || []).filter(function (row) {
        return row.active !== false && (row.role === "owner" || row.role === "agent");
      });
      if (!isOwner(m)) {
        assignees = assignees.filter(function (row) { return row.id === currentStaffId(m); });
      }
      return result(assignees.map(function (row) { return { id: row.id, email: row.email }; }));
    }
    if (name === "staff_list_handoffs") {
      var listed = visibleHandoffs(m);
      if (args.p_status && args.p_status.length) {
        listed = listed.filter(function (row) { return args.p_status.indexOf(row.status) >= 0; });
      }
      return result(listed);
    }
    if (name === "staff_cancel_handoff") {
      if (currentRole(m) === "viewer") return forbidden();
      var cancelling = visibleHandoffs(m).filter(function (row) { return row.id === args.p_handoff_id; })[0];
      if (!cancelling) return forbidden();
      if (cancelling) {
        cancelling.status = "cancelled";
        cancelling.decision_note = args.p_reason;
        cancelling.decided_by_email = m.email;
        cancelling.decided_at = "2026-12-16T02:30:00.000Z";
        cancelling.is_stale = false;
      }
      return result(null);
    }
    if (name === "staff_requeue_handoff") {
      if (currentRole(m) === "viewer") return forbidden();
      var source = visibleHandoffs(m).filter(function (row) { return row.id === args.p_handoff_id; })[0];
      if (!source) return forbidden();
      m.handoffs = m.handoffs || [];
      var again = {
        id: "h-re-" + String(m.handoffs.length + 1),
        ticket_id: source ? source.ticket_id : null,
        ticket_number: source ? source.ticket_number : "",
        bot: source ? source.bot : "",
        status: "queued",
        ask: args.p_ask,
        priority: source ? source.priority === true : false,
        destructive: source ? source.destructive === true : false,
        parent_handoff_id: args.p_handoff_id,
        bot_note: null,
        is_stale: false,
        age_minutes: 0,
        created_at: "2026-12-16T02:40:00.000Z"
      };
      m.handoffs.unshift(again);
      return result(again.id);
    }
    if (name === "staff_send_chat_reply") {
      if (currentRole(m) === "viewer" || (!isOwner(m) && !ticketVisible(m, args.p_ticket_id))) return forbidden();
      return result("msg-1");
    }
    if (name === "staff_ticket_timeline") {
      if (!ticketVisible(m, args.p_ticket_id)) return result([]);
      return result((m.timeline || []).filter(function (row) { return row.ticket_id === args.p_ticket_id; }));
    }
    if (name === "staff_set_ticket_status") {
      if (currentRole(m) === "viewer") return forbidden();
      if (!isOwner(m) && !ticketVisible(m, args.p_ticket_id)) return forbidden();
      var statusTicket = (m.tickets || []).filter(function (row) { return row.id === args.p_ticket_id; })[0];
      if (statusTicket && args.p_status) statusTicket.status = args.p_status;
      return result({ number: statusTicket ? statusTicket.number : "HD", status: args.p_status, changed: true });
    }
    if (name === "staff_mark_replied") {
      if (currentRole(m) === "viewer") return forbidden();
      return result({ status: "waiting" });
    }
    if (name === "staff_save_reply_draft") {
      if (currentRole(m) === "viewer") return forbidden();
      return result({ id: "draft-1", channel: args.p_channel, body: args.p_body, updated_at: "2026-12-16T02:00:00.000Z" });
    }
    if (name === "staff_list_services") {
      var services = visibleServices(m);
      if (args.p_service_type) services = services.filter(function (row) { return row.service_type === args.p_service_type; });
      if (args.p_needs_attention === true) services = services.filter(function (row) { return row.needs_attention === true; });
      return result(services);
    }
    if (name === "staff_record_service_health") {
      if (currentRole(m) === "viewer") return forbidden();
      if (!serviceVisible(m, args.p_service_id)) return forbidden();
      var checked = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0];
      if (checked) {
        checked.health_status = args.p_health_status;
        checked.last_health_check_at = "2026-12-17T03:00:00.000Z";
        if (args.p_ssl_expires_at) checked.ssl_expires_at = args.p_ssl_expires_at;
        if (args.p_domain_expires_at) checked.domain_expires_at = args.p_domain_expires_at;
      }
      return result("health-1");
    }
    if (name === "staff_list_work_items") {
      var items = visibleWorkItems(m);
      if (args.p_service_id) items = items.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_status) items = items.filter(function (row) { return row.status === args.p_status; });
      if (args.p_kind) items = items.filter(function (row) { return row.kind === args.p_kind; });
      if (args.p_assigned_to) items = items.filter(function (row) { return row.assigned_to === args.p_assigned_to; });
      return result(items);
    }
    if (name === "staff_create_work_item") {
      if (!isOwner(m)) return forbidden();
      m.workItems = m.workItems || [];
      var service = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      var assignee = (m.staff || []).filter(function (row) { return row.id === args.p_assigned_to; })[0];
      var createdItem = {
        id: "w-new-" + String(m.workItems.length + 1),
        service_id: args.p_service_id,
        ticket_id: args.p_ticket_id || null,
        kind: args.p_kind,
        title: args.p_title,
        description: args.p_description || null,
        status: "backlog",
        priority: args.p_priority || "normal",
        assigned_to: args.p_assigned_to || null,
        assigned_to_email: assignee ? assignee.email : null,
        due_at: args.p_due_at || null,
        checklist: args.p_checklist || [],
        created_by: "staff-owner",
        created_by_email: m.email,
        created_at: "2026-12-17T01:00:00.000Z",
        updated_at: "2026-12-17T01:00:00.000Z",
        service_code: service.code || "",
        service_name: service.name || "",
        project_id: args.p_project_id || null,
        project_name: ((m.projects || []).filter(function (row) { return row.id === args.p_project_id; })[0] || {}).name || null,
        comment_count: 0,
        attachment_count: 0,
        handoff_count: 0
      };
      m.workItems.unshift(createdItem);
      return result(createdItem.id);
    }
    if (name === "staff_update_work_item") {
      if (currentRole(m) === "viewer") return forbidden();
      var editing = (m.workItems || []).filter(function (row) { return row.id === args.p_id; })[0];
      if (!isOwner(m)) {
        if (!editing || editing.assigned_to !== currentStaffId(m)) return forbidden();
        if (args.p_assigned_to || args.p_clear_assignee) return forbidden();
      }
      if (editing) {
        if (args.p_status) editing.status = args.p_status;
        if (args.p_priority) editing.priority = args.p_priority;
        if (args.p_title) editing.title = args.p_title;
        if (args.p_description != null) editing.description = args.p_description;
        if (args.p_checklist) editing.checklist = args.p_checklist;
        if (args.p_clear_assignee) { editing.assigned_to = null; editing.assigned_to_email = null; }
        else if (args.p_assigned_to) {
          editing.assigned_to = args.p_assigned_to;
          var nextPerson = (m.staff || []).filter(function (row) { return row.id === args.p_assigned_to; })[0];
          editing.assigned_to_email = nextPerson ? nextPerson.email : null;
        }
        if (args.p_clear_due_at) editing.due_at = null;
        else if (args.p_due_at) editing.due_at = args.p_due_at;
        if (args.p_clear_project) { editing.project_id = null; editing.project_name = null; }
        else if (args.p_project_id) {
          editing.project_id = args.p_project_id;
          editing.project_name = ((m.projects || []).filter(function (row) { return row.id === args.p_project_id; })[0] || {}).name || null;
        }
        editing.updated_at = "2026-12-17T02:00:00.000Z";
      }
      return result(null);
    }
    if (name === "staff_add_work_item_comment") {
      if (currentRole(m) === "viewer" || (!isOwner(m) && !workVisible(m, args.p_work_item_id))) return forbidden();
      m.comments = m.comments || [];
      var comment = {
        id: "c-new-" + String(m.comments.length + 1),
        work_item_id: args.p_work_item_id,
        author_id: "staff-owner",
        author_email: m.email,
        body: args.p_body,
        created_at: "2026-12-17T02:10:00.000Z"
      };
      m.comments.push(comment);
      return result(comment.id);
    }
    if (name === "staff_list_work_item_comments") {
      if (!workVisible(m, args.p_work_item_id)) return result([]);
      return result((m.comments || []).filter(function (row) { return row.work_item_id === args.p_work_item_id; }));
    }
    if (name === "staff_workload_summary") {
      if (!isOwner(m)) return forbidden();
      return result(m.workload || []);
    }
    if (name === "staff_register_attachment") {
      if (currentRole(m) === "viewer") return forbidden();
      if (args.p_ticket_id && !ticketVisible(m, args.p_ticket_id)) return forbidden();
      if (args.p_work_item_id && !workVisible(m, args.p_work_item_id)) return forbidden();
      m.attachments = m.attachments || [];
      var attachment = {
        id: "file-" + String(m.attachments.length + 1),
        ticket_id: args.p_ticket_id || null,
        work_item_id: args.p_work_item_id || null,
        storage_path: args.p_storage_path,
        file_name: args.p_file_name,
        mime_type: args.p_mime_type,
        size_bytes: args.p_size_bytes,
        uploaded_by: "staff-owner",
        created_at: "2026-12-17T02:20:00.000Z"
      };
      m.attachments.push(attachment);
      return result(attachment.id);
    }
    if (name === "staff_list_attachments") {
      if (args.p_ticket_id && !ticketVisible(m, args.p_ticket_id)) return result([]);
      if (args.p_work_item_id && !workVisible(m, args.p_work_item_id)) return result([]);
      return result((m.attachments || []).filter(function (row) {
        if (args.p_ticket_id) return row.ticket_id === args.p_ticket_id;
        if (args.p_work_item_id) return row.work_item_id === args.p_work_item_id;
        return false;
      }));
    }
    if (name === "staff_list_releases") {
      var releases = (m.releases || []).filter(function (row) { return serviceVisible(m, row.service_id); });
      if (args.p_service_id) releases = releases.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_environment) releases = releases.filter(function (row) { return row.environment === args.p_environment; });
      return result(releases);
    }
    if (name === "staff_create_release") {
      if (!isOwner(m)) return forbidden();
      m.releases = m.releases || [];
      var releaseService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      var release = {
        id: "rel-" + String(m.releases.length + 1),
        service_id: args.p_service_id,
        service_code: releaseService.code || "",
        service_name: releaseService.name || "",
        work_item_id: args.p_work_item_id || null,
        environment: args.p_environment,
        pr_url: args.p_pr_url || null,
        commit_sha: args.p_commit_sha || null,
        deploy_url: args.p_deploy_url || null,
        status: args.p_status || "planned",
        release_notes: args.p_release_notes || null,
        verification_checklist: args.p_verification_checklist || [],
        rollback_note: args.p_rollback_note || null,
        deployed_at: args.p_deployed_at || null,
        created_at: "2026-12-17T02:30:00.000Z"
      };
      m.releases.unshift(release);
      return result(release.id);
    }
    if (name === "staff_update_release") {
      if (!isOwner(m)) return forbidden();
      var existingRelease = (m.releases || []).filter(function (row) { return row.id === args.p_id; })[0];
      if (existingRelease) {
        ["status", "pr_url", "commit_sha", "deploy_url", "release_notes", "verification_checklist", "rollback_note", "deployed_at"].forEach(function (key) {
          var param = "p_" + key;
          if (args[param] != null) existingRelease[key] = args[param];
        });
      }
      return result(null);
    }
    if (name === "staff_list_maintenance_templates") {
      var templates = (m.templates || []).filter(function (row) { return !row.service_id || serviceVisible(m, row.service_id); });
      if (args.p_service_id) templates = templates.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(templates);
    }
    if (name === "staff_upsert_maintenance_template") {
      if (!isOwner(m)) return forbidden();
      m.templates = m.templates || [];
      var templateService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      var template = (m.templates || []).filter(function (row) { return row.id === args.p_id; })[0];
      if (!template) {
        template = { id: "mt-" + String(m.templates.length + 1), created_at: "2026-12-17T02:40:00.000Z" };
        m.templates.unshift(template);
      }
      template.service_id = args.p_service_id;
      template.service_name = templateService.name || "";
      template.title = args.p_title;
      template.cadence = args.p_cadence;
      template.checklist = args.p_checklist || [];
      template.default_assignee = args.p_default_assignee || null;
      template.owner_bot = args.p_owner_bot;
      template.next_due_at = args.p_next_due_at;
      template.enabled = args.p_enabled !== false;
      return result(template.id);
    }
    if (name === "staff_generate_due_maintenance") {
      if (!isOwner(m)) return forbidden();
      return result(m.generateCount == null ? 1 : m.generateCount);
    }
    if (name === "staff_create_work_item_handoff") {
      if (currentRole(m) === "viewer" || (!isOwner(m) && !workVisible(m, args.p_work_item_id))) return forbidden();
      m.handoffs = m.handoffs || [];
      var work = (m.workItems || []).filter(function (row) { return row.id === args.p_work_item_id; })[0] || {};
      var linked = (m.services || []).filter(function (row) { return row.id === work.service_id; })[0] || {};
      var handoff = {
        id: "h-work-" + String(m.handoffs.length + 1),
        ticket_id: null,
        work_item_id: args.p_work_item_id,
        work_item_title: work.title || "",
        service_id: work.service_id || null,
        service_name: linked.name || work.service_name || "",
        bot: args.p_bot,
        status: "queued",
        ask: args.p_ask,
        priority: args.p_priority === true,
        destructive: args.p_destructive === true,
        parent_handoff_id: args.p_parent_handoff_id || null,
        step_order: args.p_step_order || 1,
        progress_note: null,
        result_links: {},
        bot_note: null,
        is_stale: false,
        age_minutes: 1,
        created_at: "2026-12-17T03:10:00.000Z"
      };
      m.handoffs.unshift(handoff);
      return result(handoff.id);
    }
    if (name === "staff_search_tickets") {
      var foundTickets = visibleTickets(m).filter(function (row) {
        if (args.p_status && row.status !== args.p_status) return false;
        if (args.p_site_id && row.site_id !== args.p_site_id && row.site_tag !== args.p_site_id) return false;
        if (args.p_assigned_to && row.assigned_to !== args.p_assigned_to) return false;
        if (args.p_overdue_only === true) {
          var old = row.is_overdue === true;
          if (!old && (row.status === "new" || row.status === "open")) {
            var created = new Date(row.created_at).getTime();
            old = !isNaN(created) && Date.now() - created >= 24 * 60 * 60 * 1000;
          }
          if (!old) return false;
        }
        return includesQuery([row.number, row.id, row.subject, row.site_name, row.site_code, row.site_tag, row.customer_email, row.requester_email], args.p_query);
      });
      foundTickets.sort(function (a, b) {
        var x = a.updated_at || "";
        var y = b.updated_at || "";
        return x < y ? 1 : x > y ? -1 : 0;
      });
      return result(pageOf(foundTickets, args.p_limit, args.p_offset));
    }
    if (name === "staff_search_work_items") {
      var foundWork = visibleWorkItems(m).filter(function (row) {
        if (args.p_service_id && row.service_id !== args.p_service_id) return false;
        if (args.p_project_id && row.project_id !== args.p_project_id) return false;
        if (args.p_status && row.status !== args.p_status) return false;
        if (args.p_assigned_to && row.assigned_to !== args.p_assigned_to) return false;
        if (args.p_kind && row.kind !== args.p_kind) return false;
        return includesQuery([row.title, row.description, row.service_name, row.project_name], args.p_query);
      });
      return result(pageOf(foundWork, args.p_limit, args.p_offset));
    }
    if (name === "staff_list_projects") {
      var projects = visibleProjects(m).filter(function (row) {
        if (args.p_service_id && row.service_id !== args.p_service_id) return false;
        if (args.p_status && row.status !== args.p_status) return false;
        return true;
      });
      return result(projects);
    }
    if (name === "staff_create_project") {
      if (!isOwner(m)) return forbidden();
      m.projects = m.projects || [];
      var projectService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      var projectOwner = (m.staff || []).filter(function (row) { return row.id === args.p_owner_id; })[0];
      var project = {
        id: "prj-" + String(m.projects.length + 1),
        service_id: args.p_service_id || null,
        service_code: projectService.code || null,
        service_name: projectService.name || null,
        name: args.p_name,
        summary: args.p_summary || null,
        status: args.p_status || "planned",
        owner_id: args.p_owner_id || null,
        owner_name: projectOwner ? projectOwner.email : null,
        target_date: args.p_target_date || null,
        total_items: 0,
        done_items: 0,
        open_items: 0,
        blocked_items: 0,
        overdue_items: 0,
        percent_complete: 0,
        created_at: "2026-12-18T01:00:00.000Z",
        updated_at: "2026-12-18T01:00:00.000Z"
      };
      m.projects.unshift(project);
      return result(project.id);
    }
    if (name === "staff_update_project") {
      if (!isOwner(m)) return forbidden();
      var projectRow = (m.projects || []).filter(function (row) { return row.id === args.p_id; })[0];
      if (projectRow) {
        if (args.p_name) projectRow.name = args.p_name;
        if (args.p_clear_service) { projectRow.service_id = null; projectRow.service_name = null; }
        else if (args.p_service_id) projectRow.service_id = args.p_service_id;
        if (args.p_summary != null) projectRow.summary = args.p_summary;
        if (args.p_status) projectRow.status = args.p_status;
        if (args.p_clear_owner) { projectRow.owner_id = null; projectRow.owner_name = null; }
        else if (args.p_owner_id) {
          projectRow.owner_id = args.p_owner_id;
          var ownerPerson = (m.staff || []).filter(function (row) { return row.id === args.p_owner_id; })[0];
          if (ownerPerson) projectRow.owner_name = ownerPerson.email;
        }
        if (args.p_clear_target_date) projectRow.target_date = null;
        else if (args.p_target_date) projectRow.target_date = args.p_target_date;
      }
      return result(null);
    }
    if (name === "staff_list_service_health_checks") {
      if (!serviceVisible(m, args.p_service_id)) return result([]);
      var checks = (m.healthChecks || []).filter(function (row) { return row.service_id === args.p_service_id; });
      checks.sort(function (a, b) { return String(a.checked_at) < String(b.checked_at) ? 1 : -1; });
      var checkLimit = Math.min(100, Math.max(1, parseInt(args.p_limit, 10) || 20));
      return result(checks.slice(0, checkLimit));
    }
    if (name === "staff_list_handoff_events") {
      var events = (m.handoffEvents || []).filter(function (row) {
        if (!isOwner(m)) {
          if (row.ticket_id && !ticketVisible(m, row.ticket_id)) return false;
          if (row.work_item_id && !workVisible(m, row.work_item_id)) return false;
        }
        if (args.p_ticket_id) return row.ticket_id === args.p_ticket_id;
        if (args.p_work_item_id) return row.work_item_id === args.p_work_item_id;
        if (args.p_handoff_id) return row.handoff_id === args.p_handoff_id;
        return false;
      }).map(function (row) {
        var copy = Object.assign({}, row);
        if (currentRole(m) === "viewer") copy.note = null;
        return copy;
      });
      return result(events);
    }
    if (name === "staff_list_staff") {
      if (!isOwner(m)) return forbidden();
      return result((m.staff || []).map(function (row) {
        return {
          id: row.id,
          email: row.email,
          display_name: row.display_name || row.email,
          role: row.role,
          active: row.active !== false,
          deleted_at: row.deleted_at || null,
          notify_on_new_ticket: row.notify_on_new_ticket === true,
          notify_on_assignment: row.notify_on_assignment !== false,
          created_at: row.created_at || "2026-12-01T00:00:00.000Z"
        };
      }));
    }
    if (name === "staff_update_staff_member") {
      if (currentRole(m) !== "owner") return result(null, { message: "forbidden", code: "42501" });
      var member = (m.staff || []).filter(function (row) { return row.id === args.p_staff_id; })[0];
      if (!member) return result(null, { message: "invalid_assignee", code: "22023" });
      if (args.p_active === false && member.email === m.email) return result(null, { message: "cannot_deactivate_self", code: "22023" });
      if (args.p_role) member.role = args.p_role;
      if (args.p_active != null) member.active = args.p_active === true;
      if (args.p_notify_on_new_ticket != null) member.notify_on_new_ticket = args.p_notify_on_new_ticket === true;
      if (args.p_notify_on_assignment != null) member.notify_on_assignment = args.p_notify_on_assignment === true;
      return result(null);
    }
    if (name === "staff_service_detail") {
      if (!serviceVisible(m, args.p_service_id)) return result(null, { message: "not_found", code: "P0002" });
      var detail = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0];
      if (!detail) return result(null, { message: "not_found", code: "P0002" });
      return result(Object.assign({}, detail));
    }
    if (name === "staff_update_service_maintenance") {
      var packages = ["full_monitoring", "uptime_only", "paused", "client_managed"];
      if (currentRole(m) === "viewer") return forbidden();
      if (!serviceVisible(m, args.p_service_id)) return forbidden();
      if (packages.indexOf(args.p_maintenance_package) < 0) return result(null, { message: "invalid_package", code: "22023" });
      if (args.p_maintenance_notes != null && String(args.p_maintenance_notes).length > 4000) return result(null, { message: "invalid_notes", code: "22023" });
      var maintained = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0];
      if (!maintained) return result(null, { message: "not_found", code: "P0002" });
      maintained.maintenance_package = args.p_maintenance_package;
      maintained.maintenance_notes = args.p_maintenance_notes == null || String(args.p_maintenance_notes).trim() === "" ? null : String(args.p_maintenance_notes);
      maintained.updated_at = "2026-12-22T08:00:00.000Z";
      return result({
        id: maintained.id,
        maintenance_package: maintained.maintenance_package,
        maintenance_notes: maintained.maintenance_notes,
        updated_at: maintained.updated_at
      });
    }
    if (name === "staff_upsert_service") {
      if (!isOwner(m)) return forbidden();
      var slug = args.p_sentry_project_slug == null ? "" : String(args.p_sentry_project_slug).trim();
      if (slug && !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return result(null, { message: "invalid_slug", code: "22023" });
      if (slug) {
        var clash = (m.services || []).some(function (row) { return row.sentry_project_slug === slug && row.id !== args.p_id; });
        if (clash) return result(null, { message: "duplicate_slug", code: "23505" });
      }
      var target = args.p_id ? (m.services || []).filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (args.p_id && !target) return result(null, { message: "not_found", code: "P0002" });
      if (!target) {
        if (!args.p_code || !args.p_name || !args.p_service_type || !args.p_owner_bot) return result(null, { message: "invalid_service", code: "22023" });
        var code = String(args.p_code).toUpperCase();
        if ((m.services || []).some(function (row) { return row.code === code; })) return result(null, { message: "duplicate_code", code: "23505" });
        target = {
          id: "svc-new-" + String((m.services || []).length + 1),
          code: code,
          name: args.p_name,
          service_type: args.p_service_type,
          owner_bot: args.p_owner_bot,
          health_status: "unknown",
          active: args.p_active !== false,
          needs_attention: false,
          open_tickets: 0,
          open_work_items: 0,
          active_handoffs: 0,
          pending_approvals: 0,
          overdue_maintenance: 0
        };
        m.services = m.services || [];
        m.services.push(target);
      } else {
        if (args.p_code) target.code = String(args.p_code).toUpperCase();
        if (args.p_name) target.name = args.p_name;
        if (args.p_service_type) target.service_type = args.p_service_type;
        if (args.p_owner_bot) target.owner_bot = args.p_owner_bot;
        if (args.p_active != null) target.active = args.p_active === true;
      }
      if (args.p_monitoring_paused != null) target.monitoring_paused = args.p_monitoring_paused === true;
      if (args.p_clear_sentry_project_slug === true) target.sentry_project_slug = null;
      else if (slug) target.sentry_project_slug = slug;
      if (args.p_live_url !== undefined) target.live_url = args.p_live_url;
      if (args.p_staging_url !== undefined) target.staging_url = args.p_staging_url;
      if (args.p_repo_url !== undefined) target.repo_url = args.p_repo_url;
      if (args.p_dns_host !== undefined) target.dns_host = args.p_dns_host;
      if (args.p_supabase_project_ref !== undefined) target.supabase_project_ref = args.p_supabase_project_ref;
      if (args.p_notes !== undefined) target.notes = args.p_notes;
      if (args.p_subscription_tier) target.subscription_tier = args.p_subscription_tier;
      if (args.p_uptime_interval_seconds != null) target.uptime_interval_seconds = args.p_uptime_interval_seconds;
      if (args.p_is_healthcare != null) target.is_healthcare = args.p_is_healthcare === true;
      if (args.p_attachments_enabled != null) target.attachments_enabled = args.p_attachments_enabled === true;
      if (args.p_degraded_ms_threshold != null) target.degraded_ms_threshold = args.p_degraded_ms_threshold;
      if (args.p_down_ms_threshold != null) target.down_ms_threshold = args.p_down_ms_threshold;
      return result(target.id);
    }
    if (name === "staff_get_mission_control") {
      if (!isOwner(m)) return forbidden();
      if (m.mission) return result(m.mission);
      var missionServices = (m.services || []).map(function (row) {
        return {
          id: row.id,
          code: row.code,
          name: row.name,
          health_status: row.health_status || "unknown",
          last_http_status: row.last_http_status == null ? null : row.last_http_status,
          last_latency_ms: row.last_latency_ms == null ? null : row.last_latency_ms,
          last_checked_at: row.last_health_check_at || null,
          monitoring_paused: row.monitoring_paused === true,
          sentry_project_slug: row.sentry_project_slug || null,
          owner_bot: row.owner_bot || null,
          domain_expiry_date: row.domain_expires_at || null,
          ssl_expiry_date: row.ssl_expires_at || null,
          open_tickets: row.open_tickets || 0,
          open_work_items: row.open_work_items || 0
        };
      });
      return result({
        services: missionServices,
        movements: [],
        summary: {
          healthy: 0,
          degraded: 0,
          down: 0,
          paused: 0,
          no_url: 0,
          active_bots_24h: 0,
          movements_24h: 0,
          open_tickets: 0,
          open_work_items: 0,
          overdue_work_items: 0,
          generated_at: "2026-12-18T01:00:00.000Z"
        }
      });
    }
    if (name === "staff_list_customer_journeys") {
      if (!m.journeysReady) return result(null, { message: "Could not find the function public.staff_list_customer_journeys", code: "PGRST202" });
      var journeys = (m.journeys || []).slice();
      if (args.p_service_id) journeys = journeys.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(journeys);
    }
    if (name === "staff_upsert_customer_journey") {
      if (!isOwner(m)) return forbidden();
      if (!m.journeysReady) return result(null, { message: "Could not find the function public.staff_upsert_customer_journey", code: "PGRST202" });
      m.journeys = m.journeys || [];
      var journey = args.p_id ? (m.journeys || []).filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (!journey) {
        journey = {
          id: "j-new-" + String(m.journeys.length + 1),
          service_id: args.p_service_id,
          journey_key: args.p_journey_key,
          name: args.p_name,
          template: args.p_template,
          target_url: args.p_target_url,
          interval_minutes: args.p_interval_minutes || 360,
          enabled: args.p_enabled === true,
          last_status: null
        };
        m.journeys.push(journey);
      } else {
        if (args.p_enabled != null) journey.enabled = args.p_enabled === true;
        if (args.p_name) journey.name = args.p_name;
        if (args.p_journey_key) journey.journey_key = args.p_journey_key;
        if (args.p_template) journey.template = args.p_template;
        if (args.p_target_url) journey.target_url = args.p_target_url;
        if (args.p_interval_minutes != null) journey.interval_minutes = args.p_interval_minutes;
      }
      return result({ id: journey.id, enabled: journey.enabled === true });
    }
    if (name === "staff_delete_customer_journey") {
      if (!isOwner(m)) return forbidden();
      if (!m.journeysReady) return result(null, { message: "Could not find the function public.staff_delete_customer_journey", code: "PGRST202" });
      m.journeys = (m.journeys || []).filter(function (row) { return row.id !== args.p_journey_id; });
      return result({ id: args.p_journey_id, deleted: true });
    }
    if (name === "staff_list_journey_runs") {
      if (!m.journeysReady) return result(null, { message: "Could not find the function public.staff_list_journey_runs", code: "PGRST202" });
      var runs = (m.journeyRuns || []).filter(function (row) { return row.journey_id === args.p_journey_id; });
      var runLimit = Math.min(100, Math.max(1, parseInt(args.p_limit, 10) || 20));
      return result(runs.slice(0, runLimit));
    }
    if (name === "staff_list_alerts") {
      if (!m.alertsReady) return result(null, { message: "Could not find the function public.staff_list_alerts", code: "PGRST202" });
      var alerts = (m.alerts || []).slice();
      if (args.p_status) alerts = alerts.filter(function (row) { return row.status === args.p_status; });
      if (args.p_unacknowledged_only) alerts = alerts.filter(function (row) { return !row.acknowledged_at; });
      var alertLimit = Math.min(200, Math.max(1, parseInt(args.p_limit, 10) || 50));
      return result(alerts.slice(0, alertLimit));
    }
    if (name === "staff_acknowledge_alert") {
      if (currentRole(m) !== "owner" && currentRole(m) !== "agent") return forbidden();
      var alertRow = (m.alerts || []).filter(function (row) { return row.id === args.p_alert_id; })[0];
      if (alertRow) alertRow.acknowledged_at = alertRow.acknowledged_at || "2026-12-23T08:00:00.000Z";
      return result({ id: args.p_alert_id, acknowledged: true });
    }
    if (name === "staff_bulk_acknowledge_alerts") {
      if (currentRole(m) !== "owner" && currentRole(m) !== "agent") return forbidden();
      (m.alerts || []).forEach(function (row) {
        if ((args.p_alert_ids || []).indexOf(row.id) >= 0) {
          row.acknowledged_at = row.acknowledged_at || "2026-12-23T08:00:00.000Z";
          if (args.p_dismiss === true) row.dismissed = true;
        }
      });
      if (args.p_dismiss === true) m.alerts = (m.alerts || []).filter(function (row) { return row.dismissed !== true; });
      return result({ updated: (args.p_alert_ids || []).length, dismissed: args.p_dismiss === true });
    }
    if (name === "staff_list_client_users") {
      if (!isOwner(m)) return forbidden();
      if (!m.portalReady) return result(null, { message: "Could not find the function public.staff_list_client_users", code: "PGRST202" });
      return result((m.clientUsers || []).map(function (client) {
        var access = (m.clientAccess || []).filter(function (row) { return row.client_user_id === client.id && !row.revoked_at; });
        var services = Array.isArray(client.services) ? client.services : access.map(function (row) {
          var svc = (m.services || []).filter(function (item) { return item.id === row.service_id; })[0] || {};
          return { service_id: row.service_id, code: svc.code || "", name: svc.name || "" };
        });
        return Object.assign({}, client, { services: services });
      }));
    }
    if (name === "staff_set_client_status") {
      if (!isOwner(m)) return forbidden();
      if (!m.portalReady) return result(null, { message: "Could not find the function public.staff_set_client_status", code: "PGRST202" });
      if (["invited", "active", "suspended"].indexOf(args.p_status) < 0) {
        return result(null, { message: "invalid_status", code: "22023" });
      }
      (m.clientUsers || []).forEach(function (row) {
        if (row.id === args.p_client_user_id) row.status = args.p_status;
      });
      return result({ id: args.p_client_user_id, status: args.p_status });
    }
    if (name === "staff_invite_client_user") {
      if (!isOwner(m)) return forbidden();
      if (!m.portalReady) return result(null, { message: "Could not find the function public.staff_invite_client_user", code: "PGRST202" });
      m.clientUsers = m.clientUsers || [];
      m.clientAccess = m.clientAccess || [];
      var invited = {
        id: "cli-" + String(m.clientUsers.length + 1),
        email: args.p_email,
        display_name: args.p_display_name,
        status: "invited"
      };
      m.clientUsers.push(invited);
      (args.p_service_ids || []).forEach(function (serviceId) {
        m.clientAccess.push({ client_user_id: invited.id, service_id: serviceId, revoked_at: null });
      });
      return result({ id: invited.id, email: invited.email, status: "invited" });
    }
    if (name === "staff_set_client_access") {
      if (!isOwner(m)) return forbidden();
      if (!m.portalReady) return result(null, { message: "Could not find the function public.staff_set_client_access", code: "PGRST202" });
      (m.clientAccess || []).forEach(function (row) {
        if (row.client_user_id === args.p_client_user_id && row.service_id === args.p_service_id) {
          row.revoked_at = args.p_revoke ? "2026-12-22T08:00:00.000Z" : null;
        }
      });
      return result({ ok: true });
    }
    if (name === "staff_ops_status") {
      if (currentRole(m) !== "owner") return result(null, { message: "forbidden", code: "42501" });
      return result(m.opsStatus || {
        alerts_timer_enabled: false,
        health_check_timer_enabled: false,
        handoff_webhook_enabled: false,
        due_maintenance_count: 2,
        open_handoffs_count: 1,
        pending_approvals_count: 1,
        last_checked_at: "2026-12-18T01:00:00.000Z"
      });
    }
    if (name === "client_portal_session") {
      if (m.portalSession) return result(m.portalSession);
      return result({ client: false });
    }
    if (name === "client_list_services") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      return result(m.clientServices || []);
    }
    if (name === "client_service_overview" || name === "client_list_incidents" || name === "client_list_journeys" || name === "client_uptime_series" || name === "client_list_monthly_reports" || name === "client_list_tickets") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      var allowed = (m.clientServices || []).some(function (row) { return row.service_id === args.p_service_id; });
      if (!allowed) return result(null, { message: "not_found", code: "P0002" });
      if (name === "client_service_overview") {
        var overview = (m.clientOverviews || {})[args.p_service_id];
        if (!overview) return result(null, { message: "not_found", code: "P0002" });
        return result(overview);
      }
      if (name === "client_list_incidents") return result(((m.clientIncidents || {})[args.p_service_id] || []).slice(0, Math.min(100, args.p_limit || 20)));
      if (name === "client_list_journeys") return result((m.clientJourneys || {})[args.p_service_id] || []);
      if (name === "client_uptime_series") return result((m.clientUptime || {})[args.p_service_id] || []);
      if (name === "client_list_tickets") return result(((m.clientTickets || {})[args.p_service_id] || []).slice(0, Math.min(100, args.p_limit || 50)));
      return result((m.clientReports || {})[args.p_service_id] || []);
    }
    if (name === "staff_list_incidents") {
      var incidents = (m.incidents || []).slice();
      if (args.p_service_id) incidents = incidents.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_status) incidents = incidents.filter(function (row) { return row.status === args.p_status; });
      if (args.p_limit) incidents = incidents.slice(0, args.p_limit);
      return result(incidents);
    }
    if (name === "staff_upsert_incident") {
      if (currentRole(m) === "viewer") return forbidden();
      m.incidents = m.incidents || [];
      var incident = args.p_id ? m.incidents.filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (!incident) {
        incident = { id: args.p_id || ("inc-" + String(m.incidents.length + 1)), created_by_email: m.email, started_at: "2026-12-23T01:00:00.000Z" };
        m.incidents.unshift(incident);
      }
      incident.service_id = args.p_service_id;
      incident.title = args.p_title;
      incident.summary = args.p_summary;
      incident.severity = args.p_severity;
      incident.status = args.p_status;
      incident.is_public = args.p_is_public === true;
      incident.updated_at = "2026-12-23T02:00:00.000Z";
      incident.resolved_at = args.p_status === "resolved" ? "2026-12-23T02:00:00.000Z" : null;
      var incidentService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      incident.service_code = incidentService.code || "";
      incident.service_name = incidentService.name || "";
      return result(incident);
    }
    if (name === "staff_list_maintenance_windows") {
      var windows = (m.maintenanceWindows || []).slice();
      if (args.p_service_id) windows = windows.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(windows);
    }
    if (name === "staff_upsert_maintenance_window") {
      if (currentRole(m) === "viewer") return forbidden();
      if (!(Date.parse(args.p_ends_at) > Date.parse(args.p_starts_at))) return result(null, { message: "ends_at must be after starts_at", code: "22023" });
      m.maintenanceWindows = m.maintenanceWindows || [];
      var windowRow = args.p_id ? m.maintenanceWindows.filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (!windowRow) {
        windowRow = { id: args.p_id || ("win-" + String(m.maintenanceWindows.length + 1)) };
        m.maintenanceWindows.unshift(windowRow);
      }
      windowRow.service_id = args.p_service_id;
      windowRow.title = args.p_title;
      windowRow.starts_at = args.p_starts_at;
      windowRow.ends_at = args.p_ends_at;
      windowRow.suppress_alerts = args.p_suppress_alerts === true;
      windowRow.notes = args.p_notes || "";
      var windowService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      windowRow.service_code = windowService.code || "";
      windowRow.service_name = windowService.name || "";
      return result(windowRow);
    }
    if (name === "staff_delete_maintenance_window") {
      if (currentRole(m) === "viewer") return forbidden();
      m.maintenanceWindows = (m.maintenanceWindows || []).filter(function (row) { return row.id !== args.p_id; });
      return result({ ok: true });
    }
    if (name === "staff_list_visual_diff_pages") {
      var pages = (m.visualPages || []).slice();
      if (args.p_service_id) pages = pages.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(pages);
    }
    if (name === "staff_upsert_visual_diff_page") {
      if (currentRole(m) === "viewer") return forbidden();
      m.visualPages = m.visualPages || [];
      var page = args.p_id ? m.visualPages.filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (!page) {
        page = { id: args.p_id || ("page-" + String(m.visualPages.length + 1)) };
        m.visualPages.unshift(page);
      }
      page.service_id = args.p_service_id;
      page.name = args.p_name;
      page.url = args.p_url;
      page.viewport_width = args.p_viewport_width;
      page.viewport_height = args.p_viewport_height;
      page.diff_threshold_pct = args.p_diff_threshold_pct;
      page.active = args.p_active !== false;
      var pageService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      page.service_code = pageService.code || "";
      page.service_name = pageService.name || "";
      return result(page);
    }
    if (name === "staff_delete_visual_diff_page") {
      if (currentRole(m) === "viewer") return forbidden();
      m.visualPages = (m.visualPages || []).filter(function (row) { return row.id !== args.p_id; });
      return result({ ok: true });
    }
    if (name === "staff_list_visual_diff_runs") {
      var runs = (m.visualRuns || []).slice();
      if (args.p_page_id) runs = runs.filter(function (row) { return row.page_id === args.p_page_id; });
      if (args.p_limit) runs = runs.slice(0, args.p_limit);
      return result(runs);
    }
    if (name === "staff_approve_visual_baseline") {
      if (currentRole(m) === "viewer") return forbidden();
      return result({ ok: true, run_id: args.p_run_id });
    }
    if (name === "staff_list_backup_targets") {
      var targets = (m.backupTargets || []).slice();
      if (args.p_service_id) targets = targets.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(targets);
    }
    if (name === "staff_upsert_backup_target") {
      if (!isOwner(m)) return forbidden();
      m.backupTargets = m.backupTargets || [];
      var target = args.p_id ? m.backupTargets.filter(function (row) { return row.id === args.p_id; })[0] : null;
      if (!target) {
        target = { id: args.p_id || ("bak-" + String(m.backupTargets.length + 1)), s3_configured: false };
        m.backupTargets.unshift(target);
      }
      target.service_id = args.p_service_id;
      target.target_type = args.p_target_type;
      target.schedule_label = args.p_schedule_label;
      target.retention_days = args.p_retention_days;
      target.storage_region = args.p_storage_region;
      target.enabled = args.p_enabled !== false;
      var targetService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      target.service_code = targetService.code || "";
      target.service_name = targetService.name || "";
      return result(target);
    }
    if (name === "staff_list_backup_runs") {
      var backupRuns = (m.backupRuns || []).slice();
      if (args.p_target_id) backupRuns = backupRuns.filter(function (row) { return row.target_id === args.p_target_id; });
      if (args.p_service_id) backupRuns = backupRuns.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_limit) backupRuns = backupRuns.slice(0, args.p_limit);
      return result(backupRuns);
    }
    if (name === "staff_log_backup_drill") {
      if (currentRole(m) === "viewer") return forbidden();
      m.backupDrills = m.backupDrills || [];
      m.backupDrills.unshift({ id: "drill-" + String(m.backupDrills.length + 1), target_id: args.p_target_id, status: args.p_status, notes: args.p_notes, size_bytes: args.p_size_bytes });
      return result({ ok: true });
    }
    if (name === "staff_list_restore_requests") {
      var staffRequests = (m.restoreRequests || []).slice();
      if (args.p_status) staffRequests = staffRequests.filter(function (row) { return row.status === args.p_status; });
      if (args.p_limit) staffRequests = staffRequests.slice(0, args.p_limit);
      return result(staffRequests);
    }
    if (name === "staff_update_restore_request") {
      if (currentRole(m) === "viewer") return forbidden();
      var restore = (m.restoreRequests || []).filter(function (row) { return row.id === args.p_id; })[0];
      if (restore) {
        restore.status = args.p_status;
        restore.staff_notes = args.p_staff_notes;
      }
      return result(restore || { ok: true });
    }
    if (name === "staff_list_plan_assignments") {
      if (!isOwner(m)) return forbidden();
      var assignmentRows = m.planAssignments || [];
      var assignmentByService = {};
      assignmentRows.forEach(function (row) {
        if (row && row.service_id) assignmentByService[row.service_id] = row;
      });
      if (!(m.services || []).length) return result(assignmentRows.slice());
      return result((m.services || []).map(function (svc) {
        var plan = assignmentByService[svc.id];
        var assigned = plan && plan.assigned !== false && plan.has_assignment !== false;
        var mode = plan ? String(plan.billing_mode || "").trim().toLowerCase() : "";
        if (plan && Object.prototype.hasOwnProperty.call(plan, "plan_code") && !String(plan.plan_code || "").trim()) assigned = false;
        if (assigned && (!mode || mode === "unassigned")) assigned = false;
        if (assigned) {
          return Object.assign({
            service_id: svc.id,
            service_code: svc.code || "",
            service_name: svc.name || ""
          }, plan);
        }
        return {
          service_id: svc.id,
          service_code: svc.code || "",
          service_name: svc.name || "",
          subscription_tier: svc.subscription_tier || (plan && plan.subscription_tier) || "",
          billing_mode: "manual_invoice",
          invoice_reference: null,
          monthly_price_aud: null,
          renewal_date: null,
          entitlements_json: {},
          plan_code: null,
          assigned: false
        };
      }));
    }
    if (name === "staff_assign_manual_plan") {
      if (!isOwner(m)) return forbidden();
      m.planAssignments = m.planAssignments || [];
      var plan = m.planAssignments.filter(function (row) { return row.service_id === args.p_service_id; })[0];
      if (!plan) {
        plan = { service_id: args.p_service_id };
        m.planAssignments.unshift(plan);
      }
      plan.subscription_tier = args.p_subscription_tier;
      plan.billing_mode = args.p_billing_mode;
      plan.invoice_reference = args.p_invoice_reference;
      plan.monthly_price_aud = args.p_monthly_price_aud;
      plan.renewal_date = args.p_renewal_date;
      plan.entitlements_json = args.p_entitlements || {};
      var planService = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0] || {};
      plan.service_code = planService.code || "";
      plan.service_name = planService.name || "";
      return result(plan);
    }
    if (name === "staff_list_tenant_branding") {
      if (!isOwner(m)) return forbidden();
      return result(m.tenantBranding || []);
    }
    if (name === "staff_upsert_tenant_branding") {
      if (!isOwner(m)) return forbidden();
      m.tenantBranding = m.tenantBranding || [];
      var branding = m.tenantBranding.filter(function (row) { return (row.tenant_id || row.id) === args.p_tenant_id; })[0];
      if (!branding) {
        branding = { tenant_id: args.p_tenant_id };
        m.tenantBranding.unshift(branding);
      }
      branding.is_reseller = args.p_is_reseller === true;
      branding.brand_name = args.p_brand_name;
      branding.logo_url = args.p_logo_url;
      branding.support_domain = args.p_support_domain;
      branding.primary_color = args.p_primary_color;
      branding.show_powered_by_arke = args.p_show_powered_by_arke === true;
      return result(branding);
    }
    if (name === "client_get_portal_branding") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      return result(m.portalBranding || { brand_name: "", logo_url: "", support_domain: "", primary_color: "", show_powered_by_arke: false });
    }
    if (name === "client_list_restore_requests") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      var clientRequests = (m.clientRestoreRequests || []).slice();
      if (args.p_service_id) clientRequests = clientRequests.filter(function (row) { return !row.service_id || row.service_id === args.p_service_id; });
      if (args.p_limit) clientRequests = clientRequests.slice(0, args.p_limit);
      return result(clientRequests);
    }
    if (name === "client_submit_restore_request") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      m.clientRestoreRequests = m.clientRestoreRequests || [];
      var createdRequest = {
        id: "creq-" + String(m.clientRestoreRequests.length + 1),
        service_id: args.p_service_id,
        target_type: args.p_target_type,
        point_in_time_label: args.p_point_in_time_label,
        reason: args.p_reason,
        status: "pending"
      };
      m.clientRestoreRequests.unshift(createdRequest);
      return result(createdRequest);
    }
    if (name === "client_ticket_detail") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      var detail = (m.clientTicketDetails || {})[args.p_ticket_id];
      if (!detail) return result(null, { message: "not_found", code: "P0002" });
      return result(detail);
    }
    if (name === "client_reply_ticket") {
      if (!m.portalSession || m.portalSession.client !== true) return result(null, { message: "forbidden", code: "42501" });
      var thread = (m.clientTicketDetails || {})[args.p_ticket_id];
      if (!thread) return result(null, { message: "not_found", code: "P0002" });
      thread.messages = thread.messages || [];
      thread.messages.push({
        id: "msg-client-" + String(thread.messages.length + 1),
        body: args.p_body,
        direction: "inbound",
        author_name: "Pilot Client",
        created_at: "2026-12-23T04:00:00.000Z"
      });
      return result({ ok: true });
    }
    if (name === "staff_list_monthly_reports") {
      var reports = (m.monthlyReports || []).slice();
      if (args.p_service_id) reports = reports.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(reports.slice(0, args.p_limit || 50));
    }
    if (name === "staff_update_monthly_report_notes") {
      if (currentRole(m) === "viewer") return forbidden();
      (m.monthlyReports || []).forEach(function (row) {
        if (row.id === args.p_report_id) row.staff_summary_notes = args.p_notes;
      });
      return result({ ok: true });
    }
    if (name === "staff_release_monthly_report") {
      if (!isOwner(m)) return forbidden();
      (m.monthlyReports || []).forEach(function (row) {
        if (row.id === args.p_report_id) row.client_visible = args.p_visible === true;
      });
      return result({ id: args.p_report_id, client_visible: args.p_visible === true });
    }
    if (name === "staff_list_domain_checks") {
      var checks = (m.domainChecks || []).slice();
      if (args.p_service_id) checks = checks.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(checks.slice(0, args.p_limit || 50));
    }
    if (name === "staff_list_broken_link_runs") {
      var links = (m.brokenLinkRuns || []).slice();
      if (args.p_service_id) links = links.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(links.slice(0, args.p_limit || 20));
    }
    if (name === "staff_list_performance_runs") {
      var perf = (m.performanceRuns || []).slice();
      if (args.p_service_id) perf = perf.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(perf.slice(0, args.p_limit || 20));
    }
    if (name === "staff_list_sites_and_tenants") {
      return result(m.sitesAndTenants || { tenants: m.tenants || [], sites: m.siteRows || [] });
    }
    if (name === "staff_upsert_tenant") {
      if (currentRole(m) === "viewer") return forbidden();
      m.sitesAndTenants = m.sitesAndTenants || { tenants: [], sites: [] };
      m.sitesAndTenants.tenants = m.sitesAndTenants.tenants || [];
      var tenantId = args.p_id || ("tenant-" + String(m.sitesAndTenants.tenants.length + 1));
      var foundTenant = false;
      m.sitesAndTenants.tenants.forEach(function (row) {
        if (row.id === tenantId) {
          row.name = args.p_name;
          row.slug = args.p_slug;
          row.status = args.p_status;
          foundTenant = true;
        }
      });
      if (!foundTenant) m.sitesAndTenants.tenants.push({ id: tenantId, name: args.p_name, slug: args.p_slug, status: args.p_status });
      return result({ id: tenantId });
    }
    if (name === "staff_upsert_site") {
      if (currentRole(m) === "viewer") return forbidden();
      m.sitesAndTenants = m.sitesAndTenants || { tenants: [], sites: [] };
      m.sitesAndTenants.sites = m.sitesAndTenants.sites || [];
      var siteId = args.p_id || ("site-" + String(m.sitesAndTenants.sites.length + 1));
      var foundSite = false;
      m.sitesAndTenants.sites.forEach(function (row) {
        if (row.id === siteId) {
          row.tenant_id = args.p_tenant_id;
          row.code = args.p_code;
          row.name = args.p_name;
          row.owner_bot = args.p_owner_bot;
          row.aliases = args.p_aliases;
          row.notify_emails = args.p_notify_emails;
          row.is_healthcare = args.p_is_healthcare;
          row.attachments_enabled = args.p_attachments_enabled;
          row.matchable = args.p_matchable;
          foundSite = true;
        }
      });
      if (!foundSite) {
        m.sitesAndTenants.sites.push({
          id: siteId,
          tenant_id: args.p_tenant_id,
          code: args.p_code,
          name: args.p_name,
          owner_bot: args.p_owner_bot,
          aliases: args.p_aliases,
          notify_emails: args.p_notify_emails,
          is_healthcare: args.p_is_healthcare,
          attachments_enabled: args.p_attachments_enabled,
          matchable: args.p_matchable
        });
      }
      return result({ id: siteId });
    }
    if (name === "staff_create_ticket") {
      if (currentRole(m) === "viewer") return forbidden();
      m.tickets = m.tickets || [];
      var createdTicket = {
        id: "t-new-" + String(m.tickets.length + 1),
        number: "HD-NEW-001",
        site_id: args.p_site_id,
        site_name: "Aliquot",
        site_tag: "ALIQUOT",
        type: args.p_type,
        status: "new",
        subject: args.p_subject,
        body: args.p_body,
        requester_name: args.p_requester_name,
        requester_email: args.p_requester_email,
        priority: args.p_priority,
        assigned_to: args.p_assigned_to,
        created_at: "2026-12-23T04:10:00.000Z",
        updated_at: "2026-12-23T04:10:00.000Z",
        health_flag: false,
        redaction_flags: []
      };
      m.tickets.unshift(createdTicket);
      return result(createdTicket);
    }
    if (name === "staff_list_internal_notes") {
      return result(((m.internalNotes || {})[args.p_ticket_id] || []).slice());
    }
    if (name === "staff_add_internal_note") {
      if (currentRole(m) === "viewer") return forbidden();
      m.internalNotes = m.internalNotes || {};
      m.internalNotes[args.p_ticket_id] = m.internalNotes[args.p_ticket_id] || [];
      m.internalNotes[args.p_ticket_id].push({
        id: "note-" + String(m.internalNotes[args.p_ticket_id].length + 1),
        body: args.p_body,
        author_email: m.email,
        created_at: "2026-12-23T04:12:00.000Z"
      });
      return result({ ok: true });
    }
    if (name === "staff_set_ticket_priority") {
      if (currentRole(m) === "viewer") return forbidden();
      (m.tickets || []).forEach(function (row) {
        if (row.id === args.p_ticket_id) row.priority = args.p_priority;
      });
      return result({ ok: true, priority: args.p_priority });
    }
    if (name === "staff_merge_tickets") {
      if (currentRole(m) === "viewer") return forbidden();
      m.tickets = (m.tickets || []).filter(function (row) { return row.id !== args.p_source_ticket_id; });
      return result({ ok: true, target_ticket_id: args.p_target_ticket_id });
    }
    return result(null, { message: "unknown rpc" });
  }

  window.supabase = {
    createClient: function (url, key, options) {
      var boot = window.__hdMock || {};
      boot.createClientUrl = url;
      boot.createClientOptions = options || {};
      window.__hdMock = boot;
      return {
        auth: {
          getSession: function () {
            var m = window.__hdMock;
            if (m && (m.signedOut || m.session === null)) {
              return Promise.resolve({ data: { session: null }, error: null });
            }
            return Promise.resolve({ data: { session: { access_token: m.accessToken || "test-access-token", user: { id: m.userId, email: m.email } } }, error: null });
          },
          signInWithOAuth: function (options) {
            var m = window.__hdMock || {};
            var redirectTo = options && options.options ? options.options.redirectTo : "";
            m.oauthCalls = m.oauthCalls || [];
            m.oauthCalls.push({ provider: options && options.provider, redirectTo: redirectTo || "" });
            if (m.oauthError) return Promise.resolve({ data: {}, error: { message: String(m.oauthError) } });
            return Promise.resolve({ data: {}, error: null });
          },
          signInWithOtp: function (payload) {
            var m = window.__hdMock || {};
            m.otpCalls = m.otpCalls || [];
            m.otpCalls.push(payload || {});
            if (m.otpError) return Promise.resolve({ data: {}, error: { message: String(m.otpError) } });
            return Promise.resolve({ data: {}, error: null });
          },
          signOut: function (options) {
            var m = window.__hdMock || {};
            m.signOutCalls = (m.signOutCalls || 0) + 1;
            m.signOutArgs = m.signOutArgs || [];
            m.signOutArgs.push(options || null);
            return Promise.resolve({ error: null });
          },
          onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }
        },
        from: builder,
        rpc: function (name, args) { return Promise.resolve(handleRpc(name, args || {})); },
        storage: {
          from: function (bucket) {
            return {
              upload: function (path, file) {
                var mock = window.__hdMock;
                mock.calls = mock.calls || [];
                mock.calls.push({ name: "storage.upload", args: { bucket: bucket, path: path, type: file && file.type, size: file && file.size, fileName: file && file.name } });
                return Promise.resolve({ data: { path: path }, error: null });
              },
              createSignedUrl: function (path, expiresIn, options) {
                var mock = window.__hdMock;
                mock.calls = mock.calls || [];
                mock.calls.push({ name: "storage.createSignedUrl", args: { bucket: bucket, path: path, expiresIn: expiresIn, options: options || null } });
                return Promise.resolve({ data: { signedUrl: "https://example.test/signed/" + encodeURIComponent(path) }, error: null });
              }
            };
          }
        },
        functions: {
          invoke: function (name, options) {
            var m = window.__hdMock;
            var body = options && options.body;
            m.calls = m.calls || [];
            m.calls.push({ name: name, args: body });
            if (m.emailError && name === "staff-send-email-reply") {
              return Promise.resolve({ data: null, error: { message: m.emailError } });
            }
            if (name === "staff-send-email-reply") {
              if (currentRole(m) === "viewer" || (!isOwner(m) && body && !ticketVisible(m, body.ticket_id))) {
                return Promise.resolve({ data: null, error: { message: "forbidden" } });
              }
            }
            return Promise.resolve({ data: { ok: true }, error: null });
          }
        },
        channel: function (name) {
          var handlers = [];
          var api = {
            on: function (_type, _filter, cb) { handlers.push(cb); return api; },
            subscribe: function (cb) {
              var m = window.__hdMock;
              m.channels = m.channels || [];
              m.channels.push({ name: name, handlers: handlers });
              if (cb) cb(m.realtimeStatus || "SUBSCRIBED");
              return api;
            }
          };
          return api;
        },
        removeChannel: function () { return Promise.resolve("ok"); }
      };
    }
  };
})();
