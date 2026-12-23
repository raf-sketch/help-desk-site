const test = require("node:test");
const assert = require("node:assert/strict");
const mg = require("../admin/mission-graph.js");

const NOW = Date.parse("2026-12-18T02:00:00.000Z");

function service(over) {
  return Object.assign({
    id: "svc-help",
    code: "ARKEHELP",
    name: "Arke Online Support",
    health_status: "healthy",
    last_http_status: 200,
    last_latency_ms: 120,
    last_checked_at: "2026-12-18T01:00:00.000Z",
    monitoring_paused: false,
    sentry_project_slug: "arke-help",
    owner_bot: "Help Desk",
    domain_expiry_date: "2027-06-01",
    ssl_expiry_date: "2027-06-01",
    open_tickets: 1,
    open_work_items: 2
  }, over);
}

function movement(over) {
  return Object.assign({
    id: "mv-1",
    source_key: "ledger:1",
    source_type: "handoff",
    from_bot: "ELON",
    to_bot: "Help Desk",
    service_code: null,
    label: "Route the outage",
    status: "open",
    priority: false,
    occurred_at: "2026-12-18T01:30:00.000Z"
  }, over);
}

function model(extra) {
  return mg.buildMissionModel(Object.assign({
    services: [
      service(),
      service({
        id: "svc-ali",
        code: "ALIQUOT",
        name: "Aliquot",
        health_status: "down",
        last_http_status: 503,
        last_latency_ms: 2400,
        owner_bot: "Aliquot Ops",
        sentry_project_slug: null,
        open_tickets: 3,
        open_work_items: 1
      }),
      service({
        id: "svc-pause",
        code: "PAUSE",
        name: "Quiet cron <img src=x onerror=alert(1)>",
        health_status: "healthy",
        monitoring_paused: true,
        owner_bot: "Server Desk",
        sentry_project_slug: null,
        open_tickets: 0,
        open_work_items: 0
      })
    ],
    movements: [
      movement(),
      movement({
        id: "mv-2",
        source_key: "uptime:1",
        source_type: "uptime",
        from_bot: "Uptime Monitor",
        to_bot: null,
        service_code: "ALIQUOT",
        label: "Aliquot is down <img src=x onerror=window.__mcxss=1>",
        status: "down",
        occurred_at: "2026-12-18T01:10:00.000Z"
      }),
      movement({
        id: "mv-3",
        source_type: "handoff",
        from_bot: "Help Desk",
        to_bot: "ELON",
        service_code: "ARKEHELP",
        label: "Reply to alex@example.com about token=abcd",
        status: "accepted",
        occurred_at: "2026-12-18T01:00:00.000Z"
      }),
      movement({
        id: "mv-old",
        from_bot: "SEO Desk",
        to_bot: "Fligno Desk",
        label: "Old note",
        status: "done",
        occurred_at: "2026-12-16T01:00:00.000Z"
      })
    ],
    summary: {
      healthy: 1,
      degraded: 0,
      down: 1,
      paused: 1,
      no_url: 0,
      active_bots_24h: 3,
      movements_24h: 3,
      open_tickets: 4,
      open_work_items: 3,
      overdue_work_items: 2,
      generated_at: "2026-12-18T01:40:00.000Z"
    }
  }, extra || {}), NOW);
}

test("bot and service nodes are extracted with role colours and health", () => {
  const graph = model();
  const elon = graph.nodes.find((node) => node.id === "bot:ELON");
  const help = graph.nodes.find((node) => node.id === "bot:Help Desk");
  const repo = graph.nodes.find((node) => node.id === "bot:Repo Desk");
  const sentry = graph.nodes.find((node) => node.id === "bot:Sentry");
  const aliquot = graph.nodes.find((node) => node.id === "svc:svc-ali");
  const paused = graph.nodes.find((node) => node.code === "PAUSE");
  assert.equal(mg.botRole("ELON"), "hub");
  assert.equal(mg.botRole("Repo Desk"), "code");
  assert.equal(mg.botRole("Site Security"), "security");
  assert.equal(mg.botRole("Help Desk"), "ops");
  assert.equal(elon.colour, "#F26A1B");
  assert.equal(repo.colour, "#8B5CF6");
  assert.equal(sentry.colour, "#F59E0B");
  assert.equal(help.colour, "#14B8A6");
  assert.ok(elon.radius > 18);
  assert.ok(elon.movementCount >= 1);
  assert.equal(aliquot.health, "down");
  assert.equal(aliquot.colour, "#EF4444");
  assert.equal(aliquot.httpStatus, 503);
  assert.equal(aliquot.ownerBot, "Aliquot Ops");
  assert.equal(paused.paused, true);
  assert.equal(paused.colour, "#64748B");
  assert.equal(paused.label, "Quiet cron");
  assert.equal(graph.nodes.filter((node) => node.kind === "bot" && node.label === "ELON").length, 1);
  assert.ok(graph.kpis.find((item) => item.label === "Overdue work items").value === 2);
  assert.equal(graph.summary.generated_at, "2026-12-18T01:40:00.000Z");
  assert.equal(graph.summary.monitor_stale, false);
  assert.equal(graph.summary.last_check_at, null);
});

test("mission summary keeps monitor_stale and last_check_at from the payload", () => {
  const stale = model({
    summary: {
      healthy: 1,
      degraded: 0,
      down: 1,
      paused: 1,
      no_url: 0,
      active_bots_24h: 3,
      movements_24h: 3,
      open_tickets: 4,
      open_work_items: 3,
      overdue_work_items: 2,
      generated_at: "2026-12-18T01:40:00.000Z",
      monitor_stale: true,
      last_check_at: "2026-12-20T02:05:00.000Z"
    }
  });
  assert.equal(stale.summary.monitor_stale, true);
  assert.equal(stale.summary.last_check_at, "2026-12-20T02:05:00.000Z");
  const missing = model({ summary: { generated_at: "2026-12-18T01:40:00.000Z" } });
  assert.equal(missing.summary.monitor_stale, false);
  assert.equal(missing.summary.last_check_at, null);
});

test("edges are deduped for both directions and repeated service links", () => {
  const graph = model();
  const pair = graph.edges.filter((edge) => {
    const ids = [edge.fromId, edge.toId].sort();
    return ids[0] === "bot:ELON" && ids[1] === "bot:Help Desk";
  });
  assert.equal(pair.length, 1);
  const helpService = graph.edges.filter((edge) => edge.toId === "svc:svc-help" && edge.fromId === "bot:Help Desk");
  assert.equal(helpService.length, 1);
  const aliquotLinks = graph.edges.filter((edge) => edge.fromId === "bot:Aliquot Ops" && edge.toId === "svc:svc-ali");
  assert.equal(aliquotLinks.length, 1);
});

test("all five filters keep the right neighbourhood", () => {
  const graph = model();
  function visible(filter, kind) {
    return mg.applyFilter(graph, filter, NOW).nodes.filter((node) => node.visible && (!kind || node.kind === kind));
  }
  assert.equal(mg.applyFilter(graph, "all", NOW).nodes.filter((node) => node.visible).length, graph.nodes.length);
  assert.equal(visible("bots", "service").length, 0);
  assert.ok(visible("bots", "bot").length > 0);
  assert.equal(mg.applyFilter(graph, "bots", NOW).edges.filter((edge) => edge.visible && edge.kind === "service").length, 0);
  const services = visible("services");
  assert.ok(services.some((node) => node.id === "svc:svc-ali"));
  assert.ok(services.some((node) => node.id === "bot:Help Desk"));
  assert.equal(services.some((node) => node.id === "bot:SEO Desk"), false);
  const active = visible("active24h");
  assert.ok(active.some((node) => node.id === "bot:ELON"));
  assert.ok(active.some((node) => node.id === "svc:svc-ali"));
  assert.equal(active.some((node) => node.id === "bot:SEO Desk"), false);
  assert.equal(active.some((node) => node.id === "bot:Fligno Desk"), false);
  const alerts = visible("alerts");
  assert.ok(alerts.some((node) => node.id === "svc:svc-ali"));
  assert.ok(alerts.some((node) => node.id === "bot:Aliquot Ops"));
  assert.ok(alerts.some((node) => node.id === "bot:Uptime Monitor"));
  assert.equal(alerts.some((node) => node.id === "svc:svc-pause"), false);
  assert.equal(mg.applyFilter(graph, "nope", NOW).filter, "all");
});

test("movement packets queue, dedupe, cap and replay in order", () => {
  const graph = model();
  const first = mg.movementPacket(graph.movements.find((row) => row.id === "mv-1"), graph);
  const second = mg.movementPacket(graph.movements.find((row) => row.id === "mv-2"), graph);
  const old = mg.movementPacket(graph.movements.find((row) => row.id === "mv-old"), graph);
  assert.equal(first.fromId, "bot:ELON");
  assert.equal(first.toId, "bot:Help Desk");
  assert.equal(second.toId, "svc:svc-ali");
  assert.equal(second.fromLabel, "Uptime Monitor");
  let queue = mg.enqueuePackets([], first, 2);
  queue = mg.enqueuePackets(queue, first, 2);
  assert.equal(queue.length, 1);
  queue = mg.enqueuePackets(queue, second, 2);
  queue = mg.enqueuePackets(queue, old, 2);
  assert.deepEqual(queue.map((packet) => packet.movementId), ["mv-2", "mv-old"]);
  const replay = mg.replayPackets(graph, NOW);
  assert.deepEqual(replay.map((packet) => packet.movementId), ["mv-3", "mv-2", "mv-1"]);
  assert.equal(replay.some((packet) => packet.movementId === "mv-old"), false);
});

test("labels strip markup and redact email, phone and secrets", () => {
  const graph = model();
  const nasty = graph.movements.find((row) => row.id === "mv-2");
  const mail = graph.movements.find((row) => row.id === "mv-3");
  assert.equal(nasty.label.includes("<"), false);
  assert.equal(nasty.label.includes("onerror"), false);
  assert.equal(nasty.label.includes("__mcxss"), false);
  assert.equal(mail.label.includes("alex@example.com"), false);
  assert.ok(mail.label.includes("[email]"));
  assert.ok(mail.label.includes("[secret]"));
  const phone = mg.sanitiseText("Call 0412 345 678 now");
  assert.equal(phone.includes("0412"), false);
  assert.ok(phone.includes("[number]"));
  assert.equal(mg.sanitiseText("sk_live_abcDEF123456").includes("sk_live"), false);
  const feed = graph.feed.find((row) => row.id === "mv-2");
  assert.equal(feed.route, "Uptime Monitor -> ALIQUOT");
  assert.equal(feed.time, "11:10 AEST");
  assert.equal(mg.formatClock("2026-12-18T02:00:00.000Z"), "12:00 AEST");
  assert.equal(mg.formatExpiry("2027-06-01"), "01 Jun 2027");
});

test("deep links, motion preference and live service patches", () => {
  assert.equal(mg.viewFromSearch("?tab=services"), "services");
  assert.equal(mg.viewFromSearch("?tab=alerts"), "alerts");
  assert.equal(mg.viewFromSearch("?tab=clients"), "clients");
  assert.equal(mg.viewFromSearch("?ticket=t1&tab=work"), "work");
  assert.equal(mg.viewFromSearch("?tab=mission"), "mission");
  assert.equal(mg.viewFromSearch("?tab=../admin"), "");
  assert.equal(mg.viewFromSearch(""), "");
  assert.equal(mg.initialMotion(true), false);
  assert.equal(mg.initialMotion(false), true);
  const graph = model();
  const merged = mg.mergeMovement(graph, movement({
    id: "mv-new",
    from_bot: "Cursor Desk",
    to_bot: "Grok Lovable",
    label: "Ship the patch",
    status: "accepted",
    occurred_at: "2026-12-18T01:50:00.000Z"
  }), NOW);
  assert.equal(merged.summary.movements_24h, 4);
  assert.ok(merged.summary.active_bots_24h >= 4);
  assert.equal(merged.feed[0].route, "Cursor Desk -> Grok Lovable");
  const patched = mg.patchService(graph, { id: "svc-help", health_status: "degraded", last_http_status: 503 }, NOW);
  const help = patched.nodes.find((node) => node.id === "svc:svc-help");
  assert.equal(help.health, "degraded");
  assert.equal(help.httpStatus, 503);
  assert.equal(patched.summary.healthy, 0);
  assert.equal(patched.summary.degraded, 1);
  assert.equal(mg.POLL_MS, 20000);
});

test("business groups follow service code, then owner bot, then Other", () => {
  const original = mg.BUSINESS_GROUPS.filter((group) => group.id !== "musk");
  assert.deepEqual(original.map((group) => group.id), ["arke", "leads", "health", "fligno", "infra"]);
  assert.equal(original.reduce((sum, group) => sum + group.codes.length, 0), 27);
  assert.deepEqual(original.map((group) => group.codes), [
    ["ARKEHELP", "ARKEIND", "ARKEBOT", "ARKEAEO", "ARKEGUARD", "ARKEHR"],
    ["AMPHA", "ANDROPEAK", "CINCO", "CSA", "LOWT", "PEPTIDEDOC", "REVITACORE"],
    ["THIRDSPRING", "ALIQUOT", "PRECISELY", "BLOODWORK", "HEALTHWALLET"],
    ["BLOCKSURE", "SUPPORTERHUB", "HLC", "SYNAPSTECH"],
    ["INFRA_DNS", "INFRA_GHPAGES", "INFRA_RESEND", "INFRA_SUPABASE", "INFRA_LOVABLE"]
  ]);
  assert.equal(mg.BUSINESS_GROUPS.reduce((sum, group) => sum + group.codes.length, 0), 35);
  assert.equal(mg.businessGroup("ARKEHELP", "Server Desk"), "arke");
  assert.equal(mg.businessGroup("ALIQUOT", "Whoever"), "health");
  assert.equal(mg.businessGroup("PEPTIDEDOC", ""), "leads");
  assert.equal(mg.businessGroup("BLOCKSURE", ""), "fligno");
  assert.equal(mg.businessGroup("INFRA_RESEND", ""), "infra");
  assert.equal(mg.businessGroup("HOLISTICSCRIPTS", "Whoever"), "musk");
  assert.equal(mg.businessGroup("AUSSIEANGLER", ""), "musk");
  assert.equal(mg.businessGroup("DMED", ""), "musk");
  assert.equal(mg.businessGroup("DMWEIGHT", ""), "musk");
  assert.equal(mg.businessGroup("DMHAIR", ""), "musk");
  assert.equal(mg.businessGroup("DMLIBIDO", ""), "musk");
  assert.equal(mg.businessGroup("MYOSPOTS", ""), "musk");
  assert.equal(mg.businessGroup("ORIENTFREIGHT", ""), "musk");
  assert.equal(mg.businessGroup("ZZZ", "Aliquot Ops"), "health");
  assert.equal(mg.businessGroup("ZZZ", "Musk"), "musk");
  assert.equal(mg.businessGroup("ZZZ", "DoctorMatch Leads"), "musk");
  assert.equal(mg.businessGroup("ZZZ", "Nobody"), "other");
  assert.equal(mg.groupLabel("other"), "Other");
  assert.equal(mg.groupLabel("leads"), "Lead Pages");
  assert.equal(mg.groupLabel("musk"), "Musk Fleet");
});

test("ring slots keep the core, sentinels, owner desks and outer services aligned", () => {
  const graph = model();
  const elon = graph.nodes.find((node) => node.id === "bot:ELON");
  const help = graph.nodes.find((node) => node.id === "bot:Help Desk");
  const sentry = graph.nodes.find((node) => node.id === "bot:Sentry");
  const uptime = graph.nodes.find((node) => node.id === "bot:Uptime Monitor");
  const aliquot = graph.nodes.find((node) => node.id === "svc:svc-ali");
  const ops = graph.nodes.find((node) => node.id === "bot:Aliquot Ops");
  assert.deepEqual(graph.sectors.map((sector) => sector.id), ["arke", "leads", "health", "fligno", "infra", "musk"]);
  assert.equal(elon.ring, "core");
  assert.equal(help.ring, "core");
  assert.equal(sentry.ring, "sentinel");
  assert.equal(uptime.ring, "sentinel");
  assert.equal(aliquot.ring, "outer");
  assert.equal(aliquot.groupId, "health");
  assert.equal(ops.ring, "middle");
  assert.equal(ops.sector, "health");
  assert.ok(sentry.anchorY < elon.anchorY);
  assert.ok(uptime.anchorY < help.anchorY);
  assert.ok(Math.hypot(aliquot.anchorX, aliquot.anchorY) > Math.hypot(ops.anchorX, ops.anchorY));
  assert.ok(Math.hypot(ops.anchorX, ops.anchorY) > Math.hypot(elon.anchorX, elon.anchorY));
  const gap = Math.abs(ops.angle - aliquot.angle);
  assert.ok(gap < 0.35);
  const owner = graph.edges.find((edge) => edge.fromId === "bot:Help Desk" && edge.toId === "svc:svc-help");
  assert.equal(owner.structural, true);
  assert.equal(owner.count, 0);
});

test("recent checks and flow edges fall back without dropping directional volume", () => {
  const bare = mg.buildMissionModel({
    services: [service()],
    movements: [movement(), movement({ id: "mv-b", from_bot: "Help Desk", to_bot: "Repo Desk", status: "blocked", occurred_at: "2026-12-18T01:20:00.000Z" })]
  }, NOW);
  assert.deepEqual(bare.services[0].recentChecks, []);
  assert.equal(bare.flowEdgesRaw, null);
  const repo = bare.flowEdges.find((edge) => edge.fromBot === "Help Desk" && edge.toBot === "Repo Desk");
  assert.equal(repo.count, 1);
  assert.equal(repo.errorCount, 1);
  const checks = [];
  for (let i = 0; i < 13; i++) checks.push({ checked_at: "2026-12-18T01:00:00.000Z", status: "healthy", response_ms: 40 + i, http_status: 200 });
  const rich = mg.buildMissionModel({
    services: [service({ recent_checks: checks })],
    movements: [movement()],
    flow_edges: [{ from_bot: "ELON", to_bot: "Help Desk", movement_type: "handoff", count: 9, error_count: 2, latest_at: "2026-12-18T01:40:00.000Z" }]
  }, NOW);
  assert.equal(rich.services[0].recentChecks.length, 12);
  assert.equal(rich.services[0].recentChecks[0].responseMs, 40);
  assert.equal(rich.services[0].recentChecks[11].responseMs, 51);
  const dir = rich.edges.find((edge) => edge.count >= 9).directions.find((item) => item.fromId === "bot:ELON" && item.toId === "bot:Help Desk");
  assert.equal(dir.count, 9);
  assert.equal(dir.errorCount, 2);
  const spark = mg.sparklineGeometry(rich.services[0].recentChecks, 96, 28);
  assert.equal(spark.empty, false);
  assert.equal(spark.min, 40);
  assert.equal(spark.max, 51);
  assert.equal(spark.points.length, 12);
  assert.equal(mg.sparklineGeometry(null).empty, true);
  assert.equal(mg.expiryCountdown("2026-12-22", NOW).tone, "red");
  assert.equal(mg.expiryCountdown("2027-01-10", NOW).tone, "amber");
  assert.equal(mg.expiryCountdown("2027-06-01", NOW).tone, "ok");
  assert.equal(mg.expiryCountdown("", NOW).tone, "none");
  const patched = mg.patchService(rich, { id: "svc-help", health_status: "degraded" }, NOW);
  assert.equal(patched.services[0].recentChecks.length, 12);
  assert.equal(patched.flowEdges.find((edge) => edge.fromBot === "ELON").count, 9);
  const merged = mg.mergeMovement(rich, movement({ id: "mv-new", from_bot: "Sentry", to_bot: "Help Desk", status: "alert", occurred_at: "2026-12-18T01:55:00.000Z" }), NOW);
  assert.equal(merged.flowEdges.find((edge) => edge.fromBot === "ELON" && edge.toBot === "Help Desk").count, 9);
  assert.equal(merged.flowEdges.find((edge) => edge.fromBot === "Sentry" && edge.toBot === "Help Desk").count, 1);
});

test("wallboard groups, fleet lanes and mission view links", () => {
  const services = [];
  mg.BUSINESS_GROUPS.forEach((group) => {
    group.codes.forEach((code, index) => {
      services.push(service({
        id: "svc-" + code,
        code: code,
        name: group.label + " " + code,
        health_status: index === 0 && group.id === "health" ? "down" : "healthy",
        owner_bot: "Help Desk",
        open_tickets: code === "ALIQUOT" ? 3 : 0,
        open_work_items: code === "ALIQUOT" ? 1 : 0
      }));
    });
  });
  const graph = mg.buildMissionModel({
    services: services,
    movements: [movement({ from_bot: "Uptime Monitor", to_bot: "ELON", status: "down" })],
    flow_edges: [
      { from_bot: "Uptime Monitor", to_bot: "ELON", movement_type: "uptime", count: 4, error_count: 1, latest_at: "2026-12-18T01:00:00.000Z" },
      { from_bot: "Ledger", to_bot: "ELON", movement_type: "ledger", count: 2, error_count: 0, latest_at: "2026-12-18T01:00:00.000Z" }
    ]
  }, NOW);
  const groups = mg.wallboardGroups(graph.services, "all", "");
  assert.deepEqual(groups.map((group) => group.id), ["arke", "leads", "health", "fligno", "infra", "musk"]);
  assert.equal(groups.reduce((sum, group) => sum + group.services.length, 0), 35);
  assert.equal(groups.find((group) => group.id === "health").counts.down, 1);
  assert.equal(mg.wallboardGroups(graph.services, "down", "").length, 1);
  assert.equal(mg.wallboardGroups(graph.services, "all", "aliquot")[0].services[0].code, "ALIQUOT");
  assert.equal(mg.wallboardGroups(graph.services, "paused", "").length, 0);
  const flow = mg.buildFleetFlow(graph);
  assert.deepEqual(flow.columns.map((column) => column.id), ["triggers", "front", "ops", "build", "live"]);
  assert.deepEqual(flow.columns[0].nodes.map((node) => node.label), ["Uptime Monitor", "Sentry", "User Tickets", "Ledger"]);
  assert.deepEqual(flow.columns[1].nodes.map((node) => node.label), ["ELON", "Help Desk", "Musk"]);
  assert.ok(flow.columns[3].nodes.some((node) => node.label === "Blocksure"));
  assert.ok(flow.columns[3].nodes.some((node) => node.label === "SupporterHub"));
  assert.equal(flow.columns[4].nodes.length, 6);
  assert.equal(flow.columns[4].nodes.find((node) => node.id === "group:health").dot, "down");
  assert.ok(flow.ribbons.some((ribbon) => ribbon.fromId === "bot:Uptime Monitor" && ribbon.toId === "bot:ELON" && ribbon.errorCount === 1));
  assert.ok(flow.ribbons.some((ribbon) => ribbon.fromId === "flow:ledger" && ribbon.toId === "bot:ELON"));
  const headline = mg.fleetHeadline(graph);
  assert.equal(headline.top[0].count, 4);
  assert.equal(headline.errors[0].fromBot, "Uptime Monitor");
  assert.equal(headline.busy[0].code, "ALIQUOT");
  const route = mg.describeSelection(graph, "route:Uptime Monitor|ELON");
  assert.equal(route.kind, "route");
  assert.equal(route.errorCount, 1);
  assert.equal(mg.describeSelection(graph, "group:health").kind, "group");
  assert.equal(mg.describeSelection(graph, "flow:tickets").label, "User Tickets");
  assert.equal(mg.missionViewFromSearch("?tab=mission&view=wallboard"), "wallboard");
  assert.equal(mg.missionViewFromSearch("?tab=mission&view=flow"), "flow");
  assert.equal(mg.missionViewFromSearch("?tab=mission&view=brain"), "brain");
  assert.equal(mg.missionViewFromSearch("?tab=mission"), "brain");
  assert.equal(mg.missionViewFromSearch("?tab=mission&view=../admin"), "brain");
  assert.equal(mg.viewFromSearch("?ticket=t1&tab=services&view=flow"), "services");
  const href = mg.missionViewHref("?ticket=t1&tab=services", "flow");
  assert.equal(href.includes("ticket=t1"), true);
  assert.equal(href.includes("tab=mission"), true);
  assert.equal(href.includes("view=flow"), true);
});

const MUSK_BOTS = [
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
];
const MUSK_OPS = [
  "Holistic Scripts",
  "Aussie Angler Desk",
  "SEO & AEO Desk",
  "Bti 2",
  "DoctorMatch Leads",
  "MYOSPOTS",
  "Orient Freight Desk",
  "Reuben Desk",
  "Deck & Video Studio",
  "dr eggbot",
  "Team Messenger"
];
const MUSK_CODE = ["SWE", "Lovable Dev", "AEO Tracker"];
const MUSK_SERVICES = [
  ["HOLISTICSCRIPTS", "Holistic Scripts", "Holistic Scripts"],
  ["AUSSIEANGLER", "Aussie Angler", "Aussie Angler Desk"],
  ["DMED", "DoctorMatch ED", "DoctorMatch Leads"],
  ["DMWEIGHT", "DoctorMatch Weight", "DoctorMatch Leads"],
  ["DMHAIR", "DoctorMatch Hair", "DoctorMatch Leads"],
  ["DMLIBIDO", "DoctorMatch Libido", "DoctorMatch Leads"],
  ["MYOSPOTS", "MYOSPOTS Demo", "MYOSPOTS"],
  ["ORIENTFREIGHT", "Orient Freight", "Orient Freight Desk"]
];

test("musk fleet clusters in the brain, wallboard and fleet flow", () => {
  assert.equal(MUSK_BOTS.length, 15);
  MUSK_BOTS.forEach((name) => {
    assert.equal(mg.BOT_CATALOG.filter((item) => item === name).length, 1);
  });
  assert.equal(mg.botRole("Musk"), "hub");
  assert.equal(mg.botRole("ELON"), "hub");
  MUSK_CODE.forEach((name) => assert.equal(mg.botRole(name), "code"));
  MUSK_OPS.forEach((name) => assert.equal(mg.botRole(name), "ops"));
  const services = MUSK_SERVICES.map((row) => service({
    id: "svc-" + row[0].toLowerCase(),
    code: row[0],
    name: row[1],
    owner_bot: row[2],
    health_status: "healthy",
    open_tickets: 0,
    open_work_items: 0
  }));
  const graph = mg.buildMissionModel({ services: services }, NOW);
  const labels = graph.nodes.filter((node) => node.kind === "bot").map((node) => node.label);
  assert.equal(new Set(labels).size, labels.length);
  const musk = graph.nodes.find((node) => node.id === "bot:Musk");
  const sector = graph.sectors.find((item) => item.id === "musk");
  assert.equal(musk.role, "hub");
  assert.equal(musk.ring, "core");
  assert.equal(musk.sector, "musk");
  assert.equal(musk.colour, "#F26A1B");
  assert.ok(Math.abs(musk.angle - sector.center) < 0.02);
  MUSK_BOTS.slice(1).forEach((name) => {
    const node = graph.nodes.find((item) => item.id === "bot:" + name);
    assert.equal(node.sector, "musk");
    assert.equal(node.ring, "middle");
    assert.ok(node.angle >= sector.start - 0.001);
    assert.ok(node.angle <= sector.end + 0.001);
    const edge = graph.edges.find((item) => {
      const ids = [item.fromId, item.toId];
      return ids.indexOf("bot:Musk") >= 0 && ids.indexOf("bot:" + name) >= 0;
    });
    assert.equal(edge.kind, "bot");
    assert.equal(edge.structural, true);
    assert.equal(edge.count, 0);
  });
  const radii = new Set(graph.nodes.filter((node) => node.sector === "musk" && node.ring === "middle").map((node) => Math.round(Math.hypot(node.anchorX, node.anchorY))));
  assert.ok(radii.size >= 2);
  assert.equal(graph.services.length, 8);
  graph.services.forEach((row) => {
    assert.equal(row.groupId, "musk");
    assert.equal(row.groupLabel, "Musk Fleet");
  });
  const groups = mg.wallboardGroups(graph.services, "all", "");
  assert.deepEqual(groups.map((group) => group.id), ["musk"]);
  assert.equal(groups[0].label, "Musk Fleet");
  assert.deepEqual(groups[0].services.map((row) => row.code).sort(), MUSK_SERVICES.map((row) => row[0]).sort());
  const flow = mg.buildFleetFlow(graph);
  assert.deepEqual(flow.columns[1].nodes.map((node) => node.label), ["ELON", "Help Desk", "Musk"]);
  const ops = flow.columns[2].nodes.map((node) => node.label);
  const build = flow.columns[3].nodes.map((node) => node.label);
  MUSK_OPS.forEach((name) => assert.ok(ops.includes(name)));
  MUSK_CODE.forEach((name) => {
    assert.ok(build.includes(name));
    assert.equal(ops.includes(name), false);
  });
  assert.equal(ops.includes("Musk"), false);
  const live = flow.columns[4].nodes.find((node) => node.id === "group:musk");
  assert.equal(live.label, "Musk Fleet");
  assert.equal(live.counts.healthy, 8);
  assert.equal(mg.describeSelection(graph, "group:musk").label, "Musk Fleet");
});
