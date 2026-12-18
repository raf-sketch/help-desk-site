/* Browser stand-in for @supabase/supabase-js. Reads window.__hdMock. Never calls the network. */
(function () {
  function result(data, error) {
    return { data: data == null ? null : data, error: error || null };
  }

  function run(state) {
    var m = window.__hdMock || {};
    var rows = [];
    if (state.table === "staff_users") rows = (m.staff || []).slice();
    else if (state.table === "staff_tickets_v") rows = (m.tickets || []).slice();
    else if (state.table === "sites") rows = (m.sites || []).slice();
    else if (state.table === "ticket_handoffs") rows = (m.handoffs || []).slice();
    else if (state.table === "ticket_assignments") rows = (m.assignments || []).slice();
    else if (state.table === "reply_drafts") rows = (m.drafts || []).slice();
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
    var state = { table: table, filters: [], op: "select", order: null, limit: null, single: false, payload: null };
    var api = {
      select: function () { state.op = "select"; return api; },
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
    var person = (mock.staff || []).filter(function (row) { return row.email === mock.email; })[0];
    return person ? person.role : "";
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
    if (name === "staff_overview") return result(m.overview || []);
    if (name === "staff_dashboard_counts") return result(m.counts || {});
    if (name === "staff_assign_ticket") {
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
      return result((m.staff || []).filter(function (row) {
        return row.active !== false && (row.role === "owner" || row.role === "agent");
      }).map(function (row) { return { id: row.id, email: row.email }; }));
    }
    if (name === "staff_list_handoffs") {
      var listed = (m.handoffs || []).slice();
      if (args.p_status && args.p_status.length) {
        listed = listed.filter(function (row) { return args.p_status.indexOf(row.status) >= 0; });
      }
      return result(listed);
    }
    if (name === "staff_cancel_handoff") {
      var cancelling = (m.handoffs || []).filter(function (row) { return row.id === args.p_handoff_id; })[0];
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
      var source = (m.handoffs || []).filter(function (row) { return row.id === args.p_handoff_id; })[0];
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
    if (name === "staff_send_chat_reply") return result("msg-1");
    if (name === "staff_ticket_timeline") {
      return result((m.timeline || []).filter(function (row) { return row.ticket_id === args.p_ticket_id; }));
    }
    if (name === "staff_set_ticket_status") {
      var statusTicket = (m.tickets || []).filter(function (row) { return row.id === args.p_ticket_id; })[0];
      if (statusTicket && args.p_status) statusTicket.status = args.p_status;
      return result({ number: statusTicket ? statusTicket.number : "HD", status: args.p_status, changed: true });
    }
    if (name === "staff_mark_replied") return result({ status: "waiting" });
    if (name === "staff_save_reply_draft") {
      return result({ id: "draft-1", channel: args.p_channel, body: args.p_body, updated_at: "2026-12-16T02:00:00.000Z" });
    }
    if (name === "staff_list_services") {
      var services = (m.services || []).slice();
      if (args.p_service_type) services = services.filter(function (row) { return row.service_type === args.p_service_type; });
      if (args.p_needs_attention === true) services = services.filter(function (row) { return row.needs_attention === true; });
      return result(services);
    }
    if (name === "staff_record_service_health") {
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
      var items = (m.workItems || []).slice();
      if (args.p_service_id) items = items.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_status) items = items.filter(function (row) { return row.status === args.p_status; });
      if (args.p_kind) items = items.filter(function (row) { return row.kind === args.p_kind; });
      if (args.p_assigned_to) items = items.filter(function (row) { return row.assigned_to === args.p_assigned_to; });
      return result(items);
    }
    if (name === "staff_create_work_item") {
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
      var editing = (m.workItems || []).filter(function (row) { return row.id === args.p_id; })[0];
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
      return result((m.comments || []).filter(function (row) { return row.work_item_id === args.p_work_item_id; }));
    }
    if (name === "staff_workload_summary") return result(m.workload || []);
    if (name === "staff_register_attachment") {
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
      return result((m.attachments || []).filter(function (row) {
        if (args.p_ticket_id) return row.ticket_id === args.p_ticket_id;
        if (args.p_work_item_id) return row.work_item_id === args.p_work_item_id;
        return false;
      }));
    }
    if (name === "staff_list_releases") {
      var releases = (m.releases || []).slice();
      if (args.p_service_id) releases = releases.filter(function (row) { return row.service_id === args.p_service_id; });
      if (args.p_environment) releases = releases.filter(function (row) { return row.environment === args.p_environment; });
      return result(releases);
    }
    if (name === "staff_create_release") {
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
      var templates = (m.templates || []).slice();
      if (args.p_service_id) templates = templates.filter(function (row) { return row.service_id === args.p_service_id; });
      return result(templates);
    }
    if (name === "staff_upsert_maintenance_template") {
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
    if (name === "staff_generate_due_maintenance") return result(m.generateCount == null ? 1 : m.generateCount);
    if (name === "staff_create_work_item_handoff") {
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
      var foundTickets = (m.tickets || []).filter(function (row) {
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
      var foundWork = (m.workItems || []).filter(function (row) {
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
      var projects = (m.projects || []).filter(function (row) {
        if (args.p_service_id && row.service_id !== args.p_service_id) return false;
        if (args.p_status && row.status !== args.p_status) return false;
        return true;
      });
      return result(projects);
    }
    if (name === "staff_create_project") {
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
      var checks = (m.healthChecks || []).filter(function (row) { return row.service_id === args.p_service_id; });
      checks.sort(function (a, b) { return String(a.checked_at) < String(b.checked_at) ? 1 : -1; });
      var checkLimit = Math.min(100, Math.max(1, parseInt(args.p_limit, 10) || 20));
      return result(checks.slice(0, checkLimit));
    }
    if (name === "staff_list_handoff_events") {
      var events = (m.handoffEvents || []).filter(function (row) {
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
      var detail = (m.services || []).filter(function (row) { return row.id === args.p_service_id; })[0];
      if (!detail) return result(null, { message: "not_found", code: "P0002" });
      return result(Object.assign({}, detail));
    }
    if (name === "staff_upsert_service") {
      if (currentRole(m) === "viewer") return result(null, { message: "forbidden", code: "42501" });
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
      return result(target.id);
    }
    if (name === "staff_get_mission_control") {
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
    return result(null, { message: "unknown rpc" });
  }

  window.supabase = {
    createClient: function () {
      return {
        auth: {
          getSession: function () {
            var m = window.__hdMock;
            if (m && (m.signedOut || m.session === null)) {
              return Promise.resolve({ data: { session: null }, error: null });
            }
            return Promise.resolve({ data: { session: { user: { id: m.userId, email: m.email } } }, error: null });
          },
          signInWithOAuth: function (options) {
            var m = window.__hdMock || {};
            var redirectTo = options && options.options ? options.options.redirectTo : "";
            m.oauthCalls = m.oauthCalls || [];
            m.oauthCalls.push({ provider: options && options.provider, redirectTo: redirectTo || "" });
            if (m.oauthError) return Promise.resolve({ data: {}, error: { message: String(m.oauthError) } });
            return Promise.resolve({ data: {}, error: null });
          },
          signOut: function () { return Promise.resolve({ error: null }); },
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
