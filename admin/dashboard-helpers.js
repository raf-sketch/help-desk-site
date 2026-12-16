/* Pure helpers for the staff dashboard.
   RPC argument names follow the existing staff_* functions (p_*).
   uploads/contract.md was not in this repository when this was written. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.hd = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var HOUR = 60 * 60 * 1000;
  var DAY = 24 * HOUR;
  var HANDOFF_MAX = 4000;
  var POLL_MS = 15000;
  var HANDOFF_BOTS = [
    "Aliquot Ops",
    "Precisely Ops",
    "Bloodwork Ops",
    "Lead Pages",
    "Site Security",
    "Grok Lovable",
    "Server Desk"
  ];
  var REALTIME_TABLES = ["tickets", "messages", "ticket_assignments", "ticket_handoffs"];
  var WAKE_NOTE = "A website cannot wake a bot and Help Desk relays queued requests.";
  var DESTRUCTIVE_NOTE = "Destructive actions still need Raf's own yes in the bot's chat.";
  var COUNT_FIELDS = [
    { id: "count-new", label: "New", keys: ["new", "new_count"] },
    { id: "count-assigned", label: "Assigned", keys: ["assigned", "assigned_count"] },
    { id: "count-with-bot", label: "With a bot", keys: ["with_bot", "with_a_bot", "with_bot_count"] },
    { id: "count-awaiting", label: "Awaiting approval", keys: ["awaiting_approval", "awaiting_approval_count"] },
    { id: "count-overdue", label: "Overdue", keys: ["overdue", "overdue_count"] }
  ];
  var brisbaneFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  function formatBrisbane(value) {
    if (value == null || value === "") return "-";
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return "-";
    return brisbaneFmt.format(d);
  }

  function isChat(ticket) {
    var c = String((ticket && (ticket.channel || ticket.source || ticket.origin)) || "").toLowerCase();
    return c === "chat";
  }

  function unwrapRow(data) {
    if (Array.isArray(data)) return data[0] || {};
    if (data && typeof data === "object") return data;
    return {};
  }

  function pickCount(row, keys) {
    var i, n;
    for (i = 0; i < keys.length; i++) {
      if (row[keys[i]] != null && row[keys[i]] !== "") {
        n = Number(row[keys[i]]);
        if (!isNaN(n)) return n;
      }
    }
    return 0;
  }

  function countModel(data) {
    var row = unwrapRow(data);
    return COUNT_FIELDS.map(function (field) {
      return { id: field.id, label: field.label, value: pickCount(row, field.keys) };
    });
  }

  function isAssignedToMe(ticket, me) {
    if (!ticket || !me) return false;
    if (me.staffId && ticket.assignee_staff_id && ticket.assignee_staff_id === me.staffId) return true;
    if (me.id && ticket.assigned_to && ticket.assigned_to === me.id) return true;
    if (me.email && ticket.assignee_email && String(ticket.assignee_email).toLowerCase() === String(me.email).toLowerCase()) return true;
    return false;
  }

  function matchesAge(ticket, age, now) {
    if (!age || age === "any") return true;
    var created = new Date(ticket && ticket.created_at).getTime();
    if (isNaN(created)) return false;
    var ms = now - created;
    if (age === "under_1h") return ms >= 0 && ms < HOUR;
    if (age === "under_24h") return ms >= 0 && ms < DAY;
    if (age === "under_7d") return ms >= 0 && ms < 7 * DAY;
    if (age === "over_7d") return ms >= 7 * DAY;
    return true;
  }

  function filterTickets(tickets, opts) {
    var o = opts || {};
    var now = typeof o.now === "number" ? o.now : Date.now();
    var q = String(o.q || "").toLowerCase().trim();
    var view = o.view || "tickets";
    return (tickets || []).filter(function (ticket) {
      var chat = isChat(ticket);
      if (view === "chats") {
        if (!chat) return false;
      } else if (chat) return false;
      if (o.site && ticket.site_tag !== o.site) return false;
      if (o.type && ticket.type !== o.type) return false;
      if (o.status && ticket.status !== o.status) return false;
      if (o.assignedToMe && !isAssignedToMe(ticket, o.me)) return false;
      if (!matchesAge(ticket, o.age, now)) return false;
      if (q) {
        var hay = [ticket.number, ticket.requester_email, ticket.requester_name, ticket.subject, ticket.site_name, ticket.site_text].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function canDecideHandoff(role) {
    return role === "owner";
  }

  function isProposed(status) {
    return String(status || "").toLowerCase() === "proposed";
  }

  function validateHandoff(input) {
    var src = input || {};
    var errors = [];
    var bot = String(src.bot || "").trim();
    var needsFixing = String(src.needsFixing == null ? "" : src.needsFixing).trim();
    if (!bot) errors.push("Choose a bot.");
    if (!needsFixing) errors.push("What needs fixing is required.");
    else if (needsFixing.length > HANDOFF_MAX) errors.push("What needs fixing must be 4000 characters or fewer.");
    return { ok: errors.length === 0, errors: errors, bot: bot, needsFixing: needsFixing };
  }

  function charCountLabel(length) {
    return String(length) + " of 4000 characters";
  }

  function channelNeedsPoll(status) {
    return status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED";
  }

  function assignTicketArgs(ticketId, staffUserId) {
    return { p_ticket_id: ticketId, p_staff_user_id: staffUserId || null };
  }

  function createHandoffArgs(input) {
    var src = input || {};
    return {
      p_ticket_id: src.ticketId,
      p_bot: src.bot,
      p_needs_fixing: src.needsFixing,
      p_priority: src.highPriority ? "high" : "normal",
      p_destructive: src.destructive === true
    };
  }

  function decideHandoffArgs(handoffId, decision) {
    return { p_handoff_id: handoffId, p_decision: decision };
  }

  function timelineArgs(ticketId) {
    return { p_ticket_id: ticketId };
  }

  function botOptions(ownerBot) {
    var list = HANDOFF_BOTS.slice();
    if (ownerBot && list.indexOf(ownerBot) < 0) list.unshift(ownerBot);
    return list;
  }

  function ownerBotFor(ticket, siteBots) {
    if (!ticket) return "";
    if (ticket.owner_bot) return ticket.owner_bot;
    if (siteBots && ticket.site_tag && siteBots[ticket.site_tag]) return siteBots[ticket.site_tag];
    return "";
  }

  function assigneeValue(ticket, staff, me) {
    var list, i, person;
    if (!ticket) return "";
    if (ticket.assignee_staff_id) return ticket.assignee_staff_id;
    list = staff || [];
    for (i = 0; i < list.length; i++) {
      person = list[i];
      if (ticket.assigned_to && (person.id === ticket.assigned_to || person.user_id === ticket.assigned_to)) return person.id;
      if (ticket.assignee_email && person.email === ticket.assignee_email) return person.id;
    }
    if (me && me.staffId && ticket.assigned_to && ticket.assigned_to === me.id) return me.staffId;
    return "";
  }

  function assigneeLabel(ticket, staff, me) {
    var id = assigneeValue(ticket, staff, me);
    var list, i;
    if (!ticket) return "Unassigned";
    if (id) {
      list = staff || [];
      for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i].email;
    }
    if (ticket.assignee_email) return ticket.assignee_email;
    if (ticket.assigned_to || ticket.assignee_staff_id) return "Assigned";
    return "Unassigned";
  }

  function asRows(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.events)) return data.events;
    if (Array.isArray(data.timeline)) return data.timeline;
    if (typeof data === "object" && (data.at || data.created_at || data.kind || data.event || data.summary || data.id)) return [data];
    return [];
  }

  function handoffView(row) {
    var src = row || {};
    return {
      id: src.id,
      bot: src.bot || src.bot_name || "",
      status: src.status || "",
      botNote: src.bot_note || src.botNote || "",
      destructive: src.destructive === true,
      priority: src.priority || "",
      needsFixing: src.needs_fixing || src.ask || src.needsFixing || "",
      at: src.created_at || src.at || null
    };
  }

  function handoffItems(data) {
    return asRows(data).map(handoffView);
  }

  function timelineView(row) {
    var src = row || {};
    return {
      at: src.at || src.created_at || src.ts || null,
      title: src.kind || src.event || src.action || src.type || "Update",
      detail: src.summary || src.detail || src.note || src.body || "",
      actor: src.actor_email || src.actor || ""
    };
  }

  function timelineItems(data) {
    return asRows(data).map(timelineView);
  }

  return {
    HOUR: HOUR,
    DAY: DAY,
    HANDOFF_MAX: HANDOFF_MAX,
    POLL_MS: POLL_MS,
    HANDOFF_BOTS: HANDOFF_BOTS,
    REALTIME_TABLES: REALTIME_TABLES,
    WAKE_NOTE: WAKE_NOTE,
    DESTRUCTIVE_NOTE: DESTRUCTIVE_NOTE,
    formatBrisbane: formatBrisbane,
    isChat: isChat,
    countModel: countModel,
    isAssignedToMe: isAssignedToMe,
    matchesAge: matchesAge,
    filterTickets: filterTickets,
    canDecideHandoff: canDecideHandoff,
    isProposed: isProposed,
    validateHandoff: validateHandoff,
    charCountLabel: charCountLabel,
    channelNeedsPoll: channelNeedsPoll,
    assignTicketArgs: assignTicketArgs,
    createHandoffArgs: createHandoffArgs,
    decideHandoffArgs: decideHandoffArgs,
    timelineArgs: timelineArgs,
    botOptions: botOptions,
    ownerBotFor: ownerBotFor,
    assigneeValue: assigneeValue,
    assigneeLabel: assigneeLabel,
    handoffItems: handoffItems,
    timelineItems: timelineItems
  };
});
