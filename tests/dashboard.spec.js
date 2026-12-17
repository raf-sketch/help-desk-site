const fs = require("fs");
const http = require("http");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const shotDir = path.join(__dirname, "..", "docs", "screenshots", "1217-hd-1");
const phaseDir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-1");

function dashboardState(over) {
  const staff = [
    { id: "staff-owner", email: "owner@example.com", role: "owner", active: true, user_id: "auth-owner" },
    { id: "staff-agent", email: "agent@example.com", role: "agent", active: true, user_id: "auth-agent" },
    { id: "staff-viewer", email: "viewer@example.com", role: "viewer", active: true, user_id: "auth-viewer" }
  ];
  return Object.assign({
    userId: "auth-owner",
    email: "owner@example.com",
    realtimeStatus: "SUBSCRIBED",
    calls: [],
    channels: [],
    drafts: [],
    staff: staff,
    sites: [
      { code: "ALIQUOT", name: "Aliquot", owner_bot: "Aliquot Ops" },
      { code: "BLOODWORK", name: "Bloodwork Studio", owner_bot: "Bloodwork Ops" }
    ],
    overview: [
      { site_code: "ALIQUOT", site_name: "Aliquot", total: 1, new_count: 1, open_count: 0, waiting_count: 0, resolved_count: 0, closed_count: 0, health_flagged: 0 },
      { site_code: "BLOODWORK", site_name: "Bloodwork Studio", total: 1, new_count: 0, open_count: 1, waiting_count: 0, resolved_count: 0, closed_count: 0, health_flagged: 0 }
    ],
    counts: { new: 4, assigned: 2, with_bot: 1, awaiting_approval: 7, overdue: 3, stale_handoffs: 1 },
    tickets: [
      {
        id: "t1",
        number: "HD-ALI-001",
        site_name: "Aliquot",
        site_tag: "ALIQUOT",
        site_text: "Aliquot",
        type: "login",
        status: "new",
        subject: "Cannot sign in",
        updated_at: "2026-12-16T01:00:00.000Z",
        created_at: "2026-12-16T00:40:00.000Z",
        channel: "email",
        assigned_to: null,
        owner_bot: "Aliquot Ops",
        requester_name: "Alex Example",
        requester_email: "alex@example.com",
        requester_role: "staff",
        body: "The sign in email never arrived.",
        health_flag: false,
        redaction_flags: [],
        page_path: "/login"
      },
      {
        id: "t2",
        number: "HD-BLD-014",
        site_name: "Bloodwork Studio",
        site_tag: "BLOODWORK",
        site_text: "Bloodwork Studio",
        type: "reports",
        status: "open",
        subject: "Report page is blank",
        updated_at: "2026-12-16T01:10:00.000Z",
        created_at: "2026-12-16T01:00:00.000Z",
        channel: "email",
        assigned_to: "staff-owner",
        owner_bot: "Bloodwork Ops",
        requester_name: "Sam Example",
        requester_email: "sam@example.com",
        requester_role: "staff",
        body: "The report page shows a blank screen.",
        health_flag: false,
        redaction_flags: [],
        page_path: "/reports",
        customer_replied: true,
        assigned_to_email: "owner@example.com"
      },
      {
        id: "t-old",
        number: "HD-OLD-020",
        site_name: "Aliquot",
        site_tag: "ALIQUOT",
        site_text: "Aliquot",
        type: "login",
        status: "open",
        subject: "Still waiting on a reply",
        updated_at: "2026-12-14T01:00:00.000Z",
        created_at: "2026-12-14T01:00:00.000Z",
        channel: "form",
        assigned_to: null,
        owner_bot: "Aliquot Ops",
        requester_name: "Pat Example",
        requester_email: "pat@example.com",
        body: "No one has replied.",
        health_flag: false,
        redaction_flags: []
      },
      {
        id: "t-chat",
        number: "HD-CHAT-003",
        site_name: "Aliquot",
        site_tag: "ALIQUOT",
        site_text: "Aliquot",
        type: "orders",
        status: "open",
        subject: "Chat about an order",
        updated_at: "2026-12-16T01:20:00.000Z",
        created_at: "2026-12-16T01:15:00.000Z",
        channel: "chat",
        assigned_to: "staff-agent",
        assigned_to_email: "agent@example.com",
        owner_bot: "Aliquot Ops",
        requester_name: "Casey Example",
        requester_email: "casey@example.com",
        body: "Hello from the chat.",
        customer_replied: true,
        health_flag: false,
        redaction_flags: []
      }
    ],
    handoffs: [
      {
        id: "h1",
        ticket_id: "t2",
        ticket_number: "HD-BLD-014",
        bot: "Bloodwork Ops",
        status: "proposed",
        bot_note: "Waiting on an owner to approve.",
        destructive: true,
        priority: true,
        ask: "The report page returns a blank screen.",
        created_at: "2026-12-16T01:05:00.000Z",
        is_stale: false,
        age_minutes: 90
      },
      {
        id: "h-stale",
        ticket_id: "t1",
        ticket_number: "HD-ALI-001",
        bot: "Aliquot Ops",
        status: "queued",
        bot_note: "Still sitting in the queue.",
        destructive: false,
        priority: false,
        ask: "Check the sign in page.",
        created_at: "2026-12-15T18:00:00.000Z",
        is_stale: true,
        age_minutes: 300
      }
    ],
    assignments: [
      { id: "a1", ticket_id: "t2", assigned_to: "staff-owner", assigned_by: "staff-owner", created_at: "2026-12-16T01:02:00.000Z" }
    ],
    timeline: [
      {
        ticket_id: "t2",
        at: "2026-12-16T01:05:00.000Z",
        kind: "handoff",
        actor: "owner@example.com",
        summary: "Handoff proposed for Bloodwork Ops.",
        ref_id: "h1"
      }
    ]
  }, over || {});
}

async function openDashboard(page, over, path, expectApp, options) {
  const hits = [];
  page.on("request", (req) => {
    if (req.url().includes("supabase.co")) hits.push(req.url());
  });
  await page.addInitScript((initial) => {
    window.__hdMock = initial;
  }, dashboardState(over));
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("@supabase/supabase-js")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /(<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+")[^>]*>/,
        "$1>"
      );
      return route.fulfill({ status: response.status(), contentType: "text/html", body });
    }
    return route.continue();
  });
  await page.goto(path || "/admin/");
  if (expectApp !== false) await expect(page.locator("#app")).toBeVisible();
  const linkedTicket = typeof path === "string" && path.indexOf("ticket=") >= 0;
  if (expectApp !== false && !(options && options.home) && !linkedTicket) {
    const ticketsNav = page.locator("nav").getByRole("button", { name: /^Tickets/ });
    if (!(await ticketsNav.isVisible())) await page.locator("#menu").click();
    await ticketsNav.click();
    await expect(page.locator("#v-tickets")).toBeVisible();
  }
  return hits;
}

async function shot(page, name) {
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: path.join(shotDir, name) });
}

async function shotPhase(page, name) {
  fs.mkdirSync(phaseDir, { recursive: true });
  const previous = page.viewportSize();
  await page.setViewportSize({ width: (previous && previous.width) || 1280, height: 2400 });
  await page.screenshot({ path: path.join(phaseDir, name) });
  if (previous) await page.setViewportSize(previous);
}

function phaseServices() {
  return [
    {
      id: "svc-arke",
      code: "ARKEHELP",
      name: "Arke Online Support",
      service_type: "arke_product",
      live_url: "https://arkehelp.com",
      staging_url: "https://staging.arkehelp.com",
      repo_url: "https://github.com/raf-sketch/help-desk-site",
      supabase_project_ref: "otzizwvltiiaaimjnwzd",
      dns_host: "arkehelp.com",
      owner_bot: "Help Desk",
      health_status: "healthy",
      last_health_check_at: "2026-12-16T01:00:00.000Z",
      ssl_expires_at: "2027-06-01T00:00:00.000Z",
      domain_expires_at: "2027-06-01T00:00:00.000Z",
      notes: "Staff dashboard and contact form.",
      active: true,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0,
      last_release_at: "2026-12-15T14:30:00.000Z",
      last_release_status: "verified",
      last_release_env: "production",
      needs_attention: false
    },
    {
      id: "svc-aliquot",
      code: "ALIQUOT",
      name: "Aliquot",
      service_type: "client_platform",
      live_url: "https://aliquotcompound.com",
      dns_host: "aliquotcompound.com",
      owner_bot: "Aliquot Ops",
      health_status: "degraded",
      last_health_check_at: "2026-12-16T01:00:00.000Z",
      ssl_expires_at: "2026-12-20T14:00:00.000Z",
      domain_expires_at: "2027-06-01T00:00:00.000Z",
      notes: "Client platform.",
      active: true,
      open_tickets: 2,
      open_work_items: 1,
      active_handoffs: 1,
      pending_approvals: 1,
      overdue_maintenance: 0,
      last_release_at: "2026-12-14T02:00:00.000Z",
      last_release_status: "deployed",
      last_release_env: "staging",
      needs_attention: true
    },
    {
      id: "svc-peptide",
      code: "PEPTIDEDOC",
      name: "Peptide Doctor",
      service_type: "lead_site",
      live_url: "https://peptidedoctorau.com",
      owner_bot: "Lead Pages",
      health_status: "down",
      active: true,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0,
      needs_attention: true
    },
    {
      id: "svc-dns",
      code: "INFRA_DNS",
      name: "DNS and domains (IONOS, Name.com, Cloudflare, GoDaddy)",
      service_type: "shared_infra",
      owner_bot: "Server Desk",
      health_status: "unknown",
      dns_host: "ns1.example.net",
      active: true,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 2,
      needs_attention: true
    }
  ];
}

async function fireLive(page) {
  await page.evaluate(() => {
    const channel = window.__hdMock.channels[0];
    channel.handlers[0]({ eventType: "UPDATE", table: "tickets" });
  });
}

test("live update appears without reload and header counts render", async ({ page }) => {
  const hits = await openDashboard(page);
  await expect(page.locator("#livestate")).toHaveText("Live");
  await expect(page.locator("#count-new b")).toHaveText("4");
  await expect(page.locator("#count-assigned b")).toHaveText("2");
  await expect(page.locator("#count-with-bot b")).toHaveText("1");
  await expect(page.locator("#count-awaiting b")).toHaveText("7");
  await expect(page.locator("#count-overdue b")).toHaveText("3");
  await expect(page.locator("#count-awaiting")).toContainText("Awaiting approval");
  await expect(page.locator("#fsite")).toContainText("Aliquot");
  await shot(page, "header-counts.png");

  await page.locator("#fme").check();
  await expect(page.getByRole("cell", { name: "HD-BLD-014" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await page.locator("#fme").uncheck();
  await page.locator("#fage").selectOption("over_7d");
  await expect(page.locator("#empty-t")).toHaveText("No tickets match");
  await page.locator("#fage").selectOption("");
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toBeVisible();

  const url = page.url();
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dsub")).toHaveText("Cannot sign in");
  await page.evaluate(() => {
    const ticket = window.__hdMock.tickets.find((row) => row.id === "t1");
    ticket.subject = "Sign in email was resent";
    window.__hdMock.tickets.push({
      id: "t3",
      number: "HD-NEW-009",
      site_name: "Precisely Skin",
      site_tag: "PRECISELY",
      site_text: "Precisely Skin",
      type: "orders",
      status: "new",
      subject: "Order stuck",
      updated_at: "2026-12-16T03:00:00.000Z",
      created_at: "2026-12-16T03:00:00.000Z",
      channel: "email",
      assigned_to: null,
      owner_bot: "Precisely Ops",
      requester_name: "Pat Example",
      requester_email: "pat@example.com",
      body: "An order did not save.",
      health_flag: false,
      redaction_flags: []
    });
  });
  await fireLive(page);
  await expect(page.getByRole("cell", { name: "HD-NEW-009" })).toBeVisible();
  await expect(page.locator("#dsub")).toHaveText("Sign in email was resent");
  expect(page.url()).toBe(url);
  expect(hits).toEqual([]);
});

test("falls back to the 15 second label when the channel fails", async ({ page }) => {
  const hits = await openDashboard(page, { realtimeStatus: "CHANNEL_ERROR" });
  await expect(page.locator("#livestate")).toHaveText("Checking every 15 seconds");
  expect(hits).toEqual([]);
});

test("assign a ticket from the assignee picker", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dassign")).toHaveValue("");
  await page.locator("#dassign").selectOption("staff-agent");
  await expect(page.locator("#amsg")).toHaveText("Assignee updated.");
  await expect(page.locator("#dassignee")).toHaveText("agent@example.com");
  await expect(page.getByRole("cell", { name: "agent@example.com" })).toBeVisible();
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_assign_ticket").map((call) => call.args));
  expect(args).toEqual([{ p_ticket_id: "t1", p_staff_id: "staff-agent" }]);
  await page.locator("#dassign").selectOption("");
  await expect(page.locator("#amsg")).toHaveText("Ticket is unassigned.");
  const cleared = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_assign_ticket").map((call) => call.args));
  expect(cleared[1]).toEqual({ p_ticket_id: "t1", p_staff_id: null });
  await page.locator("#dassign").selectOption("staff-agent");
  await shot(page, "assignment.png");
  expect(hits).toEqual([]);
});

test("send to bot validates and submits", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#hbot")).toHaveValue("Aliquot Ops");
  await expect(page.locator("#hwake")).toHaveText("A website cannot wake a bot and Help Desk relays queued requests.");
  await expect(page.locator("#draftbox")).toBeVisible();
  await page.getByRole("button", { name: "Send to bot" }).click();
  await expect(page.locator("#hmsg")).toHaveText("What needs fixing is required.");
  await page.locator("#hneeds").fill("x".repeat(4001));
  await page.getByRole("button", { name: "Send to bot" }).click();
  await expect(page.locator("#hmsg")).toHaveText("What needs fixing must be 4000 characters or fewer.");
  await page.locator("#hneeds").fill("Reset the sign in email for this account.");
  await page.locator("#hpriority").check();
  await page.locator("#hdestructive").check();
  await expect(page.locator("#hdestnote")).toHaveText("Destructive actions still need Raf's own yes in the bot's chat.");
  await page.locator("#hform").scrollIntoViewIfNeeded();
  await shot(page, "send-to-bot.png");
  await page.getByRole("button", { name: "Send to bot" }).click();
  await expect(page.locator("#hmsg")).toHaveText("Handoff queued.");
  await expect(page.locator("#handoffs")).toContainText("Reset the sign in email for this account.");
  await expect(page.locator("#handoffs")).toContainText("Queued");
  await expect(page.locator("#handoffs")).toContainText("High priority");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_create_handoff").map((call) => call.args));
  expect(args).toEqual([{
    p_ticket_id: "t1",
    p_bot: "Aliquot Ops",
    p_ask: "Reset the sign in email for this account.",
    p_priority: true,
    p_destructive: true
  }]);
  expect(hits).toEqual([]);
});

test("owner can approve a proposed handoff", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reject" })).toBeVisible();
  await expect(page.locator("#handoffs")).toContainText("Destructive actions still need Raf's own yes in the bot's chat.");
  await expect(page.locator("#handoffs")).toContainText("Waiting on an owner to approve.");
  await expect(page.locator("#timeline")).toContainText("11:05");
  await expect(page.locator("#timeline")).toContainText("Handoff");
  await expect(page.locator("#timeline")).toContainText("Handoff proposed for Bloodwork Ops.");
  await page.locator("#handoffs").scrollIntoViewIfNeeded();
  await shot(page, "approve-flow.png");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.locator("#handoffs")).toContainText("Approved");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_decide_handoff").map((call) => call.args));
  expect(args).toEqual([{ p_handoff_id: "h1", p_decision: "approved", p_note: null }]);
  expect(hits).toEqual([]);
});

test("approve is hidden for non-owner staff", async ({ page }) => {
  const hits = await openDashboard(page, { email: "agent@example.com", userId: "auth-agent" });
  await expect(page.locator("#whotxt")).toContainText("agent");
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.locator("#handoffs")).toContainText("Proposed");
  await expect(page.locator("#handoffs")).toContainText("Waiting on an owner to approve.");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reject" })).toHaveCount(0);
  await expect(page.locator("#hform")).toBeVisible();
  expect(hits).toEqual([]);
});

test("count cards open filtered lists", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.locator("#count-new").click();
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-OLD-020" })).toHaveCount(0);
  await page.locator("#count-assigned").click();
  await expect(page.getByRole("cell", { name: "HD-BLD-014" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await page.locator("#count-overdue").click();
  await expect(page.getByRole("cell", { name: "HD-OLD-020" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await page.locator("#count-awaiting").click();
  await expect(page.locator("#qtitle")).toHaveText("Approvals");
  await expect(page.locator("#queue")).toContainText("Bloodwork Ops");
  await expect(page.locator("#queue")).toContainText("HD-BLD-014");
  await expect(page.locator("#queue")).toContainText("Waiting on an owner to approve.");
  await expect(page.locator("#queue")).toContainText("Age:");
  await shot(page, "approvals.png");
  await page.locator("#count-with-bot").scrollIntoViewIfNeeded();
  await page.locator("#count-with-bot").click();
  await expect(page.locator("#qtitle")).toHaveText("With a bot");
  await expect(page.locator("#queue")).toContainText("Check the sign in page.");
  await expect(page.locator("#queue")).toContainText("HD-ALI-001");
  await page.locator("#count-stale").click();
  await expect(page.locator("#qtitle")).toHaveText("Stale");
  await expect(page.locator("#queue")).toContainText("Stale");
  await expect(page.locator("#queue")).toContainText("Check the sign in page.");
  await shot(page, "stale-cancel.png");
  expect(hits).toEqual([]);
});

test("approvals reject requires a reason and destructive approve confirms", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.locator("#count-awaiting").click();
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.locator("#herr-h1")).toHaveText("A reason is required.");
  await page.locator("#hnote-h1").fill("Wrong bot for this report.");
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.locator("#toast")).toHaveText("Handoff rejected.");
  const rejected = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_decide_handoff").map((call) => call.args));
  expect(rejected).toEqual([{ p_handoff_id: "h1", p_decision: "rejected", p_note: "Wrong bot for this report." }]);
  await page.evaluate(() => {
    const row = window.__hdMock.handoffs.find((item) => item.id === "h1");
    row.status = "proposed";
    row.decision_note = null;
  });
  await page.locator("#count-awaiting").click();
  let confirmed = "";
  page.once("dialog", async (dialog) => {
    confirmed = dialog.message();
    await dialog.dismiss();
  });
  await page.getByRole("button", { name: "Approve" }).click();
  expect(confirmed).toBe("This does not authorise the action. Raf still confirms destructive work in the bot's own chat.");
  const afterDismiss = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_decide_handoff" && call.args.p_decision === "approved").length);
  expect(afterDismiss).toBe(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#hnote-h1").fill("Approved to relay.");
  await page.getByRole("button", { name: "Approve" }).click();
  const approved = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_decide_handoff" && call.args.p_decision === "approved").map((call) => call.args));
  expect(approved).toEqual([{ p_handoff_id: "h1", p_decision: "approved", p_note: "Approved to relay." }]);
  expect(hits).toEqual([]);
});

test("cancel needs a reason and rejected handoffs can be queued again", async ({ page }) => {
  const hits = await openDashboard(page);
  await page.locator("#count-stale").click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Confirm cancel" }).click();
  await expect(page.locator("#herr-h-stale")).toHaveText("A reason is required.");
  await page.locator("#hcancel-h-stale textarea").fill("The visitor fixed it.");
  await page.getByRole("button", { name: "Confirm cancel" }).click();
  await expect(page.locator("#toast")).toHaveText("Handoff cancelled.");
  const cancelled = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_cancel_handoff").map((call) => call.args));
  expect(cancelled).toEqual([{ p_handoff_id: "h-stale", p_reason: "The visitor fixed it." }]);

  await page.getByRole("button", { name: "Tickets" }).click();
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await page.locator("#hnote-h1").fill("Not yet.");
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByRole("button", { name: "Re-queue" })).toBeVisible();
  await page.getByRole("button", { name: "Re-queue" }).click();
  await expect(page.locator("#hrequeue-h1 textarea")).toHaveValue("The report page returns a blank screen.");
  await page.locator("#hrequeue-h1 textarea").fill("Look at the blank report page again.");
  await page.getByRole("button", { name: "Queue again" }).click();
  await expect(page.locator("#toast")).toHaveText("Handoff queued again.");
  const requeued = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_requeue_handoff").map((call) => call.args));
  expect(requeued).toEqual([{ p_handoff_id: "h1", p_ask: "Look at the blank report page again." }]);
  expect(hits).toEqual([]);
});

test("an agent can assign a colleague and the email stays visible", async ({ page }) => {
  const hits = await openDashboard(page, { email: "agent@example.com", userId: "auth-agent" });
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dassign")).toContainText("owner@example.com");
  await expect(page.locator("#dassign")).toContainText("agent@example.com");
  await page.locator("#dassign").selectOption("staff-owner");
  await expect(page.locator("#dassignee")).toHaveText("owner@example.com");
  await expect(page.locator("#rows")).toContainText("owner@example.com");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_assign_ticket").map((call) => call.args));
  expect(args).toEqual([{ p_ticket_id: "t1", p_staff_id: "staff-owner" }]);
  expect(hits).toEqual([]);
});

test("chats tab, chat reply, email reply, customer replied and a live inbound alert", async ({ page }) => {
  const hits = await openDashboard(page);
  await expect(page.locator("#rows")).toContainText("Customer replied");
  await shot(page, "customer-replied.png");
  await page.getByRole("button", { name: "Chats" }).click();
  await expect(page.getByRole("cell", { name: "HD-CHAT-003" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await page.getByRole("cell", { name: "HD-CHAT-003" }).click();
  await expect(page.getByRole("button", { name: "Send as chat reply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send email reply" })).toHaveCount(0);
  await page.locator("#dtext").fill("Thanks, I am looking at the order.");
  await page.getByRole("button", { name: "Send as chat reply" }).click();
  await expect(page.locator("#dmsg")).toHaveText("Chat reply sent.");
  await shot(page, "chat-reply.png");
  const chatArgs = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_send_chat_reply").map((call) => call.args));
  expect(chatArgs).toEqual([{ p_ticket_id: "t-chat", p_body: "Thanks, I am looking at the order." }]);

  await page.locator("#dclose").click();
  await page.getByRole("button", { name: "Tickets" }).click();
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await page.locator("#dtext").fill("Here is the reset step.");
  await page.getByRole("button", { name: "Send email reply" }).click();
  await expect(page.locator("#dmsg")).toHaveText("Email reply sent.");
  await shot(page, "email-reply.png");
  await page.evaluate(() => { window.__hdMock.emailError = "Mailbox refused the reply."; });
  await page.getByRole("button", { name: "Send email reply" }).click();
  await expect(page.locator("#dmsg")).toHaveText("Mailbox refused the reply.");

  await page.evaluate(() => {
    window.__hdMock.channels[0].handlers[1]({
      eventType: "INSERT",
      new: { ticket_id: "t1", direction: "inbound", id: "m-live" }
    });
  });
  await expect(page.locator("#toast")).toHaveText("New reply on HD-ALI-001.");
  await expect(page.locator("tr.fresh")).toHaveCount(1);
  expect(hits).toEqual([]);
});

test("a viewer sees no write buttons", async ({ page }) => {
  const hits = await openDashboard(page, { email: "viewer@example.com", userId: "auth-viewer" });
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.locator("#assignbox")).toBeHidden();
  await expect(page.locator("#hform")).toBeHidden();
  await expect(page.locator("#draftbox")).toBeHidden();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reject" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Re-queue" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send to bot" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send email reply" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send as chat reply" })).toHaveCount(0);
  await expect(page.locator("#tupload")).toBeHidden();
  expect(hits).toEqual([]);
});

test("a ticket link opens that ticket after sign-in", async ({ page }) => {
  await openDashboard(page, null, "/admin/?ticket=t1");
  await expect(page.locator("#dtitle")).toContainText("HD-ALI-001");
  await expect(page.locator("#detail")).not.toHaveClass(/\boff\b/);
  await expect(page.locator("#apperr")).toBeHidden();
});

test("a missing ticket link says the ticket was not found", async ({ page }) => {
  await openDashboard(page, null, "/admin/?ticket=does-not-exist");
  await expect(page.locator("#apperr")).toHaveText("Ticket not found");
  await expect(page.locator("#detail")).toHaveClass(/\boff\b/);
});

test("ticket text with markup stays text", async ({ page }) => {
  const markup = "<img src=x onerror=window.__xss=1><script>window.__xss=1</script>";
  await openDashboard(page, {
    tickets: [{
      id: "t-xss",
      number: "HD-XSS-001",
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      type: "other",
      status: "open",
      subject: markup,
      body: markup,
      channel: "form",
      assigned_to: null,
      owner_bot: "Aliquot Ops",
      created_at: "2026-12-16T01:00:00.000Z",
      updated_at: "2026-12-16T01:00:00.000Z",
      requester_name: "Alex Example",
      requester_email: "alex@example.com"
    }],
    handoffs: [{
      id: "h-xss",
      ticket_id: "t-xss",
      ticket_number: "HD-XSS-001",
      bot: "Aliquot Ops",
      status: "queued",
      bot_note: markup,
      ask: "Check the page.",
      destructive: false,
      priority: false,
      is_stale: false,
      age_minutes: 5,
      created_at: "2026-12-16T01:00:00.000Z"
    }],
    timeline: [{
      ticket_id: "t-xss",
      at: "2026-12-16T01:00:00.000Z",
      kind: "message",
      actor: "owner@example.com",
      summary: markup,
      ref_id: "h-xss"
    }]
  });
  await page.getByRole("cell", { name: "HD-XSS-001" }).click();
  await expect(page.locator("#dsub")).toHaveText(markup);
  await expect(page.locator("#dbody")).toHaveText(markup);
  await expect(page.locator("#handoffs")).toContainText(markup);
  await expect(page.locator("#timeline")).toContainText(markup);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test.describe("phone width", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("open ticket, approve and send to bot", async ({ page }) => {
    await openDashboard(page);
    await page.getByRole("cell", { name: "HD-ALI-001" }).click();
    await expect(page.locator("#dtitle")).toContainText("HD-ALI-001");
    await shot(page, "phone-open-ticket.png");
    await page.locator("#hform").scrollIntoViewIfNeeded();
    await shot(page, "phone-send-to-bot.png");
    await page.locator("#dclose").click();
    await page.locator("#count-awaiting").scrollIntoViewIfNeeded();
    await page.locator("#count-awaiting").click();
    await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).scrollIntoViewIfNeeded();
    await shot(page, "phone-approve.png");
  });
});

test("the admin content security policy lists the pinned script and the lock-down directives", async ({ page }) => {
  await openDashboard(page);
  const csp = await page.locator("meta[http-equiv='Content-Security-Policy']").getAttribute("content");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).toContain("script-src 'self' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js");
  expect(csp).not.toMatch(/script-src 'self' https:\/\/cdn\.jsdelivr\.net;/);
  expect(csp).toContain("connect-src 'self' https://otzizwvltiiaaimjnwzd.supabase.co wss://otzizwvltiiaaimjnwzd.supabase.co");
  expect(csp).not.toContain("frame-ancestors");
  expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  await expect(page.locator("html")).toHaveCSS("display", "block");
  const firstScript = await page.locator("head script").first().getAttribute("src");
  expect(firstScript).toBe("frame-guard.js");
});

test("services overview groups tiles and filters needs attention", async ({ page }) => {
  await openDashboard(page, { services: phaseServices() }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: /^Services/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-tickets")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Arke products" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Client platforms" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lead and promo sites" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shared infrastructure" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support" })).toBeVisible();
  await expect(page.getByText("Owner bot: Help Desk")).toBeVisible();
  await expect(page.getByText("Open tickets").first()).toBeVisible();
  await shotPhase(page, "services-overview.png");
  await page.locator("#fneed").check();
  await expect(page.getByRole("button", { name: "Arke Online Support" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Peptide Doctor" })).toBeVisible();
  await expect(page.getByRole("button", { name: "DNS and domains" })).toBeVisible();
  await page.locator("#fsvctype").selectOption("lead_site");
  await expect(page.getByRole("heading", { name: "Lead and promo sites" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Client platforms" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Peptide Doctor" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toHaveCount(0);
  const matched = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_list_services" && call.args.p_service_type === "lead_site" && call.args.p_needs_attention === true).length);
  expect(matched).toBeGreaterThan(0);
});

test("service drill-down shows metadata, a health check and scoped tickets", async ({ page }) => {
  await openDashboard(page, { services: phaseServices() }, null, true, { home: true });
  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await expect(page.locator("#svctitle")).toHaveText("Aliquot");
  await expect(page.locator("#svcmeta")).toContainText("https://aliquotcompound.com");
  await expect(page.locator("#svcmeta")).toContainText("21 Dec 2026, 12:00 am");
  await expect(page.locator("#svcmeta")).toContainText("Aliquot Ops");
  await expect(page.locator("#svcsub")).toContainText("2 open tickets");
  await expect(page.locator("#spanel")).toContainText("HD-ALI-001");
  await expect(page.locator("#healthform")).toBeVisible();
  await shotPhase(page, "service-drilldown.png");
  await page.locator("#hvstatus").selectOption("down");
  await page.locator("#hvhttp").fill("503");
  await page.locator("#hvnotes").fill("Home page did not load.");
  await page.getByRole("button", { name: "Save health check" }).click();
  await expect(page.locator("#hvmsg")).toHaveText("Health check saved.");
  await expect(page.locator("#svcbadges")).toContainText("Down");
  await page.locator("#stab-work").click();
  await expect(page.locator("#spanel")).toContainText("No work items for this service.");
  await page.locator("#stab-handoffs").click();
  await expect(page.locator("#spanel")).toContainText("HD-ALI-001");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_record_service_health").map((call) => call.args));
  expect(args[0]).toMatchObject({ p_service_id: "svc-aliquot", p_health_status: "down", p_http_status: 503, p_notes: "Home page did not load." });
});

test("create a work item, toggle its checklist, comment and upload a file", async ({ page }) => {
  await openDashboard(page, { services: phaseServices(), workItems: [], comments: [], attachments: [] });
  await page.locator("nav").getByRole("button", { name: "Work items" }).click();
  await page.locator("#wservice").selectOption("svc-aliquot");
  await page.locator("#wkind").selectOption("bug");
  await page.locator("#wpriority").selectOption("high");
  await page.locator("#wassign").selectOption("staff-agent");
  await page.locator("#wticket").selectOption("t1");
  await page.locator("#wtitle").fill("Fix the sign in email");
  await page.locator("#wdesc").fill("The email never arrives.");
  await page.locator("#wchecktext").fill("Confirm the reset email");
  await page.getByRole("button", { name: "Add checklist step" }).click();
  await page.getByRole("button", { name: "Create work item" }).click();
  await expect(page.locator("#wmsg")).toHaveText("Work item created.");
  await expect(page.locator("#wrows")).toContainText("Fix the sign in email");
  await shotPhase(page, "work-items.png");
  await page.getByRole("checkbox", { name: "Confirm the reset email" }).check();
  await expect(page.locator("#wmsg")).toHaveText("Checklist updated.");
  const updated = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_work_item").map((call) => call.args));
  expect(updated[0].p_checklist[0].done).toBe(true);
  await page.locator("#wcomment").fill("Checked on staging.");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(page.locator("#wcomments")).toContainText("Checked on staging.");
  await page.locator("#wfile").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await page.locator("#wup").click();
  await expect(page.locator("#wfmsg")).toHaveText("File uploaded.");
  await expect(page.locator("#wfiles")).toContainText("notes.txt");
  await page.getByRole("button", { name: "Download notes.txt" }).click();
  await expect(page.locator("#wfiles a")).toHaveAttribute("href", /^https:\/\/example\.test\/signed\//);
  const stored = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "storage.upload" || call.name === "staff_register_attachment" || call.name === "storage.createSignedUrl").map((call) => ({ name: call.name, args: call.args })));
  expect(stored[0].args.path).toMatch(/^work-items\/w-new-1\/notes\.txt$/);
  expect(stored[0].args.bucket).toBe("work-attachments");
  expect(stored[1].args.p_mime_type).toBe("text/plain");
  expect(stored[1].args.p_size_bytes).toBe(5);
  expect(stored[2].args.bucket).toBe("work-attachments");
  await page.locator("#wfile").setInputFiles({ name: "notes.zip", mimeType: "application/zip", buffer: Buffer.from("nope") });
  await page.locator("#wup").click();
  await expect(page.locator("#wfmsg")).toHaveText("This file type is not allowed.");
});

test("add a release log entry", async ({ page }) => {
  await openDashboard(page, { services: phaseServices(), releases: [] });
  await page.locator("nav").getByRole("button", { name: "Releases" }).click();
  await page.locator("#rservice").selectOption("svc-arke");
  await page.locator("#renv").selectOption("production");
  await page.locator("#rstatus").selectOption("deployed");
  await page.locator("#rpr").fill("https://github.com/raf-sketch/help-desk-site/pull/12");
  await page.locator("#rsha").fill("abc123def");
  await page.locator("#rdeploy").fill("https://arkehelp.com");
  await page.locator("#rnotes").fill("Sign in copy is live.");
  await page.locator("#rrollback").fill("Redeploy the previous build.");
  await page.locator("#rchecktext").fill("Open the sign in page");
  await page.getByRole("button", { name: "Add verification step" }).click();
  await page.locator("#rsave").click();
  await expect(page.locator("#rmsg")).toHaveText("Release saved.");
  await expect(page.locator("#rrows")).toContainText("Arke Online Support");
  await expect(page.locator("#rrows")).toContainText("abc123def");
  await shotPhase(page, "releases.png");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_create_release").map((call) => call.args));
  expect(args[0].p_environment).toBe("production");
  expect(args[0].p_pr_url).toBe("https://github.com/raf-sketch/help-desk-site/pull/12");
  expect(args[0].p_deploy_url).toBe("https://arkehelp.com");
  expect(args[0].p_verification_checklist[0].text).toBe("Open the sign in page");
  expect(args[0].p_rollback_note).toBe("Redeploy the previous build.");
});

test("save a maintenance template and generate due work", async ({ page }) => {
  await openDashboard(page, { services: phaseServices(), templates: [], generateCount: 2 });
  await page.locator("nav").getByRole("button", { name: "Releases" }).click();
  await page.locator("#mservice").selectOption("svc-dns");
  await page.locator("#mtitle").fill("Weekly SSL check");
  await page.locator("#mcadence").selectOption("weekly");
  await page.locator("#mbot").selectOption("Server Desk");
  await page.locator("#mdue").fill("2026-12-22T09:00");
  await page.locator("#mchecktext").fill("Read the certificate date");
  await page.getByRole("button", { name: "Add template step" }).click();
  await page.locator("#msave").click();
  await expect(page.locator("#mmsg")).toHaveText("Template saved.");
  await expect(page.locator("#mrows")).toContainText("Weekly SSL check");
  await expect(page.locator("#mrows")).toContainText("Server Desk");
  await page.locator("#mgenerate").click();
  await expect(page.locator("#mgenmsg")).toHaveText("Created 2 maintenance work items.");
  const saved = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_maintenance_template").map((call) => call.args));
  expect(saved[0].p_cadence).toBe("weekly");
  expect(saved[0].p_owner_bot).toBe("Server Desk");
  expect(saved[0].p_service_id).toBe("svc-dns");
  const generated = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_generate_due_maintenance").length);
  expect(generated).toBe(1);
});

test("workload lists open and overdue counts", async ({ page }) => {
  await openDashboard(page, {
    services: phaseServices(),
    workload: [
      { staff_id: "staff-owner", email: "owner@example.com", role: "owner", open_tickets: 2, overdue_tickets: 1, open_work_items: 3, overdue_work_items: 0 },
      { staff_id: "staff-agent", email: "agent@example.com", role: "agent", open_tickets: 1, overdue_tickets: 0, open_work_items: 1, overdue_work_items: 1 }
    ]
  });
  await page.locator("nav").getByRole("button", { name: "Workload" }).click();
  await expect(page.locator("#loadrows")).toContainText("owner@example.com");
  await expect(page.locator("#loadrows")).toContainText("agent@example.com");
  await expect(page.locator("#loadrows")).toContainText("Owner");
  await expect(page.getByRole("cell", { name: "3", exact: true })).toBeVisible();
  await shotPhase(page, "workload.png");
});

test("send a work item to a bot and show result links", async ({ page }) => {
  const services = phaseServices();
  const workItems = [{
    id: "w1",
    service_id: "svc-aliquot",
    service_code: "ALIQUOT",
    service_name: "Aliquot",
    kind: "change",
    title: "Refresh the sign in copy",
    description: "Update the reset instructions.",
    status: "in_progress",
    priority: "normal",
    assigned_to: "staff-owner",
    assigned_to_email: "owner@example.com",
    checklist: [],
    ticket_id: null
  }];
  const handoffs = [{
    id: "h-work",
    ticket_id: null,
    work_item_id: "w1",
    work_item_title: "Refresh the sign in copy",
    service_id: "svc-aliquot",
    service_name: "Aliquot",
    bot: "Repo Desk",
    status: "proposed",
    ask: "Open a pull request for the sign in copy.",
    priority: true,
    destructive: false,
    parent_handoff_id: null,
    step_order: 1,
    progress_note: "Branch is ready.",
    result_links: {
      pr_url: "https://github.com/raf-sketch/help-desk-site/pull/12",
      deploy_url: "https://arkehelp.com",
      lovable_url: "https://lovable.dev/projects/abc",
      cloudflare_url: "https://dash.cloudflare.com/example",
      evidence_paths: ["https://example.com/evidence.txt"],
      bad: "http://evil.example/nope"
    },
    bot_note: "Waiting on an owner.",
    is_stale: false,
    age_minutes: 15,
    created_at: "2026-12-17T01:00:00.000Z"
  }, {
    id: "h-progress",
    ticket_id: null,
    work_item_id: "w1",
    work_item_title: "Refresh the sign in copy",
    service_id: "svc-aliquot",
    service_name: "Aliquot",
    bot: "Cursor Desk",
    status: "in_progress",
    ask: "Check the deploy preview.",
    priority: false,
    destructive: false,
    parent_handoff_id: "h-work",
    step_order: 2,
    progress_note: "Preview is up.",
    result_links: { pr_url: "https://github.com/raf-sketch/help-desk-site/pull/12" },
    bot_note: null,
    is_stale: false,
    age_minutes: 5,
    created_at: "2026-12-17T01:20:00.000Z"
  }];
  await openDashboard(page, { services: services, workItems: workItems, handoffs: handoffs });
  await page.locator("nav").getByRole("button", { name: "Work items" }).click();
  await page.getByRole("cell", { name: "Refresh the sign in copy" }).click();
  await expect(page.locator("#whlist")).toContainText("Branch is ready.");
  await expect(page.locator("#whlist")).toContainText("Work item: Refresh the sign in copy");
  await expect(page.locator("#whlist a", { hasText: "Pull request" }).first()).toHaveAttribute("href", /^https:\/\//);
  await expect(page.locator("#whlist a", { hasText: "Cloudflare" })).toHaveAttribute("href", "https://dash.cloudflare.com/example");
  await expect(page.locator("#whlist")).not.toContainText("evil.example");
  await page.locator("#whbot").selectOption("BTI");
  await page.locator("#whask").fill("Chain a follow up check.");
  await page.locator("#whparent").selectOption("h-work");
  await page.locator("#whstep").fill("2");
  await page.locator("#whsend").click();
  await expect(page.locator("#whmsg")).toHaveText("Handoff queued.");
  await expect(page.locator("#whlist")).toContainText("Chain a follow up check.");
  await shotPhase(page, "work-item-handoff.png");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_create_work_item_handoff").map((call) => call.args));
  expect(args).toEqual([{
    p_work_item_id: "w1",
    p_bot: "BTI",
    p_ask: "Chain a follow up check.",
    p_priority: false,
    p_destructive: false,
    p_parent_handoff_id: "h-work",
    p_step_order: 2
  }]);
  await page.locator("nav").getByRole("button", { name: "Approvals" }).click();
  await expect(page.locator("#queue")).toContainText("Work item: Refresh the sign in copy");
  await expect(page.locator("#queue")).toContainText("Branch is ready.");
  await expect(page.locator("#queue a", { hasText: "Lovable" })).toHaveAttribute("href", "https://lovable.dev/projects/abc");
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
  await page.locator("nav").getByRole("button", { name: "With a bot" }).click();
  await expect(page.locator("#queue")).toContainText("Preview is up.");
  await expect(page.locator("#queue")).toContainText("Step 2");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("a non owner does not see work item approval buttons", async ({ page }) => {
  await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    services: phaseServices(),
    handoffs: [{
      id: "h-work",
      ticket_id: null,
      work_item_id: "w1",
      work_item_title: "Refresh the sign in copy",
      service_name: "Aliquot",
      bot: "Repo Desk",
      status: "proposed",
      ask: "Open a pull request for the sign in copy.",
      progress_note: "Branch is ready.",
      result_links: { pr_url: "https://github.com/raf-sketch/help-desk-site/pull/12" },
      destructive: false,
      priority: false,
      is_stale: false,
      age_minutes: 4,
      created_at: "2026-12-17T01:00:00.000Z"
    }]
  });
  await page.locator("nav").getByRole("button", { name: "Approvals" }).click();
  await expect(page.locator("#queue")).toContainText("Branch is ready.");
  await expect(page.locator("#queue")).toContainText("Work item: Refresh the sign in copy");
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reject" })).toHaveCount(0);
});

test("the admin page stays hidden when another origin frames it", async ({ page }) => {
  const parent = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", connection: "close" });
    res.end("<!DOCTYPE html><title>frame parent</title><iframe id=\"f\" src=\"http://127.0.0.1:4173/admin/\" width=\"900\" height=\"700\"></iframe>");
  });
  await new Promise((resolve) => parent.listen(0, "127.0.0.1", resolve));
  const port = parent.address().port;
  try {
    await openDashboard(page, null, "http://127.0.0.1:" + port + "/", false);
    await expect(page).toHaveURL(new RegExp("127\\.0\\.0\\.1:" + port));
    const frame = page.frameLocator("#f");
    await expect(frame.locator("html")).toHaveCSS("display", "none");
    await expect(frame.locator("#app")).toBeHidden();
  } finally {
    parent.closeAllConnections();
    await new Promise((resolve) => parent.close(resolve));
  }
});
