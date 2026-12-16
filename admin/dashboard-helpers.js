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
    "Server Desk",
    "Lead Pages",
    "Third Spring Desk"
  ];
  var HANDOFF_STATUSES = ["queued", "sent", "in_progress", "proposed", "approved", "rejected", "done", "cancelled", "failed"];
  var WITH_BOT = ["queued", "sent", "in_progress"];
  var REQUEUE_FROM = ["rejected", "failed", "cancelled"];
  var CANCEL_FROM = ["queued", "sent", "in_progress"];
  var REALTIME_TABLES = ["tickets", "messages", "ticket_assignments", "ticket_handoffs"];
  var WAKE_NOTE = "A website cannot wake a bot and Help Desk relays queued requests.";
  var DESTRUCTIVE_NOTE = "Destructive actions still need Raf's own yes in the bot's chat.";
  var DESTRUCTIVE_CONFIRM = "This does not authorise the action. Raf still confirms destructive work in the bot's own chat.";
  var COUNT_FIELDS = [
    { id: "count-new", label: "New", key: "new" },
    { id: "count-assigned", label: "Assigned", key: "assigned" },
    { id: "count-with-bot", label: "With a bot", key: "with_bot" },
    { id: "count-awaiting", label: "Awaiting approval", key: "awaiting_approval" },
    { id: "count-overdue", label: "Overdue", key: "overdue" },
    { id: "count-stale", label: "Stale", key: "stale_handoffs" }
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
    return String((ticket && ticket.channel) || "").toLowerCase() === "chat";
  }

  function customerReplied(ticket) {
    return !!(ticket && ticket.customer_replied === true);
  }

  function isOverdueTicket(ticket, now) {
    if (!ticket || ticket.status !== "open") return false;
    var created = new Date(ticket.created_at).getTime();
    if (isNaN(created)) return false;
    return (typeof now === "number" ? now : Date.now()) - created >= DAY;
  }

  function applyCountFilter(tickets, key, now) {
    var list = tickets || [];
    if (key === "new") return list.filter(function (ticket) { return ticket.status === "new"; });
    if (key === "assigned") return list.filter(function (ticket) { return !!ticket.assigned_to; });
    if (key === "overdue") return list.filter(function (ticket) { return isOverdueTicket(ticket, now); });
    return list;
  }

  function countValue(row, key) {
    if (!row || row[key] == null || row[key] === "") return 0;
    var n = Number(row[key]);
    return isNaN(n) ? 0 : n;
  }

  function countModel(data) {
    var row = data && !Array.isArray(data) && typeof data === "object" ? data : {};
    return COUNT_FIELDS.map(function (field) {
      return { id: field.id, label: field.label, key: field.key, value: countValue(row, field.key) };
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

  function assigneeValue(ticket) {
    if (!ticket || !ticket.assigned_to) return "";
    return ticket.assigned_to;
  }

  function assigneeChoices(staff, ticket) {
    var list = (staff || []).slice();
    var seen = {};
    var i;
    for (i = 0; i < list.length; i++) seen[list[i].id] = true;
    if (ticket && ticket.assigned_to && !seen[ticket.assigned_to]) {
      list.push({ id: ticket.assigned_to, email: ticket.assigned_to_email || "Assigned" });
    }
    return list;
  }

  function assigneeLabel(ticket, staff) {
    var list, i;
    if (!ticket || !ticket.assigned_to) return "Unassigned";
    list = staff || [];
    for (i = 0; i < list.length; i++) {
      if (list[i].id === ticket.assigned_to && list[i].email) return list[i].email;
    }
    if (ticket.assigned_to_email) return ticket.assigned_to_email;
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
      at: src.created_at || null,
      ticketId: src.ticket_id || null,
      ticketNumber: src.ticket_number || "",
      decidedBy: src.decided_by_email || "",
      decidedAt: src.decided_at || null,
      decisionNote: src.decision_note || "",
      stale: src.is_stale === true,
      ageMinutes: src.age_minutes == null || src.age_minutes === "" ? null : Number(src.age_minutes)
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

  function formatAge(ageMinutes) {
    var minutes, hours, days;
    if (ageMinutes == null || isNaN(Number(ageMinutes))) return "";
    minutes = Math.max(0, Math.floor(Number(ageMinutes)));
    if (minutes < 60) return minutes === 1 ? "1 minute" : String(minutes) + " minutes";
    hours = Math.floor(minutes / 60);
    if (hours < 48) return hours === 1 ? "1 hour" : String(hours) + " hours";
    days = Math.floor(hours / 24);
    return days === 1 ? "1 day" : String(days) + " days";
  }

  function validateReason(text) {
    var reason = String(text == null ? "" : text).trim();
    if (!reason) return { ok: false, error: "A reason is required.", reason: "" };
    if (reason.length > HANDOFF_MAX) return { ok: false, error: "Reason must be 4000 characters or fewer.", reason: reason };
    return { ok: true, error: "", reason: reason };
  }

  function validateReplyBody(text, max) {
    var body = String(text == null ? "" : text).trim();
    var limit = max || 4000;
    if (!body) return { ok: false, error: "Write a reply first.", body: "" };
    if (body.length > limit) return { ok: false, error: "Reply must be " + limit + " characters or fewer.", body: body };
    return { ok: true, error: "", body: body };
  }

  function requeuePrefill(handoff) {
    return handoff && handoff.ask ? String(handoff.ask) : "";
  }

  function canCancelHandoff(role, status) {
    return (role === "owner" || role === "agent") && CANCEL_FROM.indexOf(String(status || "").toLowerCase()) >= 0;
  }

  function canRequeueHandoff(role, status) {
    return (role === "owner" || role === "agent") && REQUEUE_FROM.indexOf(String(status || "").toLowerCase()) >= 0;
  }

  function ownerBotWarning(ownerBot) {
    if (!ownerBot) return "";
    if (HANDOFF_BOTS.indexOf(ownerBot) >= 0) return "";
    return "This site's owner bot is not in the bot list.";
  }

  function inboundAlert(table, payload, tickets) {
    var row, eventType, i, ticket;
    if (table !== "messages" || !payload) return null;
    eventType = String(payload.eventType || "").toUpperCase();
    if (eventType !== "INSERT") return null;
    row = payload.new;
    if (!row || String(row.direction || "").toLowerCase() !== "inbound" || !row.ticket_id) return null;
    ticket = null;
    for (i = 0; i < (tickets || []).length; i++) {
      if (tickets[i].id === row.ticket_id) ticket = tickets[i];
    }
    if (!ticket) return null;
    return { ticketId: ticket.id, number: ticket.number || "this ticket" };
  }

  function listHandoffsArgs(statuses) {
    return { p_status: statuses || null };
  }

  function cancelHandoffArgs(handoffId, reason) {
    return { p_handoff_id: handoffId, p_reason: reason };
  }

  function requeueHandoffArgs(handoffId, ask) {
    return { p_handoff_id: handoffId, p_ask: ask };
  }

  function chatReplyArgs(ticketId, body) {
    return { p_ticket_id: ticketId, p_body: body };
  }

  function emailReplyArgs(ticketId, body) {
    return { ticket_id: ticketId, body: body };
  }

  function invokeMessage(result) {
    var message;
    if (!result || !result.error) return "";
    message = result.error.message || result.error;
    return typeof message === "string" && message ? message : "Could not send the reply.";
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
    DESTRUCTIVE_CONFIRM: DESTRUCTIVE_CONFIRM,
    WITH_BOT: WITH_BOT,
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
    timelineItems: timelineItems,
    formatAge: formatAge,
    validateReason: validateReason,
    validateReplyBody: validateReplyBody,
    requeuePrefill: requeuePrefill,
    canCancelHandoff: canCancelHandoff,
    canRequeueHandoff: canRequeueHandoff,
    ownerBotWarning: ownerBotWarning,
    customerReplied: customerReplied,
    isOverdueTicket: isOverdueTicket,
    applyCountFilter: applyCountFilter,
    inboundAlert: inboundAlert,
    assigneeChoices: assigneeChoices,
    listHandoffsArgs: listHandoffsArgs,
    cancelHandoffArgs: cancelHandoffArgs,
    requeueHandoffArgs: requeueHandoffArgs,
    chatReplyArgs: chatReplyArgs,
    emailReplyArgs: emailReplyArgs,
    invokeMessage: invokeMessage
  };
});
