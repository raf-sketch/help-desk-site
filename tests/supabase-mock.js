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

  function handleRpc(name, args) {
    var m = window.__hdMock;
    m.calls = m.calls || [];
    m.calls.push({ name: name, args: args });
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
    if (name === "staff_set_ticket_status") return result({ number: "HD", status: args.p_status, changed: true });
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
    return result(null, { message: "unknown rpc" });
  }

  window.supabase = {
    createClient: function () {
      return {
        auth: {
          getSession: function () {
            var m = window.__hdMock;
            return Promise.resolve({ data: { session: { user: { id: m.userId, email: m.email } } }, error: null });
          },
          signInWithOAuth: function () { return Promise.resolve({ data: {}, error: null }); },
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
              createSignedUrl: function (path, expiresIn) {
                var mock = window.__hdMock;
                mock.calls = mock.calls || [];
                mock.calls.push({ name: "storage.createSignedUrl", args: { bucket: bucket, path: path, expiresIn: expiresIn } });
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
