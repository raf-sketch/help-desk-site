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

test("countModel reads header counts and alias columns", () => {
  const direct = hd.countModel({ new: 4, assigned: 2, with_bot: 1, awaiting_approval: 7, overdue: 3 });
  assert.deepEqual(direct.map((row) => [row.id, row.label, row.value]), [
    ["count-new", "New", 4],
    ["count-assigned", "Assigned", 2],
    ["count-with-bot", "With a bot", 1],
    ["count-awaiting", "Awaiting approval", 7],
    ["count-overdue", "Overdue", 3]
  ]);

  const aliases = hd.countModel([{
    new_count: 9,
    assigned_count: 8,
    with_a_bot: 6,
    awaiting_approval_count: 5,
    overdue_count: 4
  }]);
  assert.deepEqual(aliases.map((row) => row.value), [9, 8, 6, 5, 4]);
  assert.deepEqual(hd.countModel(null).map((row) => row.value), [0, 0, 0, 0, 0]);
  assert.equal(hd.countModel({ with_bot_count: 11 })[2].value, 11);
});

test("filterTickets applies assigned to me, site, status and age", () => {
  const rows = [
    ticket({ id: "mine", assigned_to: "auth-owner", site_tag: "ALIQUOT", status: "new", created_at: new Date(NOW - 30 * 60 * 1000).toISOString() }),
    ticket({ id: "other", assigned_to: "auth-agent", assignee_email: "agent@example.com", site_tag: "BLOODWORK", status: "open", created_at: new Date(NOW - 3 * hd.HOUR).toISOString() }),
    ticket({ id: "old", assignee_staff_id: "staff-owner", site_tag: "ALIQUOT", status: "waiting", created_at: new Date(NOW - 8 * hd.DAY).toISOString() }),
    ticket({ id: "day", assignee_email: "owner@example.com", site_tag: "PRECISELY", status: "new", created_at: new Date(NOW - 20 * hd.HOUR).toISOString() }),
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

test("handoff form validation requires a bot and at most 4000 characters", () => {
  const empty = hd.validateHandoff({ bot: "", needsFixing: "   " });
  assert.equal(empty.ok, false);
  assert.deepEqual(empty.errors, ["Choose a bot.", "What needs fixing is required."]);

  const exact = hd.validateHandoff({ bot: "Aliquot Ops", needsFixing: "x".repeat(4000) });
  assert.equal(exact.ok, true);
  assert.equal(exact.needsFixing.length, 4000);

  const over = hd.validateHandoff({ bot: "Aliquot Ops", needsFixing: "x".repeat(4001) });
  assert.equal(over.ok, false);
  assert.deepEqual(over.errors, ["What needs fixing must be 4000 characters or fewer."]);

  const trimmed = hd.validateHandoff({ bot: " Aliquot Ops ", needsFixing: "  Reset the sign in email  " });
  assert.equal(trimmed.ok, true);
  assert.equal(trimmed.bot, "Aliquot Ops");
  assert.equal(trimmed.needsFixing, "Reset the sign in email");
  assert.equal(hd.charCountLabel(12), "12 of 4000 characters");
});

test("rpc argument objects use the staff function names", () => {
  assert.deepEqual(hd.assignTicketArgs("t1", "staff-agent"), { p_ticket_id: "t1", p_staff_user_id: "staff-agent" });
  assert.deepEqual(hd.assignTicketArgs("t1", ""), { p_ticket_id: "t1", p_staff_user_id: null });
  assert.deepEqual(hd.createHandoffArgs({
    ticketId: "t1",
    bot: "Aliquot Ops",
    needsFixing: "Reset the sign in email",
    highPriority: false,
    destructive: false
  }), {
    p_ticket_id: "t1",
    p_bot: "Aliquot Ops",
    p_needs_fixing: "Reset the sign in email",
    p_priority: "normal",
    p_destructive: false
  });
  assert.equal(hd.createHandoffArgs({ highPriority: true, destructive: true }).p_priority, "high");
  assert.equal(hd.createHandoffArgs({ highPriority: true, destructive: true }).p_destructive, true);
  assert.deepEqual(hd.decideHandoffArgs("h1", "approve"), { p_handoff_id: "h1", p_decision: "approve" });
  assert.deepEqual(hd.decideHandoffArgs("h1", "reject"), { p_handoff_id: "h1", p_decision: "reject" });
  assert.deepEqual(hd.timelineArgs("t1"), { p_ticket_id: "t1" });
});

test("bot list keeps the fixed bots and defaults to the site owner", () => {
  assert.deepEqual(hd.HANDOFF_BOTS, [
    "Aliquot Ops",
    "Precisely Ops",
    "Bloodwork Ops",
    "Lead Pages",
    "Site Security",
    "Grok Lovable",
    "Server Desk"
  ]);
  assert.equal(hd.botOptions("Aliquot Ops")[0], "Aliquot Ops");
  assert.equal(hd.botOptions("Aliquot Ops").length, hd.HANDOFF_BOTS.length);
  assert.equal(hd.botOptions("Custom Bot")[0], "Custom Bot");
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
    { id: "staff-owner", email: "owner@example.com", user_id: "auth-owner" },
    { id: "staff-agent", email: "agent@example.com", user_id: "auth-agent" }
  ];
  assert.equal(hd.assigneeValue({ assignee_staff_id: "staff-agent" }, staff, ME), "staff-agent");
  assert.equal(hd.assigneeValue({ assigned_to: "auth-agent" }, staff, ME), "staff-agent");
  assert.equal(hd.assigneeValue({ assignee_email: "owner@example.com" }, staff, ME), "staff-owner");
  assert.equal(hd.assigneeLabel({ assigned_to: null }, staff, ME), "Unassigned");
  assert.equal(hd.assigneeLabel({ assigned_to: "auth-agent" }, staff, ME), "agent@example.com");
  assert.equal(hd.isAssignedToMe({ assignee_email: "Owner@Example.com" }, ME), true);

  const handoff = hd.handoffItems([{
    id: "h1",
    bot_name: "Bloodwork Ops",
    status: "proposed",
    bot_note: "Waiting on an owner.",
    destructive: true,
    created_at: "2026-12-16T01:00:00.000Z"
  }])[0];
  assert.equal(handoff.bot, "Bloodwork Ops");
  assert.equal(handoff.botNote, "Waiting on an owner.");
  assert.equal(handoff.destructive, true);

  const event = hd.timelineItems({ events: [{ kind: "handoff_proposed", summary: "Queued", at: "2026-12-16T01:00:00.000Z", actor_email: "owner@example.com" }] })[0];
  assert.equal(event.title, "handoff_proposed");
  assert.equal(event.detail, "Queued");
  assert.equal(event.actor, "owner@example.com");
});

test("ui copy has no em or en dashes", () => {
  const copy = [hd.WAKE_NOTE, hd.DESTRUCTIVE_NOTE, hd.charCountLabel(1)].join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
  assert.equal(hd.WAKE_NOTE, "A website cannot wake a bot and Help Desk relays queued requests.");
  assert.equal(hd.DESTRUCTIVE_NOTE, "Destructive actions still need Raf's own yes in the bot's chat.");
});
