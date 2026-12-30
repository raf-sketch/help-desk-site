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

test("formatMonitorCheck uses Brisbane AEST and a missing-check fallback", () => {
  assert.equal(hd.formatMonitorCheck(null), "No automated checks recorded yet");
  assert.equal(hd.formatMonitorCheck(""), "No automated checks recorded yet");
  assert.equal(hd.formatMonitorCheck("nope"), "No automated checks recorded yet");
  assert.equal(hd.formatMonitorCheck("2026-12-20T02:05:00.000Z"), "20 Dec 2026, 12:05 pm AEST");
  assert.equal(hd.formatMonitorCheck("2026-12-20T04:05:00.000Z"), "20 Dec 2026, 2:05 pm AEST");
});

test("monitorStaleState treats a missing flag as fresh and builds the stale warning", () => {
  assert.equal(hd.monitorStaleState(null).stale, false);
  assert.equal(hd.monitorStaleState({}).stale, false);
  assert.equal(hd.monitorStaleState({ monitor_stale: false, last_check_at: "2026-12-20T02:05:00.000Z" }).stale, false);
  const stale = hd.monitorStaleState({ monitor_stale: true, last_check_at: "2026-12-20T02:05:00.000Z" });
  assert.equal(stale.stale, true);
  assert.equal(stale.lastCheckLabel, "20 Dec 2026, 12:05 pm AEST");
  assert.match(stale.message, /Automated uptime checks are stale \(>15 min\)/);
  assert.match(stale.message, /paused or missing the Vault secret/);
  assert.match(stale.message, /20 Dec 2026, 12:05 pm AEST/);
  const missing = hd.monitorStaleState({ monitor_stale: true, last_check_at: null });
  assert.equal(missing.lastCheckLabel, "No automated checks recorded yet");
  assert.match(missing.message, /No automated checks recorded yet/);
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
    "Third Spring Desk",
    "Lead Pages",
    "BTI",
    "Cass And Suzie",
    "Blocksure",
    "SupporterHub",
    "Arke Bot",
    "Arke Industries",
    "HR Desk",
    "SEO Desk",
    "Site Security",
    "Server Desk",
    "Grok Lovable",
    "Cursor Desk",
    "Repo Desk",
    "Musk",
    "Holistic Scripts",
    "Aussie Angler Desk",
    "SEO & AEO Desk",
    "Bti 2",
    "DoctorMatch Leads",
    "dr eggbot",
    "MYOSPOTS",
    "Team Messenger",
    "Deck & Video Studio",
    "Lovable Dev",
    "AEO Tracker",
    "Orient Freight Desk",
    "SWE",
    "Reuben Desk"
  ]);
  assert.equal(hd.HANDOFF_BOTS.length, 35);
  assert.equal(new Set(hd.HANDOFF_BOTS).size, hd.HANDOFF_BOTS.length);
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

test("timeline prefers real inbound email body text over the channel label", () => {
  const markup = "Please reset access <script>alert(1)</script>";
  const fromBodyText = hd.timelineItems([{
    at: "2026-12-16T01:00:00.000Z",
    kind: "message",
    actor: "alex@example.com",
    summary: "inbound email",
    body_text: markup,
    ref_id: "m1"
  }])[0];
  assert.equal(fromBodyText.summary, markup);
  assert.equal(fromBodyText.source, "inbound email");

  const fromBody = hd.timelineItems([{
    kind: "message",
    summary: "inbound email",
    body: "The sign in email never arrived."
  }])[0];
  assert.equal(fromBody.summary, "The sign in email never arrived.");
  assert.equal(fromBody.source, "inbound email");

  const fromMessage = hd.timelineItems([{
    kind: "message",
    summary: "inbound email",
    message: "Portal login failed."
  }])[0];
  assert.equal(fromMessage.summary, "Portal login failed.");

  const hydrated = hd.timelineItems([{
    kind: "message",
    summary: "inbound email",
    ref_id: "m2"
  }], [{ id: "m2", body: "Need a password reset.", direction: "inbound", channel: "email" }])[0];
  assert.equal(hydrated.summary, "Need a password reset.");
  assert.equal(hydrated.source, "inbound email");

  const empty = hd.timelineItems([{
    kind: "message",
    summary: "inbound email",
    body_text: "   ",
    body: ""
  }])[0];
  assert.equal(empty.summary, "inbound email");
  assert.equal(empty.source, "inbound email");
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

test("services group by type and the needs attention filter", () => {
  const now = Date.parse("2026-12-17T02:00:00.000Z");
  const rows = [
    { id: "s1", name: "Arke Online Support", service_type: "arke_product", health_status: "healthy", needs_attention: false, active: true },
    { id: "s2", name: "Aliquot", service_type: "client_platform", health_status: "degraded", needs_attention: true, active: true },
    { id: "s3", name: "Peptide Doctor", service_type: "lead_site", health_status: "down", needs_attention: true, active: true },
    { id: "s4", name: "DNS and domains", service_type: "shared_infra", health_status: "unknown", needs_attention: false, active: true, domain_expires_at: "2026-01-01T00:00:00.000Z" },
    { id: "s5", name: "Retired", service_type: "lead_site", health_status: "down", active: false },
    { id: "s6", name: "Soon SSL", service_type: "arke_product", health_status: "healthy", ssl_expires_at: "2026-12-20T00:00:00.000Z" }
  ];
  assert.deepEqual(hd.groupServices(rows).map((group) => group.label), [
    "Arke products",
    "Client platforms",
    "Lead and promo sites",
    "Shared infrastructure"
  ]);
  assert.equal(hd.serviceTypeLabel("client_platform"), "Client platforms");
  assert.equal(hd.serviceTypeLabel("lead_site"), "Lead and promo sites");
  assert.deepEqual(hd.filterServices(rows, { needsAttention: true, now }).map((row) => row.id), ["s2", "s3", "s6"]);
  assert.deepEqual(hd.filterServices(rows, { serviceType: "lead_site", needsAttention: true, now }).map((row) => row.id), ["s3"]);
  assert.equal(hd.serviceNeedsAttention({ needs_attention: false, health_status: "down" }, now), false);
  assert.equal(hd.serviceNeedsAttention({ health_status: "down" }, now), true);
  assert.equal(hd.serviceNeedsAttention({ pending_approvals: "2", health_status: "healthy" }, now), true);
  assert.equal(hd.serviceNeedsAttention({ overdue_maintenance: 1, health_status: "healthy" }, now), true);
  assert.equal(hd.serviceNeedsAttention({
    health_status: "healthy",
    domain_expires_at: "2026-12-25T00:00:00.000Z"
  }, now), true);
  assert.equal(hd.serviceNeedsAttention({
    health_status: "healthy",
    domain_expires_at: "2027-06-01T00:00:00.000Z",
    ssl_expires_at: "2027-06-01T00:00:00.000Z"
  }, now), false);
  assert.deepEqual(hd.listServicesArgs("lead_site", true), { p_service_type: "lead_site", p_needs_attention: true });
  assert.deepEqual(hd.listServicesArgs("", false), { p_service_type: null, p_needs_attention: false });
  assert.equal(hd.lastReleaseLabel({
    last_release_at: "2026-12-15T14:30:00.000Z",
    last_release_env: "production",
    last_release_status: "verified"
  }), "16 Dec 2026, 12:30 am, Production, Verified");
  assert.equal(hd.lastReleaseLabel({}), "None");
  assert.equal(hd.serviceRollup({ open_tickets: 1, open_work_items: 0, active_handoffs: 2, pending_approvals: 1, overdue_maintenance: 0 }), "1 open ticket, 0 open work items, 2 active bot handoffs, 1 pending approval, 0 overdue maintenance items");
  assert.equal(hd.expiryPhrase("2026-12-20T14:00:00.000Z", 14, now), "21 Dec 2026, 12:00 am (due soon)");
  assert.equal(hd.expiryPhrase("2026-12-01T00:00:00.000Z", 14, now).includes("(expired)"), true);
  assert.equal(hd.healthClass("degraded"), "b-degraded");
  assert.equal(hd.healthClass("nope"), "b-unknown");
  assert.equal(hd.statusLabel("waiting_review"), "Waiting review");
  assert.equal(hd.statusLabel("rolled_back"), "Rolled back");
});

test("health check, work item, release and maintenance arguments", () => {
  const health = hd.validateHealth({
    healthStatus: "degraded",
    httpStatus: "503",
    responseMs: "1200",
    sslExpiresAt: "2026-12-20T09:30",
    notes: "Staging is slow."
  });
  assert.equal(health.ok, true);
  assert.equal(health.sslExpiresAt, "2026-12-19T23:30:00.000Z");
  assert.deepEqual(hd.recordHealthArgs("svc-1", health), {
    p_service_id: "svc-1",
    p_health_status: "degraded",
    p_http_status: 503,
    p_response_ms: 1200,
    p_ssl_expires_at: "2026-12-19T23:30:00.000Z",
    p_domain_expires_at: null,
    p_notes: "Staging is slow."
  });
  assert.equal(hd.validateHealth({ healthStatus: "fine", notes: "x".repeat(2001) }).ok, false);
  assert.equal(hd.validateHealth({ healthStatus: "down", httpStatus: "99" }).ok, false);

  const created = hd.validateWorkItem({
    serviceId: "svc-1",
    kind: "bug",
    title: " Fix the sign in email ",
    description: "The email never arrives.",
    priority: "high",
    assignedTo: "staff-agent",
    dueAt: "2026-12-22T09:00",
    ticketId: "t1",
    checklist: [{ id: "c1", text: "Confirm the reset email", done: false }]
  });
  assert.equal(created.ok, true);
  assert.equal(created.dueAt, "2026-12-21T23:00:00.000Z");
  assert.deepEqual(hd.createWorkItemArgs(created), {
    p_service_id: "svc-1",
    p_kind: "bug",
    p_title: "Fix the sign in email",
    p_description: "The email never arrives.",
    p_priority: "high",
    p_assigned_to: "staff-agent",
    p_due_at: "2026-12-21T23:00:00.000Z",
    p_checklist: [{ id: "c1", text: "Confirm the reset email", done: false }],
    p_ticket_id: "t1"
  });
  assert.equal(hd.validateWorkItem({ serviceId: "", kind: "bug", title: "", priority: "normal" }).ok, false);
  assert.equal(hd.validateWorkItem({ serviceId: "svc-1", kind: "task", title: "x", priority: "normal" }).ok, false);
  assert.equal(hd.validateWorkItem({ serviceId: "svc-1", kind: "bug", title: "x".repeat(301), priority: "normal" }).ok, false);
  const updated = hd.updateWorkItemArgs({
    id: "w1",
    status: "in_progress",
    clearAssignee: true,
    checklist: [{ id: "c1", text: "Confirm the reset email", done: true }]
  });
  assert.equal(updated.p_clear_assignee, true);
  assert.equal(updated.p_status, "in_progress");
  assert.equal(updated.p_checklist[0].done, true);
  assert.deepEqual(hd.listWorkItemsArgs({ serviceId: "svc-1", status: "backlog", kind: "bug", assignedTo: "staff-agent" }), {
    p_service_id: "svc-1",
    p_status: "backlog",
    p_assigned_to: "staff-agent",
    p_kind: "bug"
  });
  assert.deepEqual(hd.filterWorkItems([
    { id: "w1", service_id: "svc-1", status: "backlog", kind: "bug", assigned_to: "staff-agent" },
    { id: "w2", service_id: "svc-2", status: "done", kind: "feature", assigned_to: "staff-owner" }
  ], { serviceId: "svc-1", kind: "bug" }).map((row) => row.id), ["w1"]);

  const original = [{ id: "c1", text: "Confirm the reset email", done: false }];
  const added = hd.addChecklistItem(original, " Check staging ");
  assert.equal(original.length, 1);
  assert.equal(added.ok, true);
  assert.equal(added.items[1].done, false);
  assert.equal(added.items[1].text, "Check staging");
  const toggled = hd.toggleChecklistItem(added.items, "c1");
  assert.equal(added.items[0].done, false);
  assert.equal(toggled[0].done, true);
  assert.equal(hd.addChecklistItem([], "  ").ok, false);
  assert.equal(hd.validateComment("  ").ok, false);
  assert.equal(hd.validateComment("x".repeat(4001)).ok, false);
  assert.deepEqual(hd.addCommentArgs("w1", "Checked on staging."), { p_work_item_id: "w1", p_body: "Checked on staging." });

  const release = hd.validateRelease({
    serviceId: "svc-1",
    environment: "production",
    status: "deployed",
    prUrl: "https://github.com/raf-sketch/help-desk-site/pull/12",
    commitSha: "abc123",
    deployUrl: "https://arkehelp.com",
    releaseNotes: "Sign in copy.",
    rollbackNote: "Redeploy the previous build.",
    verificationChecklist: [{ id: "v1", text: "Open the sign in page", done: false }]
  });
  assert.equal(release.ok, true);
  assert.equal(hd.createReleaseArgs(release).p_pr_url, "https://github.com/raf-sketch/help-desk-site/pull/12");
  assert.equal(hd.validateRelease({ serviceId: "svc-1", environment: "production", status: "planned", prUrl: "http://example.com" }).ok, false);
  assert.equal(hd.validateRelease({ serviceId: "svc-1", environment: "local", status: "planned" }).ok, false);
  assert.equal(hd.updateReleaseArgs({ id: "r1", status: "verified", rollbackNote: "Kept." }).p_status, "verified");
  assert.deepEqual(hd.listReleasesArgs({ serviceId: "svc-1", environment: "staging" }), { p_service_id: "svc-1", p_environment: "staging" });

  const template = hd.validateMaintenance({
    serviceId: "svc-1",
    title: "Weekly SSL check",
    cadence: "weekly",
    ownerBot: "Server Desk",
    nextDueAt: "2026-12-22T09:00",
    checklist: [{ id: "m1", text: "Read the certificate date", done: false }],
    enabled: true
  });
  assert.equal(template.ok, true);
  assert.equal(hd.upsertMaintenanceArgs(template).p_owner_bot, "Server Desk");
  assert.equal(hd.upsertMaintenanceArgs(template).p_cadence, "weekly");
  assert.equal(hd.validateMaintenance({ serviceId: "svc-1", title: "x", cadence: "daily", ownerBot: "Server Desk", nextDueAt: "2026-12-22T09:00" }).ok, false);
  assert.equal(hd.validateMaintenance({ serviceId: "svc-1", title: "x", cadence: "monthly", ownerBot: "Not A Bot", nextDueAt: "2026-12-22T09:00" }).ok, false);
  assert.equal(hd.maintenanceResultLabel(1), "Created 1 maintenance work item.");
  assert.equal(hd.maintenanceResultLabel(2), "Created 2 maintenance work items.");
  assert.equal(hd.maintenanceResultLabel(0), "Created 0 maintenance work items.");
});

test("private attachments reject the wrong type, size and path", () => {
  const ok = hd.validateAttachment({ name: "notes.txt", type: "text/plain", size: 12 }, { workItemId: "w1" });
  assert.equal(ok.ok, true);
  assert.equal(ok.path, "work-items/w1/notes.txt");
  assert.equal(ok.ticketId, null);
  assert.deepEqual(hd.registerAttachmentArgs(ok), {
    p_storage_path: "work-items/w1/notes.txt",
    p_file_name: "notes.txt",
    p_mime_type: "text/plain",
    p_size_bytes: 12,
    p_ticket_id: null,
    p_work_item_id: "w1"
  });
  assert.equal(hd.validateAttachment({ name: "shot.png", type: "image/png", size: hd.ATTACHMENT_MAX }, { ticketId: "t1" }).path, "tickets/t1/shot.png");
  assert.equal(hd.validateAttachment({ name: "notes.zip", type: "application/zip", size: 12 }, { ticketId: "t1" }).error, "This file type is not allowed.");
  assert.equal(hd.validateAttachment({ name: "big.txt", type: "text/plain", size: hd.ATTACHMENT_MAX + 1 }, { ticketId: "t1" }).error, "File must be 10 MB or smaller.");
  assert.equal(hd.validateAttachment({ name: "empty.txt", type: "text/plain", size: 0 }, { ticketId: "t1" }).ok, false);
  assert.equal(hd.validateAttachment({ name: "..", type: "text/plain", size: 4 }, { ticketId: "t1" }).ok, false);
  assert.equal(hd.validateAttachment({ name: "notes.txt", type: "text/plain", size: 4 }, { ticketId: "../t1" }).ok, false);
  assert.equal(hd.validateAttachment({ name: "notes.txt", type: "text/plain", size: 4 }, { ticketId: "t1", workItemId: "w1" }).ok, false);
  assert.equal(hd.validateAttachment({ name: "my notes.txt", type: "text/csv", size: 4 }, { workItemId: "w1" }).fileName, "my-notes.txt");
  assert.deepEqual(hd.listAttachmentsArgs({ ticketId: "t1" }), { p_ticket_id: "t1", p_work_item_id: null });
  assert.equal(hd.httpsUrl("http://example.com/file"), "");
  assert.equal(hd.httpsUrl("https://example.com/file"), "https://example.com/file");
});

test("work item handoffs keep result links, progress and chaining", () => {
  const check = hd.validateHandoff({ bot: "Repo Desk", ask: "Open a pull request for the sign in copy." });
  assert.equal(check.ok, true);
  const step = hd.validateStep("2");
  assert.equal(step.ok, true);
  assert.equal(hd.validateStep("0").ok, false);
  assert.equal(hd.validateStep("21").ok, false);
  assert.deepEqual(hd.createWorkItemHandoffArgs({
    workItemId: "w1",
    bot: check.bot,
    ask: check.ask,
    priority: true,
    destructive: false,
    parentHandoffId: "h1",
    stepOrder: step.value
  }), {
    p_work_item_id: "w1",
    p_bot: "Repo Desk",
    p_ask: "Open a pull request for the sign in copy.",
    p_priority: true,
    p_destructive: false,
    p_parent_handoff_id: "h1",
    p_step_order: 2
  });
  const view = hd.handoffItems([{
    id: "h-work",
    work_item_id: "w1",
    work_item_title: "Refresh the sign in copy",
    service_id: "svc-1",
    service_name: "Aliquot",
    bot: "Repo Desk",
    status: "in_progress",
    ask: "Open a pull request.",
    progress_note: "Branch is ready.",
    parent_handoff_id: "h1",
    step_order: 2,
    result_links: {
      pr_url: "https://github.com/raf-sketch/help-desk-site/pull/12",
      deploy_url: "https://arkehelp.com",
      lovable_url: "https://lovable.dev/projects/abc",
      cloudflare_url: "https://dash.cloudflare.com/example",
      evidence_paths: ["https://example.com/evidence.txt", "http://evil.example/nope"],
      bad: "http://evil.example/secret"
    }
  }])[0];
  assert.equal(view.workItemId, "w1");
  assert.equal(view.progressNote, "Branch is ready.");
  assert.equal(view.parentHandoffId, "h1");
  assert.equal(view.stepOrder, 2);
  assert.equal(hd.handoffTargetLabel(view), "Work item: Refresh the sign in copy");
  assert.deepEqual(hd.resultLinkItems(view.resultLinks).map((link) => link.label), ["Pull request", "Deploy", "Lovable", "Cloudflare", "Evidence"]);
  assert.equal(hd.resultLinkItems(view.resultLinks).some((link) => link.href.indexOf("http://") === 0), false);
  assert.equal(hd.handoffTargetLabel({ ticketNumber: "HD-ALI-001" }), "Ticket: HD-ALI-001");
  assert.equal(hd.handoffItems([{ id: "h", progress_note: null, bot_note: null }])[0].progressNote, "");
  const load = hd.workloadRows([{
    staff_id: "staff-owner",
    email: "owner@example.com",
    role: "owner",
    open_tickets: "2",
    overdue_tickets: 1,
    open_work_items: 3,
    overdue_work_items: 0
  }]);
  assert.deepEqual(load, [{
    staffId: "staff-owner",
    email: "owner@example.com",
    role: "owner",
    openTickets: 2,
    overdueTickets: 1,
    openWorkItems: 3,
    overdueWorkItems: 0
  }]);
  const copy = [
    hd.serviceRollup({}),
    hd.maintenanceResultLabel(2),
    hd.validateAttachment({ name: "x", type: "text/plain", size: 1 }, {}).error,
    "Needs attention"
  ].join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
});

test("expiry badges are amber under 30 days, red under 7 days, and expired", () => {
  const now = Date.parse("2026-12-18T00:00:00.000Z");
  const expired = hd.expiryBadge("2026-12-17T23:00:00.000Z", now);
  assert.equal(expired.tone, "red");
  assert.equal(expired.label, "Expired");
  const six = hd.expiryBadge(new Date(now + 6 * hd.DAY).toISOString(), now);
  assert.equal(six.tone, "red");
  assert.equal(six.days, 6);
  const justUnderSeven = hd.expiryBadge(new Date(now + 7 * hd.DAY - 1).toISOString(), now);
  assert.equal(justUnderSeven.tone, "red");
  const seven = hd.expiryBadge(new Date(now + 7 * hd.DAY).toISOString(), now);
  assert.equal(seven.tone, "amber");
  assert.equal(seven.days, 7);
  const twentyNine = hd.expiryBadge(new Date(now + 29 * hd.DAY).toISOString(), now);
  assert.equal(twentyNine.tone, "amber");
  const thirty = hd.expiryBadge(new Date(now + 30 * hd.DAY).toISOString(), now);
  assert.equal(thirty.tone, "ok");
  assert.equal(thirty.days, 30);
  assert.equal(hd.expiryBadge(null, now), null);
  assert.equal(hd.expiryBadge("nope", now), null);
  const labels = [expired.label, six.label, seven.label, thirty.label].join(" ");
  assert.equal(labels.includes("\u2014"), false);
  assert.equal(labels.includes("\u2013"), false);
});

test("attachment storage paths use a unique prefix and keep the clean file name", () => {
  const first = hd.uniqueAttachmentPath({ fileName: "notes.txt", workItemId: "w1" }, 1700000000000, "ab12cd34");
  const second = hd.uniqueAttachmentPath({ fileName: "notes.txt", workItemId: "w1" }, 1700000000001, "ef56ab78");
  assert.equal(first, "work-items/w1/1700000000000-ab12cd34-notes.txt");
  assert.equal(second, "work-items/w1/1700000000001-ef56ab78-notes.txt");
  assert.notEqual(first, second);
  assert.equal(hd.uniqueAttachmentPath({ fileName: "shot.png", ticketId: "t1" }, 42, "aa11"), "tickets/t1/42-aa11-shot.png");
  assert.equal(hd.uniqueAttachmentPath({ name: "my notes.txt", workItemId: "w1" }, 42, "aa11"), "work-items/w1/42-aa11-my-notes.txt");
  assert.equal(hd.uniqueAttachmentPath({ fileName: "notes.txt" }, 42, "aa11"), "");
  assert.equal(hd.uniqueAttachmentPath({ fileName: "notes.txt", ticketId: "t1", workItemId: "w1" }, 42, "aa11"), "");
  const registered = hd.registerAttachmentArgs({
    path: first,
    fileName: "notes.txt",
    mime: "text/plain",
    size: 12,
    workItemId: "w1"
  });
  assert.equal(registered.p_storage_path, first);
  assert.equal(registered.p_file_name, "notes.txt");
});

test("rpc error codes map to plain Australian English", () => {
  assert.equal(hd.rpcErrorMessage({ message: "forbidden", code: "42501" }), "You do not have permission to do that.");
  assert.equal(hd.rpcErrorMessage({ message: "not_proposed" }), "This handoff is not waiting for a decision.");
  assert.equal(hd.rpcErrorMessage({ code: "22023", message: "invalid_assignee" }), "Choose an active staff member.");
  assert.equal(hd.rpcErrorMessage("invalid_transition"), "That status change is not allowed.");
  assert.equal(hd.rpcErrorMessage({ message: "target_closed" }), "That ticket or work item is already closed.");
  assert.equal(hd.rpcErrorMessage({ message: "last_owner" }), "You need to keep at least one active owner.");
  assert.equal(hd.rpcErrorMessage({ message: "cannot_deactivate_self" }), "You cannot disable your own access.");
  assert.equal(hd.rpcErrorMessage({ message: "something else" }), "");
  assert.equal(hd.rpcErrorMessage(null), "");
  const copy = Object.keys(hd.RPC_ERRORS).map((key) => hd.RPC_ERRORS[key]).join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
});

test("project progress formatting and project arguments", () => {
  assert.equal(hd.formatProjectProgress({ percent_complete: 25 }), "25% complete");
  assert.equal(hd.formatProjectProgress({ percent_complete: "0" }), "0% complete");
  assert.equal(hd.formatProjectProgress(null), "0% complete");
  assert.equal(hd.formatProjectCounts({ open_items: 2, blocked_items: 1, overdue_items: 0 }), "2 open, 1 blocked, 0 overdue");
  assert.equal(hd.statusLabel("on_hold"), "On hold");
  const project = hd.validateProject({
    name: " Sign in refresh ",
    serviceId: "svc-1",
    summary: "Refresh the journey.",
    status: "active",
    ownerId: "staff-owner",
    targetDate: "2026-12-31"
  });
  assert.equal(project.ok, true);
  assert.equal(project.name, "Sign in refresh");
  assert.deepEqual(hd.createProjectArgs(project), {
    p_name: "Sign in refresh",
    p_service_id: "svc-1",
    p_summary: "Refresh the journey.",
    p_status: "active",
    p_owner_id: "staff-owner",
    p_target_date: "2026-12-31"
  });
  assert.equal(hd.validateProject({ name: "", status: "active" }).ok, false);
  assert.equal(hd.validateProject({ name: "x", status: "later" }).ok, false);
  assert.equal(hd.updateProjectArgs({ id: "p1", name: "Renamed", clearOwner: true, clearTargetDate: true }).p_clear_owner, true);
  assert.deepEqual(hd.listProjectsArgs("svc-1", "active"), { p_service_id: "svc-1", p_status: "active" });
  assert.equal(hd.createWorkItemArgs({ serviceId: "svc-1", kind: "bug", title: "Fix it", projectId: "p1" }).p_project_id, "p1");
  assert.equal("p_project_id" in hd.createWorkItemArgs({ serviceId: "svc-1", kind: "bug", title: "Fix it" }), false);
  assert.equal(hd.updateWorkItemArgs({ id: "w1", projectId: "p1" }).p_project_id, "p1");
  assert.equal(hd.updateWorkItemArgs({ id: "w1", clearProject: true }).p_clear_project, true);
});

test("search pagination clamps the window and builds rpc arguments", () => {
  assert.deepEqual(hd.pageWindow(120, 50, 0), {
    from: 1, to: 50, total: 120, limit: 50, offset: 0, label: "Showing 1-50 of 120", hasPrev: false, hasNext: true
  });
  assert.deepEqual(hd.pageWindow(55, 50, 50), {
    from: 51, to: 55, total: 55, limit: 50, offset: 50, label: "Showing 51-55 of 55", hasPrev: true, hasNext: false
  });
  assert.equal(hd.pageWindow(0, 50, 0).label, "Showing 0 of 0");
  assert.equal(hd.pageWindow(10, 500, -4).limit, 100);
  assert.equal(hd.pageWindow(10, 500, -4).offset, 0);
  assert.equal(hd.clampLimit(0, 50), 1);
  assert.deepEqual(hd.searchTicketsArgs({ query: " sign ", status: "", siteId: "", assignedTo: "staff-owner", overdueOnly: true, limit: 50, offset: 50 }), {
    p_query: "sign",
    p_status: null,
    p_site_id: null,
    p_assigned_to: "staff-owner",
    p_overdue_only: true,
    p_limit: 50,
    p_offset: 50
  });
  assert.deepEqual(hd.searchWorkItemsArgs({ query: "email", serviceId: "svc-1", projectId: "p1", status: "backlog", kind: "bug", limit: 25, offset: 0 }), {
    p_query: "email",
    p_service_id: "svc-1",
    p_project_id: "p1",
    p_status: "backlog",
    p_assigned_to: null,
    p_kind: "bug",
    p_limit: 25,
    p_offset: 0
  });
  assert.equal(hd.liveLabel("viewer"), "Auto-refreshing");
  assert.equal(hd.liveLabel("owner"), "Live");
  assert.equal(hd.canSeeInternalNotes("viewer"), false);
  assert.equal(hd.canSeeInternalNotes("agent"), true);
  assert.equal(hd.needsCloseWarning("ticket", "closed", 2), true);
  assert.equal(hd.needsCloseWarning("ticket", "open", 2), false);
  assert.equal(hd.needsCloseWarning("work", "done", 1), true);
  assert.equal(hd.needsCloseWarning("work", "done", 0), false);
  assert.equal(hd.HANDOFF_CLOSE_TICKET.includes("\u2014"), false);
  assert.equal(hd.DESTRUCTIVE_CONFIRM, "This does not authorise the action; Raf confirms in the bot chat");
  assert.equal(hd.handoffEventItems([{ id: "e1", event_type: "proposed", note: "Secret", bot: "Aliquot Ops", created_at: "2026-12-18T00:00:00.000Z" }], "viewer")[0].note, "");
  assert.equal(hd.handoffEventItems([{ id: "e1", event_type: "proposed", note: "Secret" }], "owner")[0].note, "Secret");
  assert.deepEqual(hd.listHealthChecksArgs("svc-1", 20), { p_service_id: "svc-1", p_limit: 20 });
  assert.equal(hd.listHealthChecksArgs("svc-1", 500).p_limit, 100);
  assert.deepEqual(hd.updateStaffArgs({ staffId: "staff-agent", notifyOnNewTicket: true, active: false }), {
    p_staff_id: "staff-agent",
    p_active: false,
    p_notify_on_new_ticket: true
  });
  assert.deepEqual(hd.updateStaffArgs({ staffId: "staff-owner", notifyOnAssignment: false }), {
    p_staff_id: "staff-owner",
    p_notify_on_assignment: false
  });
  assert.equal(hd.monitoringPaused({ monitoring_paused: true }), true);
  assert.equal(hd.monitoringPaused({ monitoring_paused: false }), false);
  assert.equal(hd.monitoringPaused({}), false);
  assert.equal(hd.sentryPillText({ sentry_project_slug: "arke-help" }), "Sentry: arke-help");
  assert.equal(hd.sentryPillText({ sentry_project_slug: "<img src=x onerror=window.__xss=1>" }), "Sentry: <img src=x onerror=window.__xss=1>");
  assert.equal(hd.sentryPillText({ sentry_project_slug: null }), "");
  assert.equal(hd.sentryPillText({}), "");
  const cleared = hd.validateServiceEditor({
    id: "svc-bot",
    code: "arkebot",
    name: "Arke Bot",
    serviceType: "arke_product",
    ownerBot: "Arke Bot",
    monitoringPaused: true,
    sentryProjectSlug: "  ",
    previousSentrySlug: "arke-bot",
    active: true
  });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.code, "ARKEBOT");
  assert.equal(cleared.clearSentryProjectSlug, true);
  assert.equal(cleared.sentryProjectSlug, null);
  assert.deepEqual(hd.upsertServiceArgs(cleared), {
    p_id: "svc-bot",
    p_code: "ARKEBOT",
    p_name: "Arke Bot",
    p_service_type: "arke_product",
    p_owner_bot: "Arke Bot",
    p_active: true,
    p_monitoring_paused: true,
    p_sentry_project_slug: null,
    p_clear_sentry_project_slug: true,
    p_live_url: null,
    p_staging_url: null,
    p_repo_url: null,
    p_dns_host: "",
    p_supabase_project_ref: "",
    p_notes: "",
    p_is_healthcare: false,
    p_attachments_enabled: true
  });
  const renamed = hd.validateServiceEditor({
    id: "svc-help",
    code: "ARKEHELP",
    name: "Arke Online Support",
    serviceType: "arke_product",
    ownerBot: "Help Desk",
    monitoringPaused: false,
    sentryProjectSlug: "ARKE-HELP",
    previousSentrySlug: ""
  });
  assert.equal(renamed.ok, true);
  assert.equal(renamed.sentryProjectSlug, "arke-help");
  assert.equal(renamed.clearSentryProjectSlug, false);
  assert.equal(hd.upsertServiceArgs(renamed).p_clear_sentry_project_slug, false);
  assert.equal(hd.upsertServiceArgs(renamed).p_sentry_project_slug, "arke-help");
  assert.equal(hd.upsertServiceArgs(renamed).p_monitoring_paused, false);
  const invalid = hd.validateServiceEditor({
    id: "svc-help",
    code: "ARKEHELP",
    name: "Arke Online Support",
    serviceType: "arke_product",
    ownerBot: "Help Desk",
    sentryProjectSlug: "Not A Slug"
  });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errors[0], "Sentry project slug must be lowercase letters, numbers and hyphens.");
  assert.equal(hd.serviceSaveError({ message: "duplicate_slug", code: "23505" }), "That Sentry project slug is already used by another service.");
  assert.equal(hd.serviceSaveError({ message: 'duplicate key value violates unique constraint "services_sentry_project_slug_uidx"', code: "23505" }), "That Sentry project slug is already used by another service.");
  assert.equal(hd.serviceSaveError({ message: 'new row violates check constraint "services_sentry_project_slug_check"', code: "23514" }), "Sentry project slug must be lowercase letters, numbers and hyphens.");
  assert.equal(hd.serviceSaveError({ message: "duplicate_code", code: "23505" }), "That service code is already used.");
  assert.equal(hd.serviceDetailArgs("svc-bot").p_service_id, "svc-bot");
});

test("google sign-in intent strips signin=google and blocks repeat or error loops", () => {
  const first = hd.googleSignInIntent({ search: "?signin=google", hash: "", hasSession: false, alreadyStarted: false });
  assert.equal(first.strip, true);
  assert.equal(first.search, "");
  assert.equal(first.hash, "");
  assert.equal(first.authError, false);
  assert.equal(first.startOAuth, true);
  assert.equal(hd.googleSignInHref("/admin/", "?signin=google", ""), "/admin/");

  const repeat = hd.googleSignInIntent({ search: "?signin=google", hash: "", hasSession: false, alreadyStarted: true });
  assert.equal(repeat.strip, true);
  assert.equal(repeat.startOAuth, false);

  const session = hd.googleSignInIntent({
    search: "?foo=1&signin=google&bar=two+words",
    hash: "#ticket",
    hasSession: true,
    alreadyStarted: false
  });
  assert.equal(session.startOAuth, false);
  assert.equal(session.strip, true);
  assert.equal(session.authError, false);
  assert.equal(session.search, "?foo=1&bar=two+words");
  assert.equal(session.hash, "#ticket");
  assert.equal(hd.googleSignInHref("/admin/", "?foo=1&signin=google&bar=two+words", "#ticket"), "/admin/?foo=1&bar=two+words#ticket");

  const denied = hd.googleSignInIntent({ search: "?signin=google&error=access_denied", hash: "", hasSession: false, alreadyStarted: false });
  assert.equal(denied.startOAuth, false);
  assert.equal(denied.authError, true);
  assert.equal(denied.strip, true);
  assert.equal(denied.search, "?error=access_denied");
  assert.equal(hd.googleSignInHref("/admin/", "?signin=google&error=access_denied", ""), "/admin/?error=access_denied");

  const described = hd.googleSignInIntent({
    search: "?signin=google",
    hash: "#error_description=User+denied",
    hasSession: false,
    alreadyStarted: false
  });
  assert.equal(described.startOAuth, false);
  assert.equal(described.authError, true);
  assert.equal(described.search, "");
  assert.equal(described.hash, "#error_description=User+denied");

  const hashError = hd.googleSignInIntent({
    search: "?signin=google",
    hash: "#error=access_denied&error_description=no",
    hasSession: false,
    alreadyStarted: false
  });
  assert.equal(hashError.startOAuth, false);
  assert.equal(hashError.authError, true);
  assert.equal(hd.googleSignInHref("/admin/", "?signin=google", "#error=access_denied&error_description=no"), "/admin/#error=access_denied&error_description=no");

  const plain = hd.googleSignInIntent({ search: "?ticket=abc", hash: "", hasSession: false, alreadyStarted: false });
  assert.equal(plain.strip, false);
  assert.equal(plain.startOAuth, false);
  assert.equal(plain.search, "?ticket=abc");

  const other = hd.googleSignInIntent({ search: "?signin=email", hash: "", hasSession: false, alreadyStarted: false });
  assert.equal(other.strip, false);
  assert.equal(other.startOAuth, false);
  assert.equal(other.search, "?signin=email");

  const both = hd.googleSignInIntent({ search: "signin=google&signin=google", hash: "", hasSession: false, alreadyStarted: false });
  assert.equal(both.strip, true);
  assert.equal(both.search, "");
  assert.equal(both.startOAuth, true);

  const missing = hd.googleSignInIntent(null);
  assert.equal(missing.strip, false);
  assert.equal(missing.startOAuth, false);
  assert.equal(missing.authError, false);
  assert.equal(missing.search, "");
  assert.equal(hd.googleSignInHref("/admin/", "", ""), "/admin/");

  assert.equal(hd.GOOGLE_SIGNIN_ERROR, "Could not start Google sign in. Please try again.");
  assert.equal(hd.GOOGLE_SIGNIN_ERROR.includes("\u2014"), false);
  assert.equal(hd.GOOGLE_SIGNIN_ERROR.includes("\u2013"), false);
});

test("my jobs filters and sorts assigned work, tickets and owned projects", () => {
  const day = hd.DAY;
  const workItems = [
    { id: "normal", title: "Write the release note", assigned_to: "staff-owner", status: "backlog", priority: "normal", due_at: new Date(NOW + day).toISOString() },
    { id: "urgent", title: "Raise the urgent fix", assigned_to: "staff-owner", status: "in_progress", priority: "urgent" },
    { id: "overdue-low", title: "Clear the low overdue item", assigned_to: "staff-owner", status: "backlog", priority: "low", due_at: new Date(NOW - day).toISOString() },
    { id: "overdue-urgent", title: "Fix the overdue checkout", assigned_to: "staff-owner", status: "in_progress", priority: "urgent", due_at: new Date(NOW - 2 * day).toISOString() },
    { id: "done", title: "Ship the done task", assigned_to: "staff-owner", status: "done", priority: "urgent", due_at: new Date(NOW - day).toISOString() },
    { id: "other", title: "Review the agent queue", assigned_to: "staff-agent", status: "in_progress", priority: "urgent", due_at: new Date(NOW - day).toISOString() },
    { id: "none", title: "Triage the contact form", assigned_to: null, status: "backlog", priority: "urgent", due_at: new Date(NOW - day).toISOString() }
  ];
  const tickets = [
    { id: "t-new", number: "HD-NEW", assigned_to: "staff-owner", status: "new", created_at: new Date(NOW - 2 * day).toISOString() },
    { id: "t-over", number: "HD-OVER", assigned_to: "staff-owner", status: "open", created_at: new Date(NOW - 2 * day).toISOString() },
    { id: "t-closed", number: "HD-CLOSED", assigned_to: "staff-owner", status: "closed", created_at: new Date(NOW - 3 * day).toISOString() },
    { id: "t-agent", number: "HD-AGENT", assigned_to: "staff-agent", status: "open", created_at: new Date(NOW - 2 * day).toISOString() },
    { id: "t-free", number: "HD-FREE", assigned_to: null, status: "open", created_at: new Date(NOW - 2 * day).toISOString() }
  ];
  const projects = [
    { id: "p-active", name: "B", owner_id: "staff-owner", status: "active", overdue_items: 0 },
    { id: "p-late", name: "A", owner_id: "staff-owner", status: "active", overdue_items: 2, target_date: "2026-12-20" },
    { id: "p-done", name: "C", owner_id: "staff-owner", status: "done", overdue_items: 3 },
    { id: "p-agent", name: "D", owner_id: "staff-agent", status: "active", overdue_items: 1 },
    { id: "p-free", name: "E", owner_id: null, status: "planned", overdue_items: 0 }
  ];
  const source = { now: NOW, workItems, tickets, projects };
  const mine = hd.filterMyJobs(Object.assign({ personId: "staff-owner", unassigned: false }, source));
  assert.deepEqual(mine.workItems.map((row) => row.id), ["overdue-urgent", "overdue-low", "urgent", "normal", "done"]);
  assert.deepEqual(mine.tickets.map((row) => row.id), ["t-over", "t-new", "t-closed"]);
  assert.deepEqual(mine.projects.map((row) => row.id), ["p-late", "p-active", "p-done"]);
  assert.equal(hd.jobIsOverdue(mine.workItems[0], "work", NOW), true);
  assert.equal(hd.isOverdueWorkItem(mine.workItems[4], NOW), false);
  assert.equal(hd.jobIsOverdue(mine.tickets[0], "ticket", NOW), true);

  const agent = hd.filterMyJobs(Object.assign({ personId: "staff-agent" }, source));
  assert.deepEqual(agent.workItems.map((row) => row.id), ["other"]);
  assert.deepEqual(agent.tickets.map((row) => row.id), ["t-agent"]);
  assert.deepEqual(agent.projects.map((row) => row.id), ["p-agent"]);

  const free = hd.filterMyJobs(Object.assign({ personId: "", unassigned: true }, source));
  assert.deepEqual(free.workItems.map((row) => row.id), ["none"]);
  assert.deepEqual(free.tickets.map((row) => row.id), ["t-free"]);
  assert.deepEqual(free.projects.map((row) => row.id), ["p-free"]);

  assert.deepEqual(hd.myJobsQuery("unassigned", ME), { personId: "", unassigned: true });
  assert.deepEqual(hd.myJobsQuery("", ME), { personId: "staff-owner", unassigned: false });
  assert.deepEqual(hd.myJobsQuery("staff-agent", ME), { personId: "staff-agent", unassigned: false });
  assert.deepEqual(hd.assigneeQuery("me", ME), { assignedTo: "staff-owner", unassignedOnly: false });
  assert.deepEqual(hd.assigneeQuery("unassigned", ME), { assignedTo: null, unassignedOnly: true });
  assert.deepEqual(hd.assigneeQuery("staff-agent", ME), { assignedTo: "staff-agent", unassignedOnly: false });
  assert.equal(hd.assignedPillText({ assigned_to: null }, []), "Unassigned");
  assert.equal(hd.assignedPillText({ assigned_to: "staff-agent", assigned_to_email: "agent@example.com" }, []), "Assigned: agent@example.com");
  assert.equal(hd.ownerPillText({ owner_id: null }), "No owner");
  assert.equal(hd.ownerPillText({ owner_id: "staff-owner", owner_name: "owner@example.com" }), "Owner: owner@example.com");
});

test("my jobs open count is the signed-in user's open work items and tickets", () => {
  const workItems = [
    { id: "open", assigned_to: "staff-owner", status: "in_progress" },
    { id: "blocked", assigned_to: "staff-owner", status: "blocked" },
    { id: "done", assigned_to: "staff-owner", status: "done" },
    { id: "cancelled", assigned_to: "staff-owner", status: "cancelled" },
    { id: "agent", assigned_to: "staff-agent", status: "backlog" },
    { id: "free", assigned_to: null, status: "backlog" }
  ];
  const tickets = [
    { id: "new", assigned_to: "staff-owner", status: "new" },
    { id: "open", assigned_to: "staff-owner", status: "open" },
    { id: "waiting", assigned_to: "staff-owner", status: "waiting" },
    { id: "resolved", assigned_to: "staff-owner", status: "resolved" },
    { id: "closed", assigned_to: "staff-owner", status: "closed" },
    { id: "agent", assigned_to: "staff-agent", status: "open" },
    { id: "free", assigned_to: null, status: "open" }
  ];
  assert.equal(hd.myJobsOpenCount({ staffId: "staff-owner", workItems, tickets }), 5);
  assert.equal(hd.myJobsOpenCount({ staffId: "staff-agent", workItems, tickets }), 2);
  assert.equal(hd.myJobsOpenCount({ staffId: "", workItems, tickets }), 0);
  assert.equal(hd.isOpenWorkItem({ status: "done" }), false);
  assert.equal(hd.isOpenTicket({ status: "resolved" }), false);
});

test("default tab, allowed tabs and fallbacks follow the staff role", () => {
  assert.equal(hd.defaultDashboardTab("owner"), "mission");
  assert.equal(hd.defaultDashboardTab("agent"), "jobs");
  assert.equal(hd.defaultDashboardTab("viewer"), "jobs");
  assert.deepEqual(hd.allowedDashboardTabs("owner"), ["mission", "jobs", "tickets", "work", "services", "reports", "checks", "sites_tenants", "incidents", "visual", "backups", "plans", "alerts", "clients", "projects", "releases", "chats", "approvals", "with_bot", "workload", "staff"]);
  assert.deepEqual(hd.allowedDashboardTabs("agent"), ["jobs", "tickets", "work", "services", "reports", "checks", "sites_tenants", "incidents", "visual", "backups", "alerts", "projects", "releases", "chats"]);
  assert.deepEqual(hd.allowedDashboardTabs("viewer"), ["jobs", "tickets", "work", "services", "reports", "checks", "sites_tenants", "incidents", "visual", "backups", "projects", "releases", "chats"]);
  assert.deepEqual(hd.hiddenDashboardTabs("owner"), []);
  assert.deepEqual(hd.hiddenDashboardTabs("agent"), ["mission", "clients", "plans", "workload", "approvals", "with_bot", "staff"]);
  assert.deepEqual(hd.hiddenDashboardTabs("viewer"), ["mission", "clients", "plans", "workload", "approvals", "with_bot", "staff", "alerts"]);
  assert.equal(hd.tabAllowed("owner", "mission"), true);
  assert.equal(hd.tabAllowed("agent", "mission"), false);
  assert.equal(hd.tabAllowed("viewer", "staff"), false);
  assert.equal(hd.resolveDashboardTab("owner", ""), "mission");
  assert.equal(hd.resolveDashboardTab("owner", "workload"), "workload");
  assert.equal(hd.resolveDashboardTab("agent", ""), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "mission"), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "workload"), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "approvals"), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "with_bot"), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "staff"), "jobs");
  assert.equal(hd.resolveDashboardTab("agent", "tickets"), "tickets");
  assert.equal(hd.resolveDashboardTab("viewer", "mission"), "jobs");
  assert.equal(hd.resolveDashboardTab("viewer", "services"), "services");
  assert.equal(hd.myJobsSubtitle("owner"), "Work assigned to one person. Owners can still see every service, ticket and project.");
  assert.equal(hd.myJobsSubtitle("agent"), "Tickets, work items and projects assigned to you. Related services and releases appear with those jobs.");
  assert.equal(hd.myJobsSubtitle("viewer"), hd.MY_JOBS_SCOPED_SUB);
  assert.equal(hd.myJobsSubtitle("agent").includes("Staff can still see every service, ticket and project."), false);
  assert.equal(hd.canAssignJobs("owner"), true);
  assert.equal(hd.canAssignJobs("agent"), false);
  assert.equal(hd.canManageCatalog("viewer"), false);
  const copy = [hd.MY_JOBS_OWNER_SUB, hd.MY_JOBS_SCOPED_SUB].join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
});

test("maintenance package labels, options and update arguments", () => {
  assert.equal(hd.maintenancePackageLabel("full_monitoring"), "Full Monitoring");
  assert.equal(hd.maintenancePackageLabel("uptime_only"), "Uptime Only");
  assert.equal(hd.maintenancePackageLabel("paused"), "Paused");
  assert.equal(hd.maintenancePackageLabel("client_managed"), "Client-Managed");
  assert.equal(hd.maintenancePackageLabel(""), "Full Monitoring");
  assert.deepEqual(hd.maintenancePackageOptions().map((row) => [row.value, row.label]), [
    ["full_monitoring", "Full Monitoring"],
    ["uptime_only", "Uptime Only"],
    ["paused", "Paused"],
    ["client_managed", "Client-Managed"]
  ]);
  assert.equal(hd.canEditServiceMaintenance("owner"), true);
  assert.equal(hd.canEditServiceMaintenance("agent"), true);
  assert.equal(hd.canEditServiceMaintenance("viewer"), false);
  const saved = hd.updateServiceMaintenanceArgs("svc-1", "uptime_only", "  Check the login path.  ");
  assert.equal(saved.ok, true);
  assert.deepEqual({
    p_service_id: saved.p_service_id,
    p_maintenance_package: saved.p_maintenance_package,
    p_maintenance_notes: saved.p_maintenance_notes
  }, {
    p_service_id: "svc-1",
    p_maintenance_package: "uptime_only",
    p_maintenance_notes: "Check the login path."
  });
  assert.equal(hd.updateServiceMaintenanceArgs("svc-1", "paused", "   ").p_maintenance_notes, null);
  const clamped = hd.updateServiceMaintenanceArgs("svc-1", "full_monitoring", "n".repeat(4001));
  assert.equal(clamped.ok, true);
  assert.equal(clamped.p_maintenance_notes.length, 4000);
  assert.equal(hd.updateServiceMaintenanceArgs("svc-1", "gold", "notes").ok, false);
  assert.equal(hd.updateServiceMaintenanceArgs("", "full_monitoring", "notes").ok, false);
  const labels = hd.maintenancePackageOptions().map((row) => row.label).join(" ");
  assert.equal(labels.includes("\u2014"), false);
  assert.equal(labels.includes("\u2013"), false);
});

test("buildServiceChecks covers packages, paused monitoring, missing links, SSL and templates", () => {
  const now = Date.parse("2026-12-22T02:00:00.000Z");
  const base = {
    id: "svc-1",
    live_url: "https://arkehelp.com",
    sentry_project_slug: "arke-help",
    monitoring_paused: false,
    active: true,
    health_status: "healthy",
    last_health_check_at: "2026-12-21T01:00:00.000Z",
    ssl_expires_at: "2027-01-21T02:00:00.000Z",
    maintenance_package: "full_monitoring"
  };
  const checks = [{
    checked_at: "2026-12-22T01:55:00.000Z",
    health_status: "degraded",
    http_status: 503,
    response_ms: 1800
  }, {
    checked_at: "2026-12-21T01:00:00.000Z",
    health_status: "healthy",
    http_status: 200,
    response_ms: 84
  }];
  const templates = [
    { id: "mt-1", service_id: "svc-1", title: "Weekly SSL check", cadence: "weekly", next_due_at: "2026-12-23T00:00:00.000Z", enabled: true },
    { id: "mt-2", service_id: "svc-1", title: "Disabled backup", cadence: "monthly", next_due_at: "2026-12-24T00:00:00.000Z", enabled: false },
    { id: "mt-3", service_id: "svc-2", title: "Other service", cadence: "quarterly", next_due_at: "2026-12-25T00:00:00.000Z", enabled: true },
    { id: "mt-4", service_id: "svc-1", title: "Fortnightly review", cadence: "fortnightly", next_due_at: "2026-12-29T00:00:00.000Z", enabled: true }
  ];

  ["full_monitoring", "uptime_only", "client_managed"].forEach((pkg) => {
    const rows = hd.buildServiceChecks(Object.assign({}, base, { maintenance_package: pkg }), checks, templates, now);
    assert.deepEqual(rows.map((row) => row.name), [
      "Uptime check",
      "Error tracking",
      "SSL certificate expiry",
      "Security & maintenance audit",
      "Daily off-site backup",
      "Weekly SSL check",
      "Fortnightly review"
    ]);
    assert.equal(rows[0].schedule, "Every 5 min");
    assert.equal(rows[0].state, "active");
    assert.equal(rows[0].whenAt, "2026-12-22T01:55:00.000Z");
    assert.equal(rows[0].status, "Degraded, HTTP 503, 1800 ms");
    assert.equal(rows[1].schedule, "Hourly (Mon-Fri)");
    assert.equal(rows[1].state, "active");
    assert.equal(rows[1].whenAt, null);
    assert.equal(rows[1].status, "Linked (arke-help)");
    assert.equal(rows[1].detail, "Linked (arke-help)");
    assert.equal(rows[2].schedule, "Daily");
    assert.equal(rows[2].state, "active");
    assert.equal(rows[2].whenAt, "2026-12-22T01:55:00.000Z");
    assert.equal(rows[2].status, "30 days remaining");
    assert.equal(rows[3].schedule, "Fortnightly (Tue)");
    assert.equal(rows[3].state, "active");
    assert.equal(rows[3].whenAt, null);
    assert.equal(rows[3].status, "Scheduled");
    assert.equal(rows[4].schedule, "Daily");
    assert.equal(rows[4].state, "not_configured");
    assert.equal(rows[4].status, "Not configured");
    assert.equal(rows[5].schedule, "Weekly");
    assert.equal(rows[5].whenAt, "2026-12-23T00:00:00.000Z");
    assert.equal(rows[6].schedule, "Fortnightly");
  });

  const pausedPkg = hd.buildServiceChecks(Object.assign({}, base, { maintenance_package: "paused" }), checks, templates, now);
  assert.equal(pausedPkg[0].state, "paused");
  assert.equal(pausedPkg[1].state, "paused");
  assert.equal(pausedPkg[1].status, "Linked (arke-help)");
  assert.equal(pausedPkg[2].state, "paused");
  assert.equal(pausedPkg[2].whenAt, "2026-12-22T01:55:00.000Z");
  assert.equal(pausedPkg[3].state, "paused");
  assert.equal(pausedPkg[3].status, "-");
  assert.equal(pausedPkg[4].state, "not_configured");
  assert.equal(pausedPkg[5].state, "active");

  const pausedMonitor = hd.buildServiceChecks(Object.assign({}, base, { monitoring_paused: true }), checks, [], now);
  assert.equal(pausedMonitor[0].state, "paused");
  assert.equal(pausedMonitor[1].state, "paused");
  assert.equal(pausedMonitor[2].state, "paused");
  assert.equal(pausedMonitor[3].state, "active");

  const missing = hd.buildServiceChecks(Object.assign({}, base, {
    live_url: "",
    sentry_project_slug: null,
    last_health_check_at: "2026-12-20T04:00:00.000Z"
  }), [], [], now);
  assert.equal(missing[0].state, "not_configured");
  assert.equal(missing[0].stateLabel, "Not configured");
  assert.equal(missing[0].whenAt, "2026-12-20T04:00:00.000Z");
  assert.equal(missing[1].state, "not_linked");
  assert.equal(missing[1].stateLabel, "Not linked");
  assert.equal(missing[1].status, "-");
  assert.equal(missing[2].state, "not_configured");
  assert.equal(missing[2].whenAt, null);

  const expired = hd.buildServiceChecks(Object.assign({}, base, { ssl_expires_at: "2026-12-21T00:00:00.000Z" }), [], [], now);
  assert.equal(expired[2].status, "Expired");
  assert.equal(expired[2].whenAt, "2026-12-21T01:00:00.000Z");
  const unknown = hd.buildServiceChecks(Object.assign({}, base, { ssl_expires_at: null }), [], [], now);
  assert.equal(unknown[2].status, "Unknown");
  const oneDay = hd.buildServiceChecks(Object.assign({}, base, { ssl_expires_at: "2026-12-23T02:00:00.000Z" }), [], [], now);
  assert.equal(oneDay[2].status, "1 day remaining");
  const inactive = hd.buildServiceChecks(Object.assign({}, base, { active: false }), [], [], now);
  assert.equal(inactive[3].state, "paused");
  assert.equal(inactive[3].status, "-");
  const fallback = hd.buildServiceChecks(base, [], [], now);
  assert.equal(fallback[0].status, "Healthy");
  assert.equal(fallback[0].whenAt, "2026-12-21T01:00:00.000Z");
  assert.equal(fallback[2].whenAt, "2026-12-21T01:00:00.000Z");
  assert.equal(hd.cadenceLabel("monthly"), "Monthly");
  assert.equal(hd.cadenceLabel("quarterly"), "Quarterly");
  const copy = hd.buildServiceChecks(base, checks, templates, now).map((row) => [row.name, row.schedule, row.stateLabel, row.status].join(" ")).join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
  assert.equal(fallback[4].name, "Daily off-site backup");
  assert.equal(fallback[4].state, "not_configured");
  assert.equal(fallback[4].status, "Not configured");
});

test("account status and subscription tier labels fall back when omitted", () => {
  assert.equal(hd.accountStatusLabel("active"), "Active");
  assert.equal(hd.accountStatusLabel("client_managed"), "Client-managed");
  assert.equal(hd.accountStatusLabel("paused"), "Paused");
  assert.equal(hd.accountStatusLabel(""), "");
  assert.equal(hd.accountStatusLabel(null), "");
  assert.equal(hd.accountStatusLabel("gold"), "");
  assert.equal(hd.subscriptionTierLabel("essential"), "Essential");
  assert.equal(hd.subscriptionTierLabel("business"), "Business");
  assert.equal(hd.subscriptionTierLabel("growth"), "Growth");
  assert.equal(hd.subscriptionTierLabel("pro"), "Pro");
  assert.equal(hd.subscriptionTierLabel("enterprise"), "Enterprise");
  assert.equal(hd.subscriptionTierLabel("internal"), "Internal");
  assert.equal(hd.subscriptionTierLabel("standard"), "Standard");
  assert.equal(hd.subscriptionTierLabel(""), "");
  assert.equal(hd.subscriptionTierLabel(undefined), "");
  assert.equal(hd.accountStatusClass("paused"), "b-paused");
  assert.equal(hd.subscriptionTierClass("enterprise"), "b-owner");
  const labels = [
    hd.accountStatusLabel("active"),
    hd.accountStatusLabel("client_managed"),
    hd.subscriptionTierLabel("standard")
  ].join(" ");
  assert.equal(labels.includes("\u2014"), false);
  assert.equal(labels.includes("\u2013"), false);
});

test("buildServiceChecks shows custom degraded threshold and daily backup status", () => {
  const now = Date.parse("2026-12-22T02:00:00.000Z");
  const recent = hd.buildServiceChecks({
    id: "svc-1",
    live_url: "https://arkehelp.com",
    active: true,
    health_status: "healthy",
    last_health_check_at: "2026-12-22T01:50:00.000Z",
    degraded_ms_threshold: 1500,
    last_backup_at: "2026-12-22T00:00:00.000Z",
    last_backup_status: "success"
  }, [], [], now);
  assert.equal(recent[0].status.includes("Degraded > 1,500 ms"), true);
  assert.equal(recent[4].name, "Daily off-site backup");
  assert.equal(recent[4].state, "active");
  assert.equal(recent[4].status, "Success");
  assert.equal(recent[4].whenAt, "2026-12-22T00:00:00.000Z");

  const overdue = hd.buildServiceChecks({
    id: "svc-1",
    live_url: "https://arkehelp.com",
    active: true,
    last_backup_at: "2026-12-20T20:00:00.000Z",
    last_backup_status: "success"
  }, [], [], now);
  assert.equal(overdue[4].state, "overdue");
  assert.equal(overdue[4].stateLabel, "Overdue");
  assert.equal(overdue[4].status, "Overdue (>26h)");

  const inactiveOld = hd.buildServiceChecks({
    id: "svc-1",
    live_url: "https://arkehelp.com",
    active: false,
    last_backup_at: "2026-12-20T20:00:00.000Z",
    last_backup_status: "failed"
  }, [], [], now);
  assert.equal(inactiveOld[4].state, "active");
  assert.equal(inactiveOld[4].status, "Failed");

  const missing = hd.buildServiceChecks({
    id: "svc-1",
    live_url: "https://arkehelp.com",
    active: true
  }, [], [], now);
  assert.equal(missing[0].status.includes("Degraded >"), false);
  assert.equal(missing[4].status, "Not configured");
  assert.equal(hd.formatMsThreshold(1500), "Degraded > 1,500 ms");
  assert.equal(hd.formatMsThreshold(null), "");
});

test("sites and flows status, provider, filters, score and attention queue", () => {
  const now = Date.parse("2026-12-22T02:00:00.000Z");
  const healthy = {
    id: "svc-help",
    name: "Arke Online Support",
    code: "ARKEHELP",
    health_status: "healthy",
    last_health_check_at: "2026-12-22T01:00:00.000Z",
    ssl_expires_at: "2027-06-01T00:00:00.000Z",
    domain_expires_at: "2027-06-01T00:00:00.000Z",
    sentry_project_slug: "arke-help",
    last_backup_at: "2026-12-22T00:00:00.000Z",
    last_backup_status: "success",
    last_latency_ms: 120,
    degraded_ms_threshold: 1500,
    subscription_tier: "business",
    dns_host: "arkehelp.com",
    live_url: "https://arkehelp.com",
    active: true,
    open_tickets: 0
  };
  const down = {
    id: "svc-peptide",
    name: "Peptide Doctor",
    code: "PEPTIDEDOC",
    health_status: "down",
    last_health_check_at: "2026-12-22T01:00:00.000Z",
    ssl_expires_at: "2026-12-20T00:00:00.000Z",
    domain_expires_at: "2027-01-10T00:00:00.000Z",
    last_backup_status: "failed",
    last_backup_at: "2026-12-19T00:00:00.000Z",
    subscription_tier: "essential",
    lovable_project_id: "lov-1",
    is_healthcare: true,
    active: true,
    open_tickets: 2
  };
  const paused = {
    id: "svc-bot",
    name: "Arke Bot",
    code: "ARKEBOT",
    health_status: "unknown",
    monitoring_paused: true,
    maintenance_package: "paused",
    active: true
  };
  const clientManaged = {
    id: "svc-dns",
    name: "DNS and domains (IONOS, Name.com, Cloudflare, GoDaddy)",
    code: "INFRA_DNS",
    health_status: "unknown",
    maintenance_package: "client_managed",
    account_status: "client_managed",
    dns_host: "ionos",
    active: true
  };

  assert.equal(hd.siteFlowStatus(healthy), "healthy");
  assert.equal(hd.siteFlowStatus(down), "down");
  assert.equal(hd.siteFlowStatus(paused), "paused");
  assert.equal(hd.siteFlowStatus(clientManaged), "client_managed");
  assert.equal(hd.siteProvider(down), "lovable");
  assert.equal(hd.siteProvider(clientManaged), "ionos");
  assert.equal(hd.siteProvider({ dns_host: "ventraip.com.au" }), "ventraip");
  assert.equal(hd.siteProvider({ dns_host: "arkehelp.com" }), "other");
  assert.equal(hd.siteProvider({ hosting_provider: "IONOS", name: "Cloudflare marketing site", dns_host: "cloudflare" }), "ionos");
  assert.equal(hd.siteProvider({ dns_host: "ionos", name: "DNS and domains (IONOS, Name.com, Cloudflare, GoDaddy)" }), "ionos");
  assert.equal(hd.siteProvider({ name: "Cloudflare edge" }), "cloudflare");

  const score = hd.siteHealthScore(healthy, { latencyMs: 120, journeys: [{ service_id: "svc-help", last_status: "passed" }] }, now);
  assert.equal(score.score, 100);
  assert.equal(score.band, "excellent");
  assert.equal(score.coverage, 6);
  assert.equal(score.capped, false);
  assert.equal(hd.healthScoreBadgeText(score), "Site Care Score: 100/100");

  const pending = hd.siteHealthScore({ id: "svc-empty", health_status: "unknown", active: true }, {}, now);
  assert.equal(pending.score, 0);
  assert.equal(pending.coverage, 0);
  assert.match(pending.coverageLabel, /0 of 6/);

  const capped = hd.siteHealthScore(down, {}, now);
  assert.equal(capped.capped, true);
  assert.ok(capped.score <= 25);
  assert.equal(capped.band, "action");

  const rows = [healthy, down, paused, clientManaged];
  assert.deepEqual(hd.filterSiteFlows(rows, { status: "down" }).map((row) => row.id), ["svc-peptide"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { status: "paused" }).map((row) => row.id), ["svc-bot"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { status: "client_managed" }).map((row) => row.id), ["svc-dns"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { tier: "business" }).map((row) => row.id), ["svc-help"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { provider: "lovable" }).map((row) => row.id), ["svc-peptide"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { healthcare: true }).map((row) => row.id), ["svc-peptide"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { q: "peptide" }).map((row) => row.id), ["svc-peptide"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { q: "<img src=x>" }).map((row) => row.id), []);

  const queue = hd.attentionQueue(rows, {
    journeys: [{ service_id: "svc-peptide", last_status: "failed", name: "Checkout" }]
  }, now);
  assert.ok(queue.some((item) => item.kind === "down" && item.serviceId === "svc-peptide"));
  assert.ok(queue.some((item) => item.kind === "ssl" && item.serviceId === "svc-peptide"));
  assert.ok(queue.some((item) => item.kind === "backup" && item.serviceId === "svc-peptide"));
  assert.ok(queue.some((item) => item.kind === "tickets" && item.serviceId === "svc-peptide"));
  assert.ok(queue.some((item) => item.kind === "journey" && item.serviceId === "svc-peptide"));
  assert.equal(queue.some((item) => item.serviceId === "svc-help"), false);

  assert.equal(hd.journeyFailed({ last_status: "failed" }), true);
  assert.equal(hd.journeyFailed({ last_status: "passed" }), false);
  assert.equal(hd.validateClientInvite({ email: "client@example.com", serviceId: "svc-help" }).ok, true);
  assert.equal(hd.validateClientInvite({ email: "bad", serviceId: "svc-help" }).ok, false);
  assert.deepEqual(hd.staffInviteClientArgs({ email: "client@example.com", displayName: "Pat", serviceId: "svc-help" }), {
    p_email: "client@example.com",
    p_display_name: "Pat",
    p_service_ids: ["svc-help"]
  });
  assert.equal(hd.rpcMissing({ code: "PGRST202", message: "Could not find the function" }), true);
  assert.match(hd.pauseMonitoringConfirm("Aliquot"), /Pause uptime monitoring for Aliquot/);
  assert.equal(hd.backupAgeLabel({ last_backup_status: "success", last_backup_at: "2026-12-22T00:00:00.000Z" }, now), "Success, 2 hours ago");

  const accountPaused = { monitoring_paused: false, account_status: "paused", maintenance_package: "full_monitoring" };
  const monitorPaused = { monitoring_paused: true, account_status: "active", maintenance_package: "full_monitoring" };
  const packagePaused = { monitoring_paused: false, account_status: "active", maintenance_package: "paused" };
  assert.equal(hd.siteMonitoringControl(accountPaused, "owner").actionable, false);
  assert.match(hd.siteMonitoringControl(accountPaused, "owner").note, /account level/);
  assert.equal(hd.siteMonitoringControl(clientManaged, "owner").actionable, false);
  assert.match(hd.siteMonitoringControl(clientManaged, "agent").note, /client-managed/);
  assert.equal(hd.siteMonitoringControl(monitorPaused, "agent").actionable, false);
  assert.match(hd.siteMonitoringControl(monitorPaused, "agent").note, /Only an owner can resume/);
  assert.equal(hd.siteMonitoringControl(monitorPaused, "owner").actionable, true);
  assert.equal(hd.siteMonitoringControl(packagePaused, "agent").actionable, true);
  assert.deepEqual(hd.resumeMonitoringPlan(packagePaused), { monitoringPaused: false, restorePackage: "full_monitoring" });
  assert.deepEqual(hd.resumeMonitoringPlan(monitorPaused), { monitoringPaused: false, restorePackage: null });
});

test("restore drill badge is verified only for a passed SHA-256 match", () => {
  const passed = hd.restoreDrillView([{
    id: "drill-pass",
    status: "passed",
    checksum_matched: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(passed.verified, true);
  assert.equal(passed.kind, "verified");
  assert.equal(passed.tone, "ok");
  assert.equal(passed.label, "Backup Integrity Verified (SHA-256): " + hd.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(passed.pill, "Integrity verified");
  assert.equal(passed.label.includes("Last Verified Restore"), false);
  assert.equal(passed.pitrActive, false);
  assert.equal(hd.restoreDrillBadgeClass(passed), "b-verified");
  assert.equal(hd.restoreDrillAt({ drilled_at: "2026-12-22T00:10:00.000Z", created_at: "2026-12-21T00:00:00.000Z" }), "2026-12-22T00:10:00.000Z");
  assert.equal(hd.restoreDrillAt({ created_at: "2026-12-21T00:00:00.000Z" }), "2026-12-21T00:00:00.000Z");
});

test("s3_sha256 mode reports backup integrity rather than an isolated DB restore", () => {
  const view = hd.restoreDrillView([{
    id: "drill-s3",
    status: "passed",
    checksum_matched: true,
    verification_mode: "s3_sha256",
    isolated_db_restored: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(view.verified, true);
  assert.equal(view.label, "Backup Integrity Verified (SHA-256): " + hd.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(view.pill, "Integrity verified");
  assert.equal(view.label.includes("Isolated DB"), false);
  assert.equal(view.pitrActive, false);
});

test("isolated DB restore is claimed only when mode and isolated_db_restored are both true", () => {
  const isolated = hd.restoreDrillView([{
    id: "drill-isolated",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(isolated.verified, true);
  assert.equal(isolated.label, "Last Verified Restore (Isolated DB): " + hd.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(isolated.pill, "Restore verified");
  const incomplete = hd.restoreDrillView([{
    id: "drill-incomplete",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(incomplete.label, "Backup Integrity Verified (SHA-256): " + hd.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(incomplete.label.includes("Isolated DB"), false);
  const stringTrue = hd.restoreDrillView([{
    id: "drill-isolated-string",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: "true",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(stringTrue.label.includes("Isolated DB"), false);
});

test("Restore to a chosen time is shown only when pitr_verified is true and the earliest recoverable time is valid", () => {
  const active = hd.restoreDrillView([{
    id: "drill-pitr",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: true,
    pitr_verified: true,
    pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(active.pitrActive, true);
  assert.equal(active.pitrLabel, "Restore to a chosen time: earliest recoverable " + hd.formatBrisbane("2026-12-21T04:00:00.000Z"));
  const missingTime = hd.restoreDrillView([{
    id: "drill-pitr-missing",
    status: "passed",
    checksum_matched: true,
    pitr_verified: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(missingTime.pitrActive, false);
  assert.equal(missingTime.pitrLabel, "");
  const invalidTime = hd.restoreDrillView([{
    id: "drill-pitr-invalid",
    status: "passed",
    checksum_matched: true,
    pitr_verified: true,
    pitr_earliest_recoverable_at: "not-a-timestamp",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(invalidTime.pitrActive, false);
  const stringTrue = hd.restoreDrillView([{
    id: "drill-pitr-string",
    status: "passed",
    checksum_matched: true,
    pitr_verified: "true",
    pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(stringTrue.pitrActive, false);
  const failed = hd.restoreDrillView([{
    id: "drill-pitr-failed",
    status: "failed",
    checksum_matched: false,
    pitr_verified: true,
    pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(failed.pitrActive, false);
  assert.equal(failed.label.includes("Restore to a chosen time"), false);
});

test("restore drill badge reports a failed latest drill without a green verified state", () => {
  const failed = hd.restoreDrillView([{
    id: "drill-fail",
    status: "failed",
    checksum_matched: false,
    drilled_at: "2026-12-21T04:00:00.000Z"
  }]);
  assert.equal(failed.verified, false);
  assert.equal(failed.kind, "failed");
  assert.equal(failed.label, "Last Restore Drill: Failed (" + hd.formatBrisbane("2026-12-21T04:00:00.000Z") + ")");
  assert.equal(failed.pill, "Restore failed");
  assert.equal(hd.restoreDrillBadgeClass(failed), "b-failed");
  assert.equal(failed.label.includes("Last Verified Restore"), false);
});

test("restore drill badge stays unverified for skipped, pending, empty, and unavailable rows", () => {
  const skipped = hd.restoreDrillView([{ id: "drill-skip", status: "skipped_unconfigured", checksum_matched: false }]);
  const pending = hd.restoreDrillView([{ id: "drill-pending", status: "pending", checksum_matched: true }]);
  const empty = hd.restoreDrillView([]);
  const missing = hd.restoreDrillView(null, { unavailable: true });
  [skipped, pending, empty, missing].forEach((view) => {
    assert.equal(view.verified, false);
    assert.equal(view.kind, "unverified");
    assert.equal(view.label, "Restore Drill: Not yet verified");
    assert.equal(view.pill, "Restore unverified");
    assert.equal(hd.restoreDrillBadgeClass(view), "b-unknown");
  });
});

test("a passed restore drill without a SHA-256 match is not shown as verified", () => {
  const view = hd.restoreDrillView([{
    id: "drill-mismatch",
    status: "passed",
    checksum_matched: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(view.verified, false);
  assert.equal(view.kind, "unverified");
  assert.equal(view.label, "Restore Drill: Not yet verified");
  assert.equal(view.label.includes("SHA-256 verified"), false);
  const stringTrue = hd.restoreDrillView([{
    id: "drill-string",
    status: "passed",
    checksum_matched: "true",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(stringTrue.verified, false);
});

test("restore drill view uses the latest row rather than an older verified drill", () => {
  const view = hd.restoreDrillView([
    { id: "old", status: "passed", checksum_matched: true, drilled_at: "2026-12-20T00:00:00.000Z" },
    { id: "new", status: "failed", checksum_matched: false, drilled_at: "2026-12-22T00:00:00.000Z" }
  ]);
  assert.equal(view.kind, "failed");
  assert.equal(view.verified, false);
});

test("uptime cadence badges and check schedule follow 60s enterprise or 300s default", () => {
  assert.equal(hd.uptimeIntervalSeconds({ uptime_interval_seconds: 60 }), 60);
  assert.equal(hd.uptimeIntervalSeconds({ uptime_interval_seconds: "60" }), 60);
  assert.equal(hd.uptimeIntervalSeconds({ uptime_interval_seconds: 300 }), 300);
  assert.equal(hd.uptimeIntervalSeconds({}), 300);
  assert.equal(hd.uptimeIntervalSeconds({ uptime_interval_seconds: null }), 300);
  assert.equal(hd.uptimeCadenceLabel({ uptime_interval_seconds: 60 }), "1-min Enterprise");
  assert.equal(hd.uptimeCadenceLabel({ uptime_interval_seconds: 300 }), "5-min");
  assert.equal(hd.uptimeCadenceLabel({}), "5-min");
  assert.equal(hd.uptimeCadenceLabel({ uptime_interval_seconds: null }), "5-min");
  assert.equal(hd.uptimeCadenceClass({ uptime_interval_seconds: 60 }), "b-owner");
  assert.equal(hd.uptimeCadenceClass({}), "b-closed");
  assert.equal(hd.uptimeCheckSchedule({ uptime_interval_seconds: 60 }), "Every 1 min");
  assert.equal(hd.uptimeCheckSchedule({ uptime_interval_seconds: 300 }), "Every 5 min");
  assert.equal(hd.uptimeCheckSchedule({}), "Every 5 min");
  const enterprise = hd.buildServiceChecks({
    live_url: "https://arkehelp.com",
    uptime_interval_seconds: 60,
    active: true
  }, [], [], Date.parse("2026-12-22T02:00:00.000Z"));
  assert.equal(enterprise[0].schedule, "Every 1 min");
  const missing = hd.buildServiceChecks({
    live_url: "https://arkehelp.com",
    active: true
  }, [], [], Date.parse("2026-12-22T02:00:00.000Z"));
  assert.equal(missing[0].schedule, "Every 5 min");
});

test("service editor validates operational fields and tier filter keeps growth and legacy standard", () => {
  const check = hd.validateServiceEditor({
    code: "ARKEHELP",
    name: "Arke Online Support",
    serviceType: "arke_product",
    ownerBot: "Help Desk",
    liveUrl: "https://arkehelp.com",
    stagingUrl: "https://staging.arkehelp.com",
    repoUrl: "https://github.com/raf-sketch/help-desk-site",
    dnsHost: "cloudflare",
    supabaseProjectRef: "otzizwvltiiaaimjnwzd",
    notes: "Primary help desk",
    subscriptionTier: "growth",
    uptimeIntervalSeconds: 300,
    isHealthcare: false,
    attachmentsEnabled: true,
    degradedMsThreshold: 1500,
    downMsThreshold: 10000,
    active: true
  });
  assert.equal(check.ok, true);
  assert.equal(hd.upsertServiceArgs(check).p_subscription_tier, "growth");
  assert.equal(hd.upsertServiceArgs(check).p_uptime_interval_seconds, 300);
  assert.equal(hd.upsertServiceArgs(check).p_degraded_ms_threshold, 1500);
  assert.equal(hd.validateServiceEditor({
    code: "ARKEHELP",
    name: "Arke Online Support",
    serviceType: "arke_product",
    ownerBot: "Help Desk",
    degradedMsThreshold: 1500,
    downMsThreshold: 1500
  }).ok, false);
  assert.deepEqual(hd.assignedClientServices({
    services: [{ service_id: "svc-help", code: "ARKEHELP", name: "Arke Online Support" }]
  }), [{ service_id: "svc-help", code: "ARKEHELP", name: "Arke Online Support" }]);
  assert.equal(hd.ALERT_STATUSES.indexOf("dismissed") >= 0, true);
  const rows = [
    { id: "a", active: true, subscription_tier: "growth" },
    { id: "b", active: true, subscription_tier: "standard" },
    { id: "c", active: true, subscription_tier: "essential" }
  ];
  assert.deepEqual(hd.filterSiteFlows(rows, { tier: "growth" }).map((row) => row.id), ["a"]);
  assert.deepEqual(hd.filterSiteFlows(rows, { tier: "standard" }).map((row) => row.id), ["b"]);
  assert.equal(hd.validateJourneyEditor({
    name: "Checkout",
    journeyKey: "checkout",
    template: "tpl04_checkout_connectivity",
    targetUrl: "https://example.com/checkout",
    intervalMinutes: 60
  }).ok, true);
  assert.deepEqual(hd.staffInviteClientBody({ email: "pat@example.com", displayName: "Pat", serviceIds: ["svc-help"] }), {
    email: "pat@example.com",
    display_name: "Pat",
    service_ids: ["svc-help"]
  });
  assert.equal(hd.inviteEmailResultMessage({ email_sent: false, warning: "Invite saved, but the email was not sent." }), "Invite saved, but the email was not sent.");
  assert.deepEqual(hd.staffListAlertsArgs("queued", true, 20), { p_status: "queued", p_unacknowledged_only: true, p_limit: 20 });
  assert.equal(hd.staffSignedDownloadUrl("https://otzizwvltiiaaimjnwzd.supabase.co", "https://evil.example/storage/v1/object/sign/x"), "");
});

