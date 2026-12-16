const test = require("node:test");
const assert = require("node:assert/strict");
const hd = require("../admin/dashboard-helpers.js");

const NOW = Date.parse("2026-12-16T02:00:00.000Z");
const ME = { id: "auth-owner", email: "owner@example.com", staffId: "staff-owner", role: "owner" };

function ticket(over) {
  return Object.assign({
    id: "t1",
    number: "HD-ALI-001",
    site_tag: "ALIQUOT",
    site_name: "Aliquot",
    site_text: "Aliquot",
    type: "login",
    status: "new",
    subject: "Cannot sign in",
    requester_email: "alex@example.com",
    requester_name: "Alex Example",
    channel: "email",
    created_at: new Date(NOW - 30 * 60 * 1000).toISOString(),
    assigned_to: null
  }, over);
}

test("countModel reads the contract json keys only", () => {
  const direct = hd.countModel({ new: 4, assigned: 2, with_bot: 1, awaiting_approval: 7, overdue: 3 });
  assert.deepEqual(direct.map((row) => [row.id, row.label, row.value]), [
    ["count-new", "New", 4],
    ["count-assigned", "Assigned", 2],
    ["count-with-bot", "With a bot", 1],
    ["count-awaiting", "Awaiting approval", 7],
    ["count-overdue", "Overdue", 3],
    ["count-stale", "Stale", 0]
  ]);
  assert.equal(hd.countModel({ stale_handoffs: 2 })[5].value, 2);
  assert.deepEqual(hd.countModel({ new_count: 9, with_bot_count: 11 }).map((row) => row.value), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(hd.countModel(null).map((row) => row.value), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(hd.countModel([{ new: 4 }]).map((row) => row.value), [0, 0, 0, 0, 0, 0]);
});

test("filterTickets applies assigned to me, site, status and age", () => {
  const rows = [
    ticket({ id: "mine", assigned_to: "staff-owner", site_tag: "ALIQUOT", status: "new", created_at: new Date(NOW - 30 * 60 * 1000).toISOString() }),
    ticket({ id: "other", assigned_to: "staff-agent", site_tag: "BLOODWORK", status: "open", created_at: new Date(NOW - 3 * hd.HOUR).toISOString() }),
    ticket({ id: "old", assigned_to: "staff-owner", site_tag: "ALIQUOT", status: "waiting", created_at: new Date(NOW - 8 * hd.DAY).toISOString() }),
    ticket({ id: "day", assigned_to: "staff-owner", site_tag: "PRECISELY", status: "new", created_at: new Date(NOW - 20 * hd.HOUR).toISOString() }),
    ticket({ id: "chat", channel: "chat", status: "open", site_tag: "ALIQUOT" })
  ];

  assert.deepEqual(hd.filterTickets(rows, { assignedToMe: true, me: ME, now: NOW }).map((row) => row.id), ["mine", "old", "day"]);
  assert.deepEqual(hd.filterTickets(rows, { site: "ALIQUOT", now: NOW }).map((row) => row.id), ["mine", "old"]);
  assert.deepEqual(hd.filterTickets(rows, { status: "open", now: NOW }).map((row) => row.id), ["other"]);
  assert.deepEqual(hd.filterTickets(rows, { age: "under_1h", now: NOW }).map((row) => row.id), ["mine"]);
  assert.deepEqual(hd.filterTickets(rows, { age: "under_24h", now: NOW }).map((row) => row.id), ["mine", "other", "day"]);
  assert.deepEqual(hd.filterTickets(rows, { age: "over_7d", now: NOW }).map((row) => row.id), ["old"]);
  assert.deepEqual(hd.filterTickets(rows, { view: "chats", now: NOW }).map((row) => row.id), ["chat"]);
  assert.deepEqual(
    hd.filterTickets(rows, { assignedToMe: true, site: "ALIQUOT", status: "new", age: "under_1h", me: ME, now: NOW }).map((row) => row.id),
    ["mine"]
  );
});

test("age boundaries sit on the hour and the seventh day", () => {
  const hour = ticket({ created_at: new Date(NOW - hd.HOUR).toISOString() });
  const week = ticket({ created_at: new Date(NOW - 7 * hd.DAY).toISOString() });
  const justUnderWeek = ticket({ created_at: new Date(NOW - 7 * hd.DAY + 1).toISOString() });
  assert.equal(hd.matchesAge(hour, "under_1h", NOW), false);
  assert.equal(hd.matchesAge(hour, "under_24h", NOW), true);
  assert.equal(hd.matchesAge(week, "under_7d", NOW), false);
  assert.equal(hd.matchesAge(week, "over_7d", NOW), true);
  assert.equal(hd.matchesAge(justUnderWeek, "under_7d", NOW), true);
  assert.equal(hd.matchesAge(ticket({ created_at: "not-a-date" }), "under_24h", NOW), false);
  assert.equal(hd.matchesAge(hour, "", NOW), true);
});

test("formatBrisbane uses Australia/Brisbane and en-AU", () => {
  assert.equal(hd.formatBrisbane(null), "-");
  assert.equal(hd.formatBrisbane(""), "-");
  assert.equal(hd.formatBrisbane("nope"), "-");
  assert.equal(hd.formatBrisbane("2026-12-15T14:30:00.000Z"), "16 Dec 2026, 12:30 am");
  assert.equal(hd.formatBrisbane("2026-06-15T14:30:00.000Z"), "16 June 2026, 12:30 am");
});

test("owner gating shows decisions only for the owner role", () => {
  assert.equal(hd.canDecideHandoff("owner"), true);
  assert.equal(hd.canDecideHandoff("agent"), false);
  assert.equal(hd.canDecideHandoff("viewer"), false);
  assert.equal(hd.canDecideHandoff("platform_admin"), false);
  assert.equal(hd.canDecideHandoff(null), false);
  assert.equal(hd.isProposed("proposed"), true);
  assert.equal(hd.isProposed("Proposed"), true);
  assert.equal(hd.isProposed("queued"), false);
});

test("handoff form validation requires a listed bot and an ask of 1 to 4000 characters", () => {
  const empty = hd.validateHandoff({ bot: "", ask: "   " });
  assert.equal(empty.ok, false);
  assert.deepEqual(empty.errors, ["Choose a bot.", "What needs fixing is required."]);
  assert.equal(hd.validateHandoff({ bot: "Unknown Desk", ask: "Fix it" }).ok, false);
  assert.equal(hd.validateHandoff({ bot: "Lead Pages", ask: "Fix it" }).ok, true);

  const one = hd.validateHandoff({ bot: "Aliquot Ops", ask: "x" });
  assert.equal(one.ok, true);
  assert.equal(one.ask, "x");

  const exact = hd.validateHandoff({ bot: "Aliquot Ops", ask: "x".repeat(4000) });
  assert.equal(exact.ok, true);
  assert.equal(exact.ask.length, 4000);

  const over = hd.validateHandoff({ bot: "Aliquot Ops", ask: "x".repeat(4001) });
  assert.equal(over.ok, false);
  assert.deepEqual(over.errors, ["What needs fixing must be 4000 characters or fewer."]);

  const trimmed = hd.validateHandoff({ bot: " Aliquot Ops ", ask: "  Reset the sign in email  " });
  assert.equal(trimmed.ok, true);
  assert.equal(trimmed.bot, "Aliquot Ops");
  assert.equal(trimmed.ask, "Reset the sign in email");
  assert.equal(hd.charCountLabel(12), "12 of 4000 characters");
});

test("rpc argument objects use the staff function names", () => {
  assert.deepEqual(hd.assignTicketArgs("t1", "staff-agent"), { p_ticket_id: "t1", p_staff_id: "staff-agent" });
  assert.deepEqual(hd.assignTicketArgs("t1", ""), { p_ticket_id: "t1", p_staff_id: null });
  assert.deepEqual(hd.createHandoffArgs({
    ticketId: "t1",
    bot: "Aliquot Ops",
    ask: "Reset the sign in email",
    priority: false,
    destructive: false
  }), {
    p_ticket_id: "t1",
    p_bot: "Aliquot Ops",
    p_ask: "Reset the sign in email",
    p_priority: false,
    p_destructive: false
  });
  assert.equal(hd.createHandoffArgs({ priority: true, destructive: true }).p_priority, true);
  assert.equal(hd.createHandoffArgs({ priority: true, destructive: true }).p_destructive, true);
  assert.deepEqual(hd.decideHandoffArgs("h1", "approved"), { p_handoff_id: "h1", p_decision: "approved", p_note: null });
  assert.deepEqual(hd.decideHandoffArgs("h1", "rejected", "  Not this  "), { p_handoff_id: "h1", p_decision: "rejected", p_note: "Not this" });
  assert.deepEqual(hd.timelineArgs("t1"), { p_ticket_id: "t1" });
});

test("bot list keeps the fixed bots and defaults to the site owner", () => {
  assert.deepEqual(hd.HANDOFF_BOTS, [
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
  ]);
  assert.deepEqual(hd.HANDOFF_STATUSES, ["queued", "sent", "in_progress", "proposed", "approved", "rejected", "done", "cancelled", "failed"]);
  assert.equal(hd.statusLabel("in_progress"), "In progress");
  assert.equal(hd.statusLabel("queued"), "Queued");
  assert.deepEqual(hd.botOptions(), hd.HANDOFF_BOTS);
  assert.equal(hd.botOptions().includes("Third Spring Desk"), true);
  assert.equal(hd.ownerBotFor({ owner_bot: "Bloodwork Ops" }, {}), "Bloodwork Ops");
  assert.equal(hd.ownerBotFor({ site_tag: "ALIQUOT" }, { ALIQUOT: "Aliquot Ops" }), "Aliquot Ops");
});

test("realtime failure falls back and success does not", () => {
  assert.equal(hd.POLL_MS, 15000);
  assert.deepEqual(hd.REALTIME_TABLES, ["tickets", "messages", "ticket_assignments", "ticket_handoffs"]);
  assert.equal(hd.channelNeedsPoll("CHANNEL_ERROR"), true);
  assert.equal(hd.channelNeedsPoll("TIMED_OUT"), true);
  assert.equal(hd.channelNeedsPoll("CLOSED"), true);
  assert.equal(hd.channelNeedsPoll("SUBSCRIBED"), false);
});

test("assignee matching and handoff timeline rows", () => {
  const staff = [
    { id: "staff-owner", email: "owner@example.com" },
    { id: "staff-agent", email: "agent@example.com" }
  ];
  assert.equal(hd.assigneeValue({ assigned_to: "staff-agent" }, staff), "staff-agent");
  assert.equal(hd.assigneeValue({ assigned_to: "auth-agent" }), "auth-agent");
  assert.equal(hd.assigneeChoices(staff, { assigned_to: "auth-agent", assigned_to_email: "kept@example.com" }).slice(-1)[0].email, "kept@example.com");
  assert.equal(hd.assigneeLabel({ assigned_to: "missing", assigned_to_email: "kept@example.com" }, staff), "kept@example.com");
  assert.equal(hd.assigneeLabel({ assigned_to: null }, staff), "Unassigned");
  assert.equal(hd.assigneeLabel({ assigned_to: "staff-agent" }, staff), "agent@example.com");
  assert.equal(hd.isAssignedToMe({ assigned_to: "staff-owner" }, ME), true);
  assert.equal(hd.isAssignedToMe({ assigned_to: "auth-owner" }, ME), false);

  const handoff = hd.handoffItems([{
    id: "h1",
    bot: "Bloodwork Ops",
    status: "proposed",
    bot_note: "Waiting on an owner.",
    destructive: true,
    priority: true,
    ask: "The report page returns a blank screen.",
    created_at: "2026-12-16T01:00:00.000Z"
  }])[0];
  assert.equal(handoff.bot, "Bloodwork Ops");
  assert.equal(handoff.botNote, "Waiting on an owner.");
  assert.equal(handoff.ask, "The report page returns a blank screen.");
  assert.equal(handoff.priority, true);
  assert.equal(handoff.destructive, true);

  const event = hd.timelineItems([{ at: "2026-12-16T01:00:00.000Z", kind: "handoff", actor: "owner@example.com", summary: "Queued", ref_id: "h1" }])[0];
  assert.equal(event.kind, "handoff");
  assert.equal(event.summary, "Queued");
  assert.equal(event.actor, "owner@example.com");
  assert.equal(event.refId, "h1");
});

test("ui copy has no em or en dashes", () => {
  const copy = [hd.WAKE_NOTE, hd.DESTRUCTIVE_NOTE, hd.charCountLabel(1)].join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
  assert.equal(hd.WAKE_NOTE, "A website cannot wake a bot and Help Desk relays queued requests.");
  assert.equal(hd.DESTRUCTIVE_NOTE, "Destructive actions still need Raf's own yes in the bot's chat.");
  assert.equal(hd.DESTRUCTIVE_CONFIRM.includes("\u2014"), false);
  assert.equal(hd.DESTRUCTIVE_CONFIRM.includes("\u2013"), false);
});

test("stale flag, reason, requeue prefill, channel, customer replied and owner bot warning", () => {
  assert.equal(hd.handoffItems([{ id: "h", status: "queued", is_stale: true, age_minutes: 90 }])[0].stale, true);
  assert.equal(hd.formatAge(90), "1 hour");
  assert.equal(hd.formatAge(300), "5 hours");
  assert.equal(hd.formatAge(1), "1 minute");
  assert.equal(hd.validateReason("  ").ok, false);
  assert.equal(hd.validateReason("Not this one.").reason, "Not this one.");
  assert.equal(hd.validateReason("x".repeat(4001)).ok, false);
  const source = { ask: "Check the sign in page.", bot: "Aliquot Ops", status: "rejected" };
  assert.equal(hd.requeuePrefill(source), "Check the sign in page.");
  assert.equal(hd.validateHandoff({ bot: source.bot, ask: hd.requeuePrefill(source) }).ok, true);
  assert.equal(hd.canRequeueHandoff("agent", "rejected"), true);
  assert.equal(hd.canRequeueHandoff("agent", "failed"), true);
  assert.equal(hd.canRequeueHandoff("agent", "cancelled"), true);
  assert.equal(hd.canRequeueHandoff("viewer", "rejected"), false);
  assert.equal(hd.canCancelHandoff("agent", "queued"), true);
  assert.equal(hd.canCancelHandoff("agent", "sent"), true);
  assert.equal(hd.canCancelHandoff("agent", "in_progress"), true);
  assert.equal(hd.canCancelHandoff("owner", "proposed"), false);
  assert.equal(hd.isChat({ channel: "chat" }), true);
  assert.equal(hd.isChat({ channel: "form", source: "chat" }), false);
  assert.equal(hd.isChat({ channel: "email" }), false);
  assert.equal(hd.customerReplied({ customer_replied: true }), true);
  assert.equal(hd.customerReplied({ customer_replied: false }), false);
  assert.equal(hd.ownerBotWarning("Aliquot Ops"), "");
  assert.equal(hd.ownerBotWarning("Mystery Bot"), "This site's owner bot is not in the bot list.");
  assert.equal(hd.ownerBotWarning(""), "");
  const now = Date.parse("2026-12-16T02:00:00.000Z");
  assert.equal(hd.isOverdueTicket({ status: "open", created_at: "2026-12-14T01:00:00.000Z" }, now), true);
  assert.equal(hd.isOverdueTicket({ status: "new", created_at: "2026-12-14T01:00:00.000Z" }, now), false);
  const alert = hd.inboundAlert("messages", { eventType: "INSERT", new: { ticket_id: "t1", direction: "inbound" } }, [{ id: "t1", number: "HD-ALI-001" }]);
  assert.deepEqual(alert, { ticketId: "t1", number: "HD-ALI-001" });
  assert.equal(hd.inboundAlert("messages", { eventType: "INSERT", new: { ticket_id: "missing", direction: "inbound" } }, [{ id: "t1", number: "HD-ALI-001" }]), null);
  assert.equal(hd.inboundAlert("tickets", { eventType: "INSERT", new: { ticket_id: "t1", direction: "inbound" } }, [{ id: "t1" }]), null);
});
