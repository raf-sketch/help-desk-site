/* Pure helpers for the staff dashboard.
   Names match the 1217-hd-1 shared contract (17 Dec 2026). */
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
    "Help Desk",
    "Aliquot Ops",
    "Precisely Ops",
    "Bloodwork Ops",
    "Synaps Ops",
    "Grok Lovable",
    "Repo Desk",
    "Cursor Desk",
    "Site Security",
    "Server Desk"
  ];
  var HANDOFF_STATUSES = ["queued", "sent", "in_progress", "proposed", "approved", "rejected", "done"];
  var REALTIME_TABLES = ["tickets", "messages", "ticket_assignments", "ticket_handoffs"];
  var WAKE_NOTE = "A website cannot wake a bot and Help Desk relays queued requests.";
  var DESTRUCTIVE_NOTE = "Destructive actions still need Raf's own yes in the bot's chat.";
  var COUNT_FIELDS = [
    { id: "count-new", label: "New", key: "new" },
    { id: "count-assigned", label: "Assigned", key: "assigned" },
    { id: "count-with-bot", label: "With a bot", key: "with_bot" },
    { id: "count-awaiting", label: "Awaiting approval", key: "awaiting_approval" },
    { id: "count-overdue", label: "Overdue", key: "overdue" }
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

  function countValue(row, key) {
    if (!row || row[key] == null || row[key] === "") return 0;
    var n = Number(row[key]);
    return isNaN(n) ? 0 : n;
  }

  function countModel(data) {
    var row = data && !Array.isArray(data) && typeof data === "object" ? data : {};
    return COUNT_FIELDS.map(function (field) {
      return { id: field.id, label: field.label, value: countValue(row, field.key) };
    });
  }

  function isAssignedToMe(ticket, me) {
    return !!(ticket && me && me.staffId && ticket.assigned_to && ticket.assigned_to === me.staffId);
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
    var ask = String(src.ask == null ? "" : src.ask).trim();
    if (!bot || HANDOFF_BOTS.indexOf(bot) < 0) errors.push("Choose a bot.");
    if (!ask) errors.push("What needs fixing is required.");
    else if (ask.length > HANDOFF_MAX) errors.push("What needs fixing must be 4000 characters or fewer.");
    return { ok: errors.length === 0, errors: errors, bot: bot, ask: ask };
  }

  function charCountLabel(length) {
    return String(length) + " of 4000 characters";
  }

  function channelNeedsPoll(status) {
    return status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED";
  }

  function assignTicketArgs(ticketId, staffId) {
    return { p_ticket_id: ticketId, p_staff_id: staffId || null };
  }

  function createHandoffArgs(input) {
    var src = input || {};
    return {
      p_ticket_id: src.ticketId,
      p_bot: src.bot,
      p_ask: src.ask,
      p_priority: src.priority === true,
      p_destructive: src.destructive === true
    };
  }

  function decideHandoffArgs(handoffId, decision, note) {
    return {
      p_handoff_id: handoffId,
      p_decision: decision,
      p_note: note == null || String(note).trim() === "" ? null : String(note).trim()
    };
  }

  function timelineArgs(ticketId) {
    return { p_ticket_id: ticketId };
  }

  function botOptions() {
    return HANDOFF_BOTS.slice();
  }

  function statusLabel(status) {
    var s = String(status || "").toLowerCase();
    if (s === "in_progress") return "In progress";
    if (!s) return "Update";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function ownerBotFor(ticket, siteBots) {
    if (!ticket) return "";
    if (ticket.owner_bot) return ticket.owner_bot;
    if (siteBots && ticket.site_tag && siteBots[ticket.site_tag]) return siteBots[ticket.site_tag];
    return "";
  }

  function assigneeValue(ticket, staff) {
    var list, i;
    if (!ticket || !ticket.assigned_to) return "";
    list = staff || [];
    for (i = 0; i < list.length; i++) if (list[i].id === ticket.assigned_to) return list[i].id;
    return "";
  }

  function assigneeLabel(ticket, staff) {
    var id = assigneeValue(ticket, staff);
    var list, i;
    if (!ticket || !ticket.assigned_to) return "Unassigned";
    if (id) {
      list = staff || [];
      for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i].email;
    }
    return "Assigned";
  }

  function asRows(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (typeof data === "object") return [data];
    return [];
  }

  function handoffView(row) {
    var src = row || {};
    return {
      id: src.id,
      bot: src.bot || "",
      status: src.status || "",
      botNote: src.bot_note || "",
      destructive: src.destructive === true,
      priority: src.priority === true,
      ask: src.ask || "",
      at: src.created_at || null
    };
  }

  function handoffItems(data) {
    return asRows(data).map(handoffView);
  }

  function timelineView(row) {
    var src = row || {};
    return {
      at: src.at || null,
      kind: src.kind || "",
      actor: src.actor || "",
      summary: src.summary || "",
      refId: src.ref_id || null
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
    HANDOFF_STATUSES: HANDOFF_STATUSES,
    statusLabel: statusLabel,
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
