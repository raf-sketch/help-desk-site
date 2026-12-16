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
