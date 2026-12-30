const fs = require("fs");
const http = require("http");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const shotDir = path.join(__dirname, "..", "docs", "screenshots", "1217-hd-1");
const phaseDir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-1");
const publicDir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-6");
const phase3Dir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-3");
const jobsDir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-10");
const phase5Dir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-11");
const missionDir = path.join(__dirname, "..", "docs", "screenshots", "1218-hd-14");
const missionV2Dir = path.join(__dirname, "..", "docs", "screenshots", "1218-rd-01");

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
    if (req.url().includes("supabase.co") && !req.url().includes("/functions/v1/billing-entitlements") && !req.url().includes("/functions/v1/staff-invite-client-user") && !req.url().includes("/functions/v1/staff-run-journey-now") && !req.url().includes("/functions/v1/staff-journey-evidence-url") && !req.url().includes("/storage/v1/object/sign/journey-evidence/")) hits.push(req.url());
  });
  const initial = dashboardState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      if (initial.billingEntitlementsError) {
        return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false }) });
      }
      if (Object.prototype.hasOwnProperty.call(initial, "billingEntitlements")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(initial.billingEntitlements)
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, account_id: null, plan: null, subscription: null })
      });
    }
    if (url.includes("/functions/v1/staff-invite-client-user")) {
      let body = {};
      try { body = request.postDataJSON() || {}; } catch (err) { body = {}; }
      initial.inviteCalls = initial.inviteCalls || [];
      initial.inviteCalls.push({ headers: request.headers(), body: body });
      await page.evaluate((payload) => {
        window.__hdMock.inviteCalls = window.__hdMock.inviteCalls || [];
        window.__hdMock.inviteCalls.push(payload);
      }, { headers: request.headers(), body: body });
      if (initial.inviteMissing) {
        return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "not_found" }) });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(initial.inviteResponse || { ok: true, email_sent: body.resend_only ? true : initial.emailSent !== false, warning: initial.emailSent === false ? "Invite saved, but the email was not sent." : null })
      });
    }
    if (url.includes("/functions/v1/staff-run-journey-now")) {
      let body = {};
      try { body = request.postDataJSON() || {}; } catch (err) { body = {}; }
      initial.runNowCalls = initial.runNowCalls || [];
      initial.runNowCalls.push(body);
      await page.evaluate((payload) => {
        window.__hdMock.runNowCalls = window.__hdMock.runNowCalls || [];
        window.__hdMock.runNowCalls.push(payload);
      }, body);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, mode: initial.runNowMode || initial.runNowStatus || "queued", journey_id: body.journey_id })
      });
    }
    if (url.includes("/functions/v1/staff-journey-evidence-url")) {
      let body = {};
      try { body = request.postDataJSON() || {}; } catch (err) { body = {}; }
      const origin = initial.evidenceOrigin || "https://otzizwvltiiaaimjnwzd.supabase.co";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          url: origin + "/storage/v1/object/sign/journey-evidence/" + encodeURIComponent(body.run_id || "run") + ".webp?token=test",
          expires_in: 120
        })
      });
    }
    if (url.includes("/storage/v1/object/sign/journey-evidence/")) {
      return route.fulfill({ status: 200, contentType: "image/webp", body: "img" });
    }
    if (url.includes("/functions/v1/staff-attachment-url")) {
      let body = {};
      try { body = request.postDataJSON() || {}; } catch (err) { body = {}; }
      if (initial.failAttachmentUrl) {
        return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ ok: false, error: "server" }) });
      }
      const attachment = (initial.ticketAttachments || []).filter((row) => row.id === body.attachment_id)[0];
      const filename = (attachment && attachment.original_filename) || "file";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/ticket-attachments/" + encodeURIComponent(filename) + "?token=test",
          filename: filename,
          mime_type: (attachment && attachment.mime_type) || "application/octet-stream",
          size_bytes: (attachment && attachment.size_bytes) || 0,
          expires_in: 60
        })
      });
    }
    if (url.includes("/storage/v1/object/sign/ticket-attachments/")) {
      return route.fulfill({
        status: 200,
        contentType: "application/octet-stream",
        headers: { "Content-Disposition": "attachment; filename=\"download\"" },
        body: "file"
      });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("@supabase/supabase-js") || url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/,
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

async function shotPhase3(page, name, options) {
  fs.mkdirSync(phase3Dir, { recursive: true });
  await page.screenshot({ path: path.join(phase3Dir, name), fullPage: !(options && options.viewport) });
}

async function expectNoOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectViewportFits(page) {
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBe(true);
}

async function shotPublic(page, name) {
  fs.mkdirSync(publicDir, { recursive: true });
  await page.screenshot({ path: path.join(publicDir, name) });
}

async function shotJobs(page, name) {
  fs.mkdirSync(jobsDir, { recursive: true });
  await page.screenshot({ path: path.join(jobsDir, name) });
}

async function shotPhase5(page, name) {
  fs.mkdirSync(phase5Dir, { recursive: true });
  await page.screenshot({ path: path.join(phase5Dir, name), fullPage: false });
}

async function settleServiceDrawer(page) {
  await page.locator("#svcedit").evaluate((el) => new Promise((resolve) => {
    function ready() {
      const box = el.getBoundingClientRect();
      return box.width > 300 && box.left >= 0 && box.right <= window.innerWidth + 1;
    }
    if (ready()) {
      resolve();
      return;
    }
    const timer = setInterval(() => {
      if (ready()) {
        clearInterval(timer);
        resolve();
      }
    }, 40);
    setTimeout(() => {
      clearInterval(timer);
      resolve();
    }, 800);
  }));
}

function monitorServices() {
  const markup = "<img src=x onerror=window.__xss=1>";
  return [
    {
      id: "svc-bot",
      code: "ARKEBOT",
      name: "Arke Bot",
      service_type: "arke_product",
      owner_bot: "Arke Bot",
      health_status: "unknown",
      active: true,
      monitoring_paused: true,
      sentry_project_slug: "arke-bot",
      needs_attention: false,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0
    },
    {
      id: "svc-help",
      code: "ARKEHELP",
      name: "Arke Online Support",
      service_type: "arke_product",
      owner_bot: "Help Desk",
      health_status: "healthy",
      active: true,
      monitoring_paused: false,
      sentry_project_slug: "arke-help",
      needs_attention: false,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0
    },
    {
      id: "svc-xss",
      code: "XSSBOT",
      name: "Markup bot",
      service_type: "shared_infra",
      owner_bot: "Site Security",
      health_status: "unknown",
      active: true,
      monitoring_paused: true,
      sentry_project_slug: markup,
      needs_attention: false,
      open_tickets: 0,
      open_work_items: 0,
      active_handoffs: 0,
      pending_approvals: 0,
      overdue_maintenance: 0
    }
  ];
}

function serviceCard(page, name) {
  return page.locator("article.tile", { has: page.getByRole("button", { name: name, exact: true }) });
}

async function showNav(page, name) {
  const btn = page.locator("nav").getByRole("button", { name });
  if (!(await btn.isVisible())) await page.locator("#menu").click();
  await btn.click();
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
  const hits = await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    tickets: dashboardState().tickets.map((ticket) => ticket.id === "t2" ? Object.assign({}, ticket, { assigned_to: "staff-agent", assigned_to_email: "agent@example.com" }) : ticket)
  });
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
  expect(confirmed).toBe("This does not authorise the action; Raf confirms in the bot chat");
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

test("an agent cannot assign a colleague or open unassigned tickets", async ({ page }) => {
  const hits = await openDashboard(page, { email: "agent@example.com", userId: "auth-agent" });
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "HD-BLD-014" })).toHaveCount(0);
  await showNav(page, /^Chats/);
  await expect(page.getByRole("cell", { name: "HD-CHAT-003" })).toBeVisible();
  await page.getByRole("cell", { name: "HD-CHAT-003" }).click();
  await expect(page.locator("#assignbox")).toBeHidden();
  await expect(page.locator("#dassign")).toBeHidden();
  await expect(page.getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(page.locator("#rows").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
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
  const hits = await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    tickets: dashboardState().tickets.map((ticket) => ticket.id === "t2" ? Object.assign({}, ticket, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : ticket)
  });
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

test("staff ticket timeline shows inbound email body text instead of the channel label", async ({ page }) => {
  const markup = "Please reset access <script>window.__xss=1</script>";
  await openDashboard(page, {
    tickets: [{
      id: "t-mail",
      number: "HD-MAIL-001",
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      type: "login",
      status: "new",
      subject: "Cannot sign in",
      body: markup,
      channel: "email",
      assigned_to: null,
      requester_name: "Alex Example",
      requester_email: "alex@example.com"
    }],
    timeline: [{
      ticket_id: "t-mail",
      at: "2026-12-16T01:00:00.000Z",
      kind: "message",
      actor: "alex@example.com",
      summary: "inbound email",
      body_text: markup,
      ref_id: "m-mail"
    }],
    messages: [{
      id: "m-mail",
      ticket_id: "t-mail",
      direction: "inbound",
      channel: "email",
      body: markup,
      created_at: "2026-12-16T01:00:00.000Z"
    }]
  });
  await page.getByRole("cell", { name: "HD-MAIL-001" }).click();
  await expect(page.locator("#timeline")).toContainText(markup);
  await expect(page.locator("#timeline")).toContainText("inbound email");
  await expect(page.locator("#timeline")).not.toHaveText(/^inbound email$/);
  expect(await page.locator("#timeline").innerText()).toContain(markup);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  expect(await page.locator("#timeline").evaluate((node) => node.innerHTML.includes("<script>"))).toBe(false);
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
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toContain("cdn.jsdelivr.net");
  expect(csp).not.toMatch(/script-src[^;]*https?:/);
  expect(csp).toContain("connect-src 'self' https://otzizwvltiiaaimjnwzd.supabase.co wss://otzizwvltiiaaimjnwzd.supabase.co https://*.ingest.us.sentry.io");
  expect(csp).not.toContain("frame-ancestors");
  expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  await expect(page.locator("html")).toHaveCSS("display", "block");
  const firstScript = await page.locator("head script").first().getAttribute("src");
  expect(firstScript).toMatch(/^frame-guard\.js\?v=[a-f0-9]{10}$/);
});

test("services overview groups tiles and filters needs attention", async ({ page }) => {
  await openDashboard(page, { services: phaseServices() }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(page.locator("nav").getByRole("button", { name: /^Services/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-tickets")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Arke products" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Client platforms" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lead and promo sites" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shared infrastructure" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toBeVisible();
  await expect(page.getByText("Owner bot: Help Desk")).toBeVisible();
  await expect(page.locator("#v-services").getByText("Open tickets").first()).toBeVisible();
  await shotPhase(page, "services-overview.png");
  await page.locator("#fneed").check();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "DNS and domains" })).toBeVisible();
  await page.locator("#fsvctype").selectOption("lead_site");
  await expect(page.getByRole("heading", { name: "Lead and promo sites" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Client platforms" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toHaveCount(0);
  const matched = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_list_services" && call.args.p_service_type === "lead_site" && call.args.p_needs_attention === true).length);
  expect(matched).toBeGreaterThan(0);
});

test("service drill-down shows metadata, a health check and scoped tickets", async ({ page }) => {
  await openDashboard(page, { services: phaseServices() }, null, true, { home: true });
  await showNav(page, /^Services/);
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
  expect(stored[0].args.path).toMatch(/^work-items\/w-new-1\/\d+-[A-Za-z0-9]+-notes\.txt$/);
  expect(stored[1].args.p_file_name).toBe("notes.txt");
  expect(stored[1].args.p_storage_path).toBe(stored[0].args.path);
  expect(stored[2].args.options).toEqual({ download: "notes.txt" });
  await page.getByRole("button", { name: "Download notes.txt" }).click();
  await expect(page.locator("#wfiles a")).toHaveCount(1);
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
    workItems: [{
      id: "w1",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: "Refresh the sign in copy",
      status: "in_progress",
      kind: "change",
      priority: "normal",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      checklist: []
    }],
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
  }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: "Approvals" })).toHaveCount(0);
  await showNav(page, "Work items");
  await page.locator("#wrows tr", { hasText: "Refresh the sign in copy" }).click();
  await expect(page.locator("#whlist")).toContainText("Branch is ready.");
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

function phaseProject() {
  return {
    id: "prj-1",
    service_id: "svc-aliquot",
    service_code: "ALIQUOT",
    service_name: "Aliquot",
    name: "Sign in refresh",
    summary: "Refresh the sign in journey.",
    status: "active",
    owner_id: "staff-owner",
    owner_name: "owner@example.com",
    target_date: "2026-12-31",
    total_items: 4,
    done_items: 1,
    open_items: 2,
    blocked_items: 1,
    overdue_items: 1,
    percent_complete: 25,
    created_at: "2026-12-18T01:00:00.000Z",
    updated_at: "2026-12-18T01:00:00.000Z"
  };
}

test("projects list, service drill-down and add work item to a project", async ({ page }) => {
  const project = phaseProject();
  await openDashboard(page, { services: phaseServices(), projects: [project], workItems: [] }, null, true, { home: true });
  await page.locator("nav").getByRole("button", { name: "Projects" }).click();
  await expect(page.locator("#prows")).toContainText("Sign in refresh");
  await expect(page.locator("#prows")).toContainText("25% complete");
  await expect(page.locator("#prows")).toContainText("2 open, 1 blocked, 1 overdue");
  await expect(page.locator("#prows")).toContainText("owner@example.com");
  await expect(page.locator("#prows")).toContainText("2026-12-31");
  await expect(page.locator("#prows [role=progressbar]")).toHaveAttribute("aria-valuenow", "25");
  await shotPhase3(page, "projects.png");
  await page.locator("nav").getByRole("button", { name: /^Services/ }).click();
  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await page.locator("#stab-projects").click();
  await expect(page.locator("#spanel")).toContainText("Sign in refresh");
  await expect(page.locator("#spanel")).toContainText("25% complete");
  await page.locator("#spanel").getByRole("button", { name: "Add work item to project" }).click();
  await expect(page.locator("#v-work")).toBeVisible();
  await expect(page.locator("#wproject")).toHaveValue("prj-1");
  await expect(page.locator("#wservice")).toHaveValue("svc-aliquot");
  await page.locator("#wkind").selectOption("bug");
  await page.locator("#wtitle").fill("Reset copy for the project");
  await page.getByRole("button", { name: "Create work item" }).click();
  await expect(page.locator("#wmsg")).toHaveText("Work item created.");
  const created = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_create_work_item").map((call) => call.args));
  expect(created[0].p_project_id).toBe("prj-1");
  expect(created[0].p_service_id).toBe("svc-aliquot");
  expect(created[0].p_title).toBe("Reset copy for the project");
});

test("tickets and work items search and paginate on the server", async ({ page }) => {
  const tickets = [];
  for (let i = 1; i <= 55; i++) {
    const n = String(i).padStart(3, "0");
    tickets.push({
      id: "p" + i,
      number: "HD-P-" + n,
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      site_code: "ALIQUOT",
      type: "login",
      status: "new",
      subject: i === 55 ? "Zebra needle" : "Batch subject " + n,
      updated_at: new Date(Date.UTC(2026, 11, 18, 0, 0, 55 - i)).toISOString(),
      created_at: "2026-12-18T00:00:00.000Z",
      channel: "email",
      assigned_to: null,
      requester_email: "alex@example.com",
      routed_to: i === 1 ? "Aliquot Ops" : null,
      routed_at: i === 1 ? "2026-12-18T01:00:00.000Z" : null,
      routing_failed: i === 1
    });
  }
  const workItems = [];
  for (let i = 1; i <= 51; i++) {
    workItems.push({
      id: "ww" + i,
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: i === 51 ? "Last queued task" : "Task " + i,
      description: i === 51 ? "unique quartz phrase" : "Ordinary description",
      kind: "bug",
      status: "backlog",
      priority: "normal",
      project_name: "Sign in refresh"
    });
  }
  await openDashboard(page, { services: phaseServices(), tickets: tickets, workItems: workItems });
  await expect(page.locator("#count")).toHaveText("Showing 1-50 of 55");
  await expect(page.getByRole("cell", { name: "HD-P-001" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "HD-P-055" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "HD-P-001" }).locator("xpath=ancestor::tr")).toContainText("Routing failed");
  await page.getByRole("cell", { name: "HD-P-001" }).click();
  await expect(page.locator("#drouted")).toHaveText("Aliquot Ops");
  await expect(page.locator("#droutedat")).toContainText("2026");
  await page.locator("#dclose").click();
  await page.locator("#tnext").click();
  await expect(page.locator("#count")).toHaveText("Showing 51-55 of 55");
  await expect(page.getByRole("cell", { name: "HD-P-055" })).toBeVisible();
  await page.locator("#fq").fill("Zebra needle");
  await expect(page.locator("#count")).toHaveText("Showing 1-1 of 1");
  await expect(page.getByRole("cell", { name: "HD-P-055" })).toBeVisible();
  const search = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_search_tickets" && call.args.p_query === "Zebra needle").map((call) => call.args));
  expect(search[0].p_limit).toBe(50);
  expect(search[0].p_offset).toBe(0);

  await page.locator("nav").getByRole("button", { name: "Work items" }).click();
  await expect(page.locator("#wcount")).toHaveText("Showing 1-50 of 51");
  await expect(page.locator("#wrows")).toContainText("Task 1");
  await expect(page.locator("#wrows")).not.toContainText("Last queued task");
  await page.locator("#wnext").click();
  await expect(page.locator("#wcount")).toHaveText("Showing 51-51 of 51");
  await expect(page.locator("#wrows")).toContainText("Last queued task");
  await page.locator("#wq").fill("unique quartz phrase");
  await expect(page.locator("#wcount")).toHaveText("Showing 1-1 of 1");
  const workSearch = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_search_work_items" && call.args.p_query === "unique quartz phrase").map((call) => call.args));
  expect(workSearch[0].p_limit).toBe(50);
  expect(workSearch[0].p_project_id).toBe(null);
});

test("service health history and expiry badges", async ({ page }) => {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const services = phaseServices();
  const aliquot = services.find((row) => row.id === "svc-aliquot");
  aliquot.ssl_expires_at = new Date(now + 3 * day).toISOString();
  aliquot.domain_expires_at = new Date(now + 20 * day).toISOString();
  await openDashboard(page, {
    services: services,
    healthChecks: [{
      id: "hc-1",
      service_id: "svc-aliquot",
      health_status: "degraded",
      http_status: 503,
      response_ms: 1800,
      notes: "Home page was slow.",
      checked_by_name: "owner@example.com",
      checked_at: "2026-12-17T01:00:00.000Z"
    }, {
      id: "hc-old",
      service_id: "svc-arke",
      health_status: "healthy",
      http_status: 200,
      response_ms: 80,
      notes: "Other service.",
      checked_at: "2026-12-17T02:00:00.000Z"
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await expect(page.locator("#svcbadges")).toContainText("SSL:");
  await expect(page.locator("#svcbadges .b-expiry-red")).toContainText("SSL:");
  await expect(page.locator("#svcbadges .b-amber")).toContainText("Domain:");
  await expect(page.locator("#healthhistory")).toContainText("Home page was slow.");
  await expect(page.locator("#healthhistory")).toContainText("503");
  await expect(page.locator("#healthhistory")).toContainText("1800 ms");
  await expect(page.locator("#healthhistory")).toContainText("Degraded");
  await expect(page.locator("#healthhistory")).not.toContainText("Other service.");
  const args = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_list_service_health_checks").map((call) => call.args));
  expect(args[0]).toEqual({ p_service_id: "svc-aliquot", p_limit: 20 });
  await shotPhase3(page, "service-health-history.png");
});

test("handoff events, close warning and destructive approval copy", async ({ page }) => {
  await openDashboard(page, {
    handoffEvents: [{
      id: "ev-1",
      handoff_id: "h1",
      ticket_id: "t2",
      bot: "Bloodwork Ops",
      event_type: "proposed",
      actor_type: "bot",
      actor_label: "Bloodwork Ops",
      note: "Internal handoff note",
      created_at: "2026-12-16T01:06:00.000Z"
    }, {
      id: "ev-w",
      handoff_id: "h-work",
      work_item_id: "w1",
      bot: "Repo Desk",
      event_type: "in_progress",
      actor_type: "staff",
      actor_label: "owner@example.com",
      note: "Internal work note",
      created_at: "2026-12-17T01:05:00.000Z"
    }],
    services: phaseServices(),
    workItems: [{
      id: "w1",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: "Refresh the sign in copy",
      status: "in_progress",
      kind: "change",
      priority: "normal",
      open_handoffs: 2,
      checklist: []
    }]
  });
  await page.evaluate(() => {
    const ticket = window.__hdMock.tickets.find((row) => row.id === "t2");
    ticket.open_handoffs = 2;
  });
  await page.locator("#fclear").click();
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.locator("#hevents")).toContainText("Proposed");
  await expect(page.locator("#hevents")).toContainText("Internal handoff note");
  await expect(page.locator("#hevents")).toContainText("Bloodwork Ops");
  let warning = "";
  page.once("dialog", async (dialog) => {
    warning = dialog.message();
    await dialog.dismiss();
  });
  await page.locator("#dstatus").selectOption("closed");
  expect(warning).toBe("This ticket still has open handoffs. Close it anyway?");
  const statusCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_set_ticket_status").length);
  expect(statusCalls).toBe(0);
  await page.locator("#dclose").click();

  await page.locator("nav").getByRole("button", { name: "Work items" }).click();
  await page.getByRole("cell", { name: "Refresh the sign in copy" }).click();
  await expect(page.locator("#wevents")).toContainText("Internal work note");
  await expect(page.locator("#wevents")).toContainText("In progress");
  await page.locator("#wstatus").selectOption("done");
  let workWarning = "";
  page.once("dialog", async (dialog) => {
    workWarning = dialog.message();
    await dialog.dismiss();
  });
  await page.getByRole("button", { name: "Save work item" }).click();
  expect(workWarning).toBe("This work item still has open handoffs. Close it anyway?");
  await expect(page.locator("#wmsg")).toHaveText("Status was not changed.");

  await page.evaluate(() => { window.__hdMock.rpcError = { staff_create_handoff: "target_closed" }; });
  await page.locator("nav").getByRole("button", { name: /^Tickets/ }).click();
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await page.locator("#hneeds").fill("Reset the sign in email.");
  await page.getByRole("button", { name: "Send to bot" }).click();
  await expect(page.locator("#hmsg")).toContainText("That ticket or work item is already closed.");
  await expect(page.locator("#hmsg").getByRole("button", { name: "Retry" })).toBeVisible();
  await page.evaluate(() => { delete window.__hdMock.rpcError; });
  await page.locator("#hmsg").getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("#hmsg")).toHaveText("Handoff queued.");
});

test("staff alerts and soft disable stay on the update rpc", async ({ page }) => {
  await openDashboard(page);
  await page.locator("nav").getByRole("button", { name: "Staff" }).click();
  await page.getByRole("checkbox", { name: "Notify agent@example.com about new tickets" }).check();
  await expect(page.locator("#umsg")).toHaveText("New ticket alerts on.");
  await page.getByRole("button", { name: "Disable agent@example.com" }).click();
  await expect(page.locator("#umsg")).toHaveText("Staff member disabled.");
  await expect(page.getByRole("button", { name: "Re-enable agent@example.com" })).toBeVisible();
  const updates = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_staff_member").map((call) => call.args));
  expect(updates).toEqual([
    { p_staff_id: "staff-agent", p_notify_on_new_ticket: true },
    { p_staff_id: "staff-agent", p_active: false }
  ]);
  const removed = await page.evaluate(() => (window.__hdMock.calls || []).filter((call) => call.op === "delete").length);
  expect(removed).toBe(0);
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
});

test("operations status is owner only and can generate due maintenance", async ({ page }) => {
  await openDashboard(page, { services: phaseServices(), generateCount: 2 }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(page.locator("#ops-card")).toBeVisible();
  await expect(page.locator("#ops-card")).toContainText("Alerts timer: Off");
  await expect(page.locator("#ops-card")).toContainText("Health check timer: Off");
  await expect(page.locator("#ops-card")).toContainText("Handoff webhook: Off");
  await expect(page.locator("#ops-card")).toContainText("2 due maintenance items");
  await page.getByRole("button", { name: "Generate due maintenance items now" }).click();
  await expect(page.locator("#ops-msg")).toHaveText("Created 2 maintenance work items.");
  const generated = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_generate_due_maintenance").length);
  expect(generated).toBe(1);
});

test("agents and viewers do not see operations status", async ({ page }) => {
  await openDashboard(page, { email: "agent@example.com", userId: "auth-agent", services: phaseServices() }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(page.locator("#v-services")).toBeVisible();
  await expect(page.locator("#ops-card")).toBeHidden();
  const agentCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_ops_status").length);
  expect(agentCalls).toBe(0);
  await page.goto("about:blank");
  await openDashboard(page, { email: "viewer@example.com", userId: "auth-viewer", services: phaseServices() }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(page.locator("#ops-card")).toBeHidden();
});

test("a viewer auto-refreshes, hides internal notes, and can retry stale counts", async ({ page }) => {
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    failRpc: { staff_dashboard_counts: "forbidden" },
    tickets: dashboardState().tickets.map((ticket) => ticket.id === "t2" ? Object.assign({}, ticket, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : ticket),
    handoffEvents: [{
      id: "ev-1",
      handoff_id: "h1",
      ticket_id: "t2",
      bot: "Bloodwork Ops",
      event_type: "proposed",
      actor_type: "bot",
      actor_label: "Bloodwork Ops",
      note: "Internal handoff note",
      created_at: "2026-12-16T01:06:00.000Z"
    }]
  });
  await expect(page.locator("#livestate")).toHaveText("Auto-refreshing");
  await expect(page.locator("#stalebanner")).toContainText("Counts may be out of date");
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.locator("#handoffs")).toContainText("Proposed");
  await expect(page.locator("#handoffs")).not.toContainText("Waiting on an owner to approve.");
  await expect(page.locator("#handoffs")).not.toContainText("Bot note:");
  await expect(page.locator("#hevents")).toContainText("Proposed");
  await expect(page.locator("#hevents")).not.toContainText("Internal handoff note");
  await expect(page.locator("#hform")).toBeHidden();
  await page.locator("#dclose").click();
  await page.evaluate(() => { delete window.__hdMock.failRpc; });
  await page.locator("#staleretry").click();
  await expect(page.locator("#count-new b")).toHaveText("0");
  await expect(page.locator("#stalebanner")).toBeHidden();
});

test.describe("phase 2 at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("services, approvals, work items and projects do not overflow", async ({ page }) => {
    await openDashboard(page, {
      services: phaseServices(),
      projects: [phaseProject()],
      workItems: [{
        id: "w1",
        service_id: "svc-aliquot",
        service_name: "Aliquot",
        title: "Refresh the sign in copy",
        status: "in_progress",
        kind: "change",
        priority: "normal",
        checklist: []
      }]
    }, null, true, { home: true });
    await showNav(page, /^Services/);
    await expect(page.locator("#v-services")).toBeVisible();
    await expectNoOverflow(page);
    await page.locator("#menu").click();
    await page.locator("nav").getByRole("button", { name: "Approvals" }).click();
    await expect(page.locator("#qtitle")).toHaveText("Approvals");
    await expectNoOverflow(page);
    await page.locator("#menu").click();
    await page.locator("nav").getByRole("button", { name: /^Tickets/ }).click();
    await page.getByRole("cell", { name: "HD-BLD-014" }).click();
    await expect(page.locator("#dpending")).toBeVisible();
    await expect(page.locator("#dpending").getByRole("button", { name: "Approve" })).toBeVisible();
    const pendingBox = await page.locator("#dpending").boundingBox();
    const bodyBox = await page.locator("#dbody").boundingBox();
    expect(pendingBox.y).toBeLessThan(bodyBox.y);
    await expectNoOverflow(page);
    await shotPhase3(page, "mobile-approvals-390.png", { viewport: true });
    await page.locator("#dclose").click();
    await page.locator("#menu").click();
    await page.locator("nav").getByRole("button", { name: "Work items" }).click();
    await expect(page.locator("#wrows")).toContainText("Refresh the sign in copy");
    await expectNoOverflow(page);
    await page.locator("#menu").click();
    await page.locator("nav").getByRole("button", { name: "Projects" }).click();
    await expect(page.locator("#prows")).toContainText("Sign in refresh");
    await expectNoOverflow(page);
  });
});

test.describe("public staff sign-in at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home, faq and privacy show Become a reseller without horizontal overflow", async ({ page }) => {
    await page.goto("/");
    const header = page.locator(".top").getByRole("link", { name: "Become a reseller" });
    const footer = page.locator("footer").getByRole("link", { name: "Become a reseller" });
    await expect(header).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(footer).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(page.locator("body")).not.toContainText("Staff sign in");
    await expect(page.locator("#site")).toHaveAttribute("placeholder", "Enter the website or service name");
    await expect(page.locator("#c-site")).toHaveAttribute("placeholder", "Enter the website or service name");
    const placeholders = await page.evaluate(() => [document.querySelector("#site").getAttribute("placeholder"), document.querySelector("#c-site").getAttribute("placeholder")]);
    placeholders.forEach((value) => {
      expect(value).not.toContain("Aliquot");
      expect(value).not.toContain("preciselyskin.com");
    });
    const scriptSrcs = await page.locator("script[src]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") || ""));
    scriptSrcs.forEach((src) => expect(src).not.toContain("supabase"));
    await expectViewportFits(page);

    const brand = await page.locator(".brand").boundingBox();
    const link = await header.boundingBox();
    const overlaps = link.x < brand.x + brand.width && link.x + link.width > brand.x && link.y < brand.y + brand.height && link.y + link.height > brand.y;
    expect(overlaps).toBe(false);
    expect(link.x).toBeGreaterThanOrEqual(0);
    expect(link.x + link.width).toBeLessThanOrEqual(390);
    expect(link.height).toBeGreaterThanOrEqual(44);

    for (const selector of ["#site", "#role", "#type", "#msg", "#email", "#c-site", "#c-email", "#c-msg"]) {
      const size = await page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(16);
    }
    for (const selector of ["#site", "#role", "#type", "#msg", "#email"]) {
      const height = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.locator("#send").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await page.locator("#chat-btn").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await shotPublic(page, "public-home-390.png");

    await page.locator("#chat-btn").click();
    await expect(page.locator("#chat")).toBeVisible();
    await expect(page.locator("#chat-x")).toHaveAttribute("aria-label", "Close chat");
    await expectViewportFits(page);
    const chat = await page.locator("#chat").boundingBox();
    expect(chat.x).toBeGreaterThanOrEqual(0);
    expect(chat.x + chat.width).toBeLessThanOrEqual(390);
    expect(chat.y).toBeGreaterThanOrEqual(0);
    expect(chat.y + chat.height).toBeLessThanOrEqual(844);
    expect(await page.locator("#chat-x").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await page.locator("#chat-start").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    for (const selector of ["#c-site", "#c-email", "#c-msg"]) {
      const height = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    await shotPublic(page, "public-chat-390.png");

    await page.goto("/faq/");
    await expect(page.locator(".top").getByRole("link", { name: "Become a reseller" })).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(page.locator("footer").getByRole("link", { name: "Become a reseller" })).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(page.locator("body")).not.toContainText("Staff sign in");
    const faqScripts = await page.locator("script[src]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") || ""));
    faqScripts.forEach((src) => expect(src).not.toContain("supabase"));
    await expectViewportFits(page);
    expect(await page.locator("#q").evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    expect(await page.locator("#q").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await page.locator("a.btn").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await page.locator(".top").getByRole("link", { name: "Become a reseller" }).evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await shotPublic(page, "public-faq-390.png");

    await page.goto("/privacy/");
    await expect(page.locator(".top").getByRole("link", { name: "Become a reseller" })).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(page.locator("footer").getByRole("link", { name: "Become a reseller" })).toHaveAttribute("href", "https://arke-industries.com/signup?plan=reseller");
    await expect(page.locator("body")).not.toContainText("Staff sign in");
    const privacyScripts = await page.locator("script[src]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src") || ""));
    privacyScripts.forEach((src) => expect(src).not.toContain("supabase"));
    await expectViewportFits(page);
    expect(await page.locator(".top").getByRole("link", { name: "Become a reseller" }).evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await page.locator("footer").getByRole("link", { name: "Become a reseller" }).evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await shotPublic(page, "public-privacy-390.png");
  });
});

test("signed out ?signin=google strips the query and starts Google once", async ({ page }) => {
  await openDashboard(page, { signedOut: true }, "/admin/?signin=google&from=home#kept", false);
  await expect(page.locator("#login")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window.__hdMock.oauthCalls || []).length)).toBe(1);
  const loc = await page.evaluate(() => ({ search: location.search, hash: location.hash }));
  expect(loc.search).not.toContain("signin");
  expect(loc.search).toContain("from=home");
  expect(loc.hash).toBe("#kept");
  expect(await page.evaluate(() => window.__hdMock.oauthCalls)).toEqual([
    { provider: "google", redirectTo: "https://arkehelp.com/admin/" }
  ]);
  await expect(page.locator("#app")).toBeHidden();
});

test("signed in ?signin=google opens the dashboard without Google oauth", async ({ page }) => {
  await openDashboard(page, {}, "/admin/?signin=google", true, { home: true });
  await expect(page.locator("#app")).toBeVisible();
  expect(await page.evaluate(() => location.search)).toBe("");
  expect(await page.evaluate(() => (window.__hdMock.oauthCalls || []).length)).toBe(0);
});

test("?signin=google with an oauth error does not start another redirect", async ({ page }) => {
  await openDashboard(page, { signedOut: true }, "/admin/?signin=google&error=access_denied", false);
  await expect(page.locator("#login")).toBeVisible();
  const search = await page.evaluate(() => location.search);
  expect(search).not.toContain("signin");
  expect(search).toContain("error=access_denied");
  expect(await page.evaluate(() => (window.__hdMock.oauthCalls || []).length)).toBe(0);
  await expect(page.locator("#loginerr")).toBeHidden();
});

test("a failed Google start shows the sign-in error once", async ({ page }) => {
  await openDashboard(page, { signedOut: true, oauthError: "provider failed" }, "/admin/?signin=google", false);
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#loginerr")).toHaveText("Could not start Google sign in. Please try again.");
  expect(await page.evaluate(() => location.search)).toBe("");
  expect(await page.evaluate(() => window.__hdMock.oauthCalls.length)).toBe(1);
});

function jobsWorkItems() {
  return [
    {
      id: "w-over",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: "Fix the overdue checkout",
      status: "in_progress",
      kind: "bug",
      priority: "urgent",
      assigned_to: "staff-owner",
      assigned_to_email: "owner@example.com",
      due_at: "2020-01-01T00:00:00.000Z",
      checklist: []
    },
    {
      id: "w-normal",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: "Write the release note",
      status: "backlog",
      kind: "feature",
      priority: "normal",
      assigned_to: "staff-owner",
      assigned_to_email: "owner@example.com",
      due_at: "2099-01-01T00:00:00.000Z",
      checklist: []
    },
    {
      id: "w-done",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      title: "Ship the done task",
      status: "done",
      kind: "change",
      priority: "urgent",
      assigned_to: "staff-owner",
      assigned_to_email: "owner@example.com",
      due_at: "2020-01-02T00:00:00.000Z",
      checklist: []
    },
    {
      id: "w-agent",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      title: "Review the agent queue",
      status: "in_progress",
      kind: "bug",
      priority: "urgent",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      due_at: "2020-01-01T00:00:00.000Z",
      checklist: []
    },
    {
      id: "w-free",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      title: "Triage the contact form",
      status: "backlog",
      kind: "bug",
      priority: "high",
      assigned_to: null,
      assigned_to_email: null,
      checklist: []
    }
  ];
}

function jobsProjects() {
  return [
    phaseProject(),
    {
      id: "prj-agent",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      name: "Agent rollout",
      summary: "Work owned by the agent.",
      status: "active",
      owner_id: "staff-agent",
      owner_name: "agent@example.com",
      target_date: "2026-12-20",
      total_items: 1,
      done_items: 0,
      open_items: 1,
      blocked_items: 0,
      overdue_items: 0,
      percent_complete: 0
    },
    {
      id: "prj-free",
      service_id: null,
      service_name: null,
      name: "Unowned migration",
      summary: "No owner yet.",
      status: "planned",
      owner_id: null,
      owner_name: null,
      target_date: null,
      total_items: 0,
      done_items: 0,
      open_items: 0,
      blocked_items: 0,
      overdue_items: 0,
      percent_complete: 0
    }
  ];
}

test("my jobs lists the signed-in person's work and can switch person", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openDashboard(page, {
    services: phaseServices(),
    workItems: jobsWorkItems(),
    projects: jobsProjects(),
    workload: [
      { staff_id: "staff-owner", email: "owner@example.com", role: "owner", open_tickets: 1, overdue_tickets: 1, open_work_items: 2, overdue_work_items: 1 },
      { staff_id: "staff-agent", email: "agent@example.com", role: "agent", open_tickets: 1, overdue_tickets: 0, open_work_items: 1, overdue_work_items: 1 }
    ]
  }, null, true, { home: true });
  await expect(page.locator("#n-jobs")).toHaveText("3");
  await showNav(page, "Staff");
  await expect(page.locator("#staffhint")).toHaveText("Anyone added here with their Google email can sign in and see jobs assigned to them under My jobs.");
  await showNav(page, /^My jobs/);
  await expect(page.locator("#v-jobs")).toBeVisible();
  await expect(page.locator("#jobsperson")).toHaveValue("staff-owner");
  await expect(page.locator("#jobsperson option:checked")).toHaveText("Me (owner@example.com)");
  const workTitles = page.locator("#job-work h3");
  await expect(workTitles).toHaveText(["Fix the overdue checkout", "Write the release note", "Ship the done task"]);
  await expect(page.locator("#job-work")).toContainText("Assigned: owner@example.com");
  await expect(page.locator("#job-work")).toContainText("Overdue");
  await expect(page.locator("#job-tickets")).toContainText("HD-BLD-014");
  await expect(page.locator("#job-tickets")).toContainText("Assigned: owner@example.com");
  await expect(page.locator("#job-tickets")).not.toContainText("HD-ALI-001");
  await expect(page.locator("#job-tickets")).not.toContainText("HD-CHAT-003");
  await expect(page.locator("#job-projects")).toContainText("Sign in refresh");
  await expect(page.locator("#job-projects")).toContainText("Owner: owner@example.com");
  await expect(page.locator("#job-projects")).not.toContainText("Agent rollout");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shotJobs(page, "my-jobs-desktop.png");

  await page.locator("#job-tickets").getByRole("button", { name: /^Open HD-BLD-014/ }).click();
  await expect(page.locator("#detail")).toBeVisible();
  await expect(page.locator("#dtitle")).toContainText("HD-BLD-014");
  await page.locator("#dclose").click();
  await expect(page.locator("#detail")).toHaveClass(/off/);

  await page.locator("#job-work").getByRole("combobox", { name: "Status for Fix the overdue checkout" }).selectOption("blocked");
  await expect(page.locator("#toast")).toHaveText("Status updated.");
  await expect(page.locator("#job-work")).toContainText("Blocked");
  const statusArgs = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_work_item" && call.args.p_status === "blocked").map((call) => call.args));
  expect(statusArgs[0].p_id).toBe("w-over");

  await page.locator("#jobsperson").selectOption("staff-agent");
  await expect(page.locator("#job-work h3")).toHaveText(["Review the agent queue"]);
  await expect(page.locator("#job-tickets")).toContainText("HD-CHAT-003");
  await expect(page.locator("#job-tickets")).not.toContainText("HD-BLD-014");
  await expect(page.locator("#job-projects")).toContainText("Agent rollout");
  await expect(page.locator("#job-projects")).not.toContainText("Sign in refresh");
  await expect(page.locator("#n-jobs")).toHaveText("3");

  await page.locator("#jobsperson").selectOption("unassigned");
  await expect(page.locator("#job-work h3")).toHaveText(["Triage the contact form"]);
  await expect(page.locator("#job-work")).toContainText("Unassigned");
  await expect(page.locator("#job-tickets")).toContainText("HD-ALI-001");
  await expect(page.locator("#job-tickets")).toContainText("HD-OLD-020");
  await expect(page.locator("#job-tickets")).not.toContainText("HD-BLD-014");
  await expect(page.locator("#job-projects")).toContainText("Unowned migration");
  await expect(page.locator("#job-projects")).toContainText("No owner");
  await expect(page.locator("#n-jobs")).toHaveText("3");

  await showNav(page, "Workload");
  await page.locator("#loadrows tr", { hasText: "agent@example.com" }).click();
  await expect(page.locator("#v-jobs")).toBeVisible();
  await expect(page.locator("#jobsperson")).toHaveValue("staff-agent");
  await expect(page.locator("#job-work")).toContainText("Review the agent queue");
  await expect(page.locator("#job-tickets")).toContainText("HD-CHAT-003");
});

test("inline assignment updates work items, tickets and project owners", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openDashboard(page, {
    services: phaseServices(),
    workItems: jobsWorkItems(),
    projects: jobsProjects()
  }, null, true, { home: true });
  await showNav(page, "Work items");
  const overdue = page.locator("#wrows tr", { hasText: "Fix the overdue checkout" });
  await expect(overdue).toContainText("Assigned: owner@example.com");
  const free = page.locator("#wrows tr", { hasText: "Triage the contact form" });
  await expect(free).toContainText("Unassigned");
  await page.locator("#wfassign").selectOption("me");
  await expect(page.locator("#wrows")).toContainText("Fix the overdue checkout");
  await expect(page.locator("#wrows")).not.toContainText("Triage the contact form");
  await expect(page.locator("#wrows")).not.toContainText("Review the agent queue");
  await page.locator("#wfassign").selectOption("unassigned");
  await expect(page.locator("#wrows")).toContainText("Triage the contact form");
  await expect(page.locator("#wrows")).not.toContainText("Fix the overdue checkout");
  await page.locator("#wfassign").selectOption("staff-agent");
  await expect(page.locator("#wrows")).toContainText("Review the agent queue");
  await expect(page.locator("#wrows")).not.toContainText("Triage the contact form");
  await page.locator("#wclear").click();

  await overdue.getByRole("combobox", { name: "Assign to Fix the overdue checkout" }).selectOption("staff-agent");
  await expect(overdue).toContainText("Assigned: agent@example.com");
  await overdue.getByRole("button", { name: "Assign to me" }).click();
  await expect(overdue).toContainText("Assigned: owner@example.com");
  await overdue.getByRole("combobox", { name: "Assign to Fix the overdue checkout" }).selectOption("");
  await expect(overdue).toContainText("Unassigned");
  const workArgs = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_work_item" && (call.args.p_assigned_to || call.args.p_clear_assignee)).map((call) => ({
    id: call.args.p_id,
    assigned: call.args.p_assigned_to,
    clear: call.args.p_clear_assignee
  })));
  expect(workArgs).toEqual([
    { id: "w-over", assigned: "staff-agent", clear: false },
    { id: "w-over", assigned: "staff-owner", clear: false },
    { id: "w-over", assigned: null, clear: true }
  ]);
  await page.locator("#v-work h1").evaluate((node) => node.scrollIntoView({ block: "start" }));
  await shotJobs(page, "work-items-assignment.png");

  await showNav(page, /^Tickets/);
  await page.evaluate(() => {
    window.__hdMock.tickets.push({
      id: "t-agent-mail",
      number: "HD-AGT-009",
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      type: "other",
      status: "open",
      subject: "Agent owns this email",
      updated_at: "2026-12-16T01:30:00.000Z",
      created_at: "2026-12-16T01:30:00.000Z",
      channel: "email",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      health_flag: false,
      redaction_flags: []
    });
  });
  const ticket = page.locator("#rows tr", { hasText: "HD-ALI-001" });
  await expect(ticket).toContainText("Unassigned");
  await page.locator("#fassignee").selectOption("me");
  await expect(page.locator("#rows")).toContainText("HD-BLD-014");
  await expect(page.locator("#rows")).not.toContainText("HD-ALI-001");
  await page.locator("#fassignee").selectOption("unassigned");
  await expect(page.locator("#rows")).toContainText("HD-ALI-001");
  await expect(page.locator("#rows")).not.toContainText("HD-BLD-014");
  await page.locator("#fassignee").selectOption("staff-agent");
  await expect(page.locator("#rows")).toContainText("HD-AGT-009");
  await expect(page.locator("#rows")).not.toContainText("HD-BLD-014");
  await page.locator("#fclear").click();

  await ticket.getByRole("button", { name: "Assign to me" }).click();
  await expect(ticket).toContainText("Assigned: owner@example.com");
  await ticket.getByRole("combobox", { name: "Assign to HD-ALI-001: Cannot sign in" }).selectOption("staff-agent");
  await expect(ticket).toContainText("Assigned: agent@example.com");
  await ticket.getByRole("combobox", { name: "Assign to HD-ALI-001: Cannot sign in" }).selectOption("");
  await expect(ticket).toContainText("Unassigned");
  const ticketArgs = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_assign_ticket" && call.args.p_ticket_id === "t1").map((call) => call.args.p_staff_id));
  expect(ticketArgs).toEqual(["staff-owner", "staff-agent", null]);

  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await page.locator("#dassignme").click();
  await expect(page.locator("#amsg")).toHaveText("Assignee updated.");
  await expect(page.locator("#dassignee")).toHaveText("owner@example.com");
  await page.locator("#dclose").click();

  await showNav(page, "Projects");
  const project = page.locator("#prows tr", { hasText: "Sign in refresh" });
  await expect(project).toContainText("Owner: owner@example.com");
  await project.getByRole("combobox", { name: "Owner for Sign in refresh" }).selectOption("staff-agent");
  await expect(project).toContainText("Owner: agent@example.com");
  await project.getByRole("combobox", { name: "Owner for Sign in refresh" }).selectOption("");
  await expect(project).toContainText("No owner");
  const ownerArgs = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_project" && call.args.p_id === "prj-1").map((call) => ({
    owner: call.args.p_owner_id,
    clear: call.args.p_clear_owner,
    name: call.args.p_name
  })));
  expect(ownerArgs[0]).toMatchObject({ owner: "staff-agent", clear: false, name: "Sign in refresh" });
  expect(ownerArgs[1]).toMatchObject({ owner: null, clear: true, name: "Sign in refresh" });
});

test("a viewer cannot use inline assignment controls", async ({ page }) => {
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    services: phaseServices(),
    tickets: dashboardState().tickets.map((ticket) => ticket.id === "t2" ? Object.assign({}, ticket, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : ticket),
    workItems: jobsWorkItems().map((row) => row.id === "w-over" ? Object.assign({}, row, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : row),
    projects: jobsProjects().map((row) => row.id === "prj-1" ? Object.assign({}, row, { owner_id: "staff-viewer", owner_name: "viewer@example.com" }) : row)
  }, null, true, { home: true });
  await showNav(page, /^My jobs/);
  await expect(page.locator("#jobsperson")).toBeDisabled();
  await expect(page.locator("#jobsperson option")).toHaveCount(1);
  await expect(page.locator("#job-work")).toContainText("Fix the overdue checkout");
  await expect(page.locator("#job-work").getByRole("button", { name: /^Open / }).first()).toBeVisible();
  await expect(page.locator("#job-work").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(page.locator("#job-work").getByRole("combobox", { name: /Assign to|Owner for/ })).toHaveCount(0);
  await expect(page.locator("#job-tickets").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(page.locator("#job-projects").getByRole("combobox")).toHaveCount(0);
  const jobsHidden = await page.locator("#v-jobs [data-write]").evaluateAll((nodes) => nodes.length === 0 || nodes.every((node) => node.classList.contains("hide")));
  expect(jobsHidden).toBe(true);

  await showNav(page, "Work items");
  await expect(page.locator("#wrows")).toContainText("Assigned: viewer@example.com");
  await expect(page.locator("#wrows")).not.toContainText("Write the release note");
  await expect(page.locator("#wrows").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(page.locator("#weditor")).toBeHidden();
  await expect(page.locator("#wassignme")).toBeHidden();

  await showNav(page, /^Tickets/);
  await expect(page.locator("#rows")).toContainText("Assigned: viewer@example.com");
  await expect(page.locator("#rows").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await page.getByRole("cell", { name: "HD-BLD-014" }).click();
  await expect(page.locator("#assignbox")).toBeHidden();
  await expect(page.locator("#dassignme")).toBeHidden();
  await page.locator("#dclose").click();

  await showNav(page, "Projects");
  await expect(page.locator("#prows")).toContainText("Owner: viewer@example.com");
  await expect(page.locator("#prows")).not.toContainText("Agent rollout");
  await expect(page.locator("#prows").getByRole("combobox")).toHaveCount(0);
  await expect(page.locator("#pform")).toBeHidden();
});

test.describe("my jobs at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("my jobs and work items do not overflow", async ({ page }) => {
    await openDashboard(page, {
      services: phaseServices(),
      workItems: jobsWorkItems(),
      projects: jobsProjects()
    }, null, true, { home: true });
    await showNav(page, /^My jobs/);
    await expect(page.locator("#v-jobs")).toBeVisible();
    await expect(page.locator("#job-work")).toContainText("Fix the overdue checkout");
    await expect(page.locator("#jobsperson")).toBeVisible();
    await expectNoOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shotJobs(page, "my-jobs-390.png");
    await showNav(page, "Work items");
    await expect(page.locator("#wrows")).toContainText("Assigned: owner@example.com");
    await expect(page.locator("#wrows").getByRole("button", { name: "Assign to me" }).first()).toBeVisible();
    await expectNoOverflow(page);
  });
});

test("service cards and the editor show monitoring and sentry controls", async ({ page }) => {
  const markup = "<img src=x onerror=window.__xss=1>";
  await openDashboard(page, { services: monitorServices() }, null, true, { home: true });
  await showNav(page, /^Services/);
  const bot = serviceCard(page, "Arke Bot");
  const help = serviceCard(page, "Arke Online Support");
  const xss = serviceCard(page, "Markup bot");
  await expect(bot.getByText("Monitoring paused", { exact: true })).toBeVisible();
  await expect(bot.getByText("Sentry: arke-bot", { exact: true })).toBeVisible();
  await expect(help.getByText("Sentry: arke-help", { exact: true })).toBeVisible();
  await expect(help.getByText("Monitoring paused", { exact: true })).toHaveCount(0);
  await expect(xss.getByText("Sentry: " + markup, { exact: true })).toBeVisible();
  await expect(xss.locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await bot.getByText("Monitoring paused", { exact: true }).scrollIntoViewIfNeeded();
  await shotPhase5(page, "services-badges-desktop.png");

  await page.getByRole("button", { name: "Markup bot", exact: true }).click();
  await expect(page.locator("#svcbadges")).toContainText("Monitoring paused");
  await expect(page.locator("#svcbadges")).toContainText("Sentry: " + markup);
  await expect(page.locator("#svcbadges img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await page.locator("#svcback").click();

  await bot.getByRole("button", { name: "Edit service" }).click();
  await expect(page.locator("#svcedittitle")).toHaveText("Edit service");
  await expect(page.locator("#svceditbadges")).toContainText("Monitoring paused");
  await expect(page.locator("#svceditbadges")).toContainText("Sentry: arke-bot");
  await expect(page.getByRole("checkbox", { name: "Pause uptime monitoring" })).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Sentry project slug" })).toHaveValue("arke-bot");
  await expect(page.getByRole("textbox", { name: "Sentry project slug" })).toHaveAttribute("placeholder", "e.g. arke-help");
  await settleServiceDrawer(page);
  await shotPhase5(page, "services-form-desktop.png");
  await page.getByRole("checkbox", { name: "Pause uptime monitoring" }).uncheck();
  await page.locator("#svcslug").fill("arke-bot-desk");
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformmsg")).toHaveText("Service saved.");
  const saved = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args));
  expect(saved[0]).toMatchObject({
    p_id: "svc-bot",
    p_monitoring_paused: false,
    p_sentry_project_slug: "arke-bot-desk",
    p_clear_sentry_project_slug: false
  });
  await expect(bot.getByText("Monitoring paused", { exact: true })).toHaveCount(0);
  await expect(bot.getByText("Sentry: arke-bot-desk", { exact: true })).toBeVisible();

  await page.locator("#svceditclose").click();
  await help.getByRole("button", { name: "Edit service" }).click();
  await page.locator("#svcslug").fill("");
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformmsg")).toHaveText("Service saved.");
  const cleared = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args));
  expect(cleared[1]).toMatchObject({
    p_id: "svc-help",
    p_sentry_project_slug: null,
    p_clear_sentry_project_slug: true
  });
  await expect(help.getByText("Sentry: arke-help", { exact: true })).toHaveCount(0);

  const beforeInvalid = cleared.length;
  await page.locator("#svcslug").fill("Not A Slug");
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformerr")).toHaveText("Sentry project slug must be lowercase letters, numbers and hyphens.");
  const afterInvalid = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").length);
  expect(afterInvalid).toBe(beforeInvalid);

  await page.locator("#svcslug").fill("arke-bot-desk");
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformerr")).toHaveText("That Sentry project slug is already used by another service.");

  await page.locator("#svceditclose").click();
  await page.getByRole("button", { name: "New service" }).click();
  await expect(page.locator("#svcedittitle")).toHaveText("New service");
  await page.locator("#svcpause").check();
  await page.locator("#svcslug").fill("new-desk");
  await page.locator("#svccode").fill("newdesk");
  await page.locator("#svcname").fill("New desk");
  await page.locator("#svctype").selectOption("lead_site");
  await page.locator("#svcbot").selectOption("Lead Pages");
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformmsg")).toHaveText("Service created.");
  const created = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args).pop());
  expect(created.p_id).toBeUndefined();
  expect(created).toMatchObject({
    p_code: "NEWDESK",
    p_name: "New desk",
    p_service_type: "lead_site",
    p_owner_bot: "Lead Pages",
    p_monitoring_paused: true,
    p_sentry_project_slug: "new-desk",
    p_clear_sentry_project_slug: false
  });
  await expect(page.getByRole("button", { name: "New desk", exact: true })).toBeVisible();
  await expect(serviceCard(page, "New desk").getByText("Monitoring paused", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "New desk").getByText("Sentry: new-desk", { exact: true })).toBeVisible();
});

test("a viewer cannot edit monitoring or sentry controls", async ({ page }) => {
  await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    services: monitorServices(),
    workItems: [{
      id: "w-bot",
      service_id: "svc-bot",
      service_name: "Arke Bot",
      title: "Watch the bot service",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      checklist: []
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(page.getByRole("button", { name: "New service" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit service" })).toHaveCount(0);
  await expect(page.locator("#svcnew")).toBeHidden();

  await page.goto("about:blank");
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    services: monitorServices(),
    workItems: [{
      id: "w-bot",
      service_id: "svc-bot",
      service_name: "Arke Bot",
      title: "Watch the bot service",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-viewer",
      assigned_to_email: "viewer@example.com",
      checklist: []
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(serviceCard(page, "Arke Bot").getByText("Monitoring paused", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Arke Bot").getByText("Sentry: arke-bot", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New service" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit service" })).toHaveCount(0);
  await expect(page.locator("#svcnew")).toBeHidden();
  await expect(page.locator("#svceditopen")).toBeHidden();
  await expect(page.locator("#svcpause")).toBeHidden();
  await expect(page.locator("#svcslug")).toBeHidden();
  await page.getByRole("button", { name: "Arke Bot", exact: true }).click();
  await expect(page.locator("#svcbadges")).toContainText("Monitoring paused");
  await expect(page.locator("#svcbadges")).toContainText("Sentry: arke-bot");
  await expect(page.locator("#svceditopen")).toBeHidden();
  const writes = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").length);
  expect(writes).toBe(0);
});

test("staff can toggle email on job assignment", async ({ page }) => {
  await openDashboard(page);
  await page.locator("nav").getByRole("button", { name: "Staff" }).click();
  const own = page.getByRole("checkbox", { name: "Email owner@example.com on job assignment" });
  const agent = page.getByRole("checkbox", { name: "Email agent@example.com on job assignment" });
  await expect(own).toBeVisible();
  await expect(own).toBeEnabled();
  await expect(own).toBeChecked();
  await expect(agent).toBeChecked();
  await expect(page.getByText("Email on job assignment").first()).toBeVisible();
  await agent.uncheck();
  await expect(page.locator("#umsg")).toHaveText("Job assignment alerts off.");
  await agent.check();
  await expect(page.locator("#umsg")).toHaveText("Job assignment alerts on.");
  const updates = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_staff_member").map((call) => call.args));
  expect(updates).toEqual([
    { p_staff_id: "staff-agent", p_notify_on_assignment: false },
    { p_staff_id: "staff-agent", p_notify_on_assignment: true }
  ]);
  await own.scrollIntoViewIfNeeded();
  await shotPhase5(page, "staff-assignment-desktop.png");
});

test.describe("phase 5 at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("monitoring badges, the service editor and assignment alerts fit", async ({ page }) => {
    await openDashboard(page, { services: monitorServices() }, null, true, { home: true });
    await showNav(page, /^Services/);
    await expect(serviceCard(page, "Arke Bot").getByText("Monitoring paused", { exact: true })).toBeVisible();
    await expect(serviceCard(page, "Arke Bot").getByText("Sentry: arke-bot", { exact: true })).toBeVisible();
    await expect(serviceCard(page, "Markup bot").getByText("Sentry: <img src=x onerror=window.__xss=1>", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    await expectNoOverflow(page);
    await serviceCard(page, "Arke Bot").getByText("Monitoring paused", { exact: true }).scrollIntoViewIfNeeded();
    await shotPhase5(page, "services-badges-390.png");
    await serviceCard(page, "Arke Bot").getByRole("button", { name: "Edit service" }).click();
    await expect(page.getByRole("checkbox", { name: "Pause uptime monitoring" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Sentry project slug" })).toBeVisible();
    await settleServiceDrawer(page);
    await expectNoOverflow(page);
    await shotPhase5(page, "services-form-390.png");
    await page.locator("#svcslug").fill("");
    await page.getByRole("button", { name: "Save service" }).click();
    await expect(page.locator("#svcformmsg")).toHaveText("Service saved.");
    const cleared = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args));
    expect(cleared[0]).toMatchObject({
      p_id: "svc-bot",
      p_monitoring_paused: true,
      p_sentry_project_slug: null,
      p_clear_sentry_project_slug: true
    });
    await page.locator("#svceditclose").click();
    await showNav(page, "Staff");
    const assignment = page.getByRole("checkbox", { name: "Email agent@example.com on job assignment" });
    await expect(page.getByRole("checkbox", { name: "Email owner@example.com on job assignment" })).toBeEnabled();
    await assignment.uncheck();
    await expect(page.locator("#umsg")).toHaveText("Job assignment alerts off.");
    await expectNoOverflow(page);
    await assignment.scrollIntoViewIfNeeded();
    await shotPhase5(page, "staff-assignment-390.png");
  });
});

function missionFixture() {
  const now = Date.now();
  const iso = (mins) => new Date(now - mins * 60000).toISOString();
  return {
    services: [
      {
        id: "svc-help",
        code: "ARKEHELP",
        name: "Arke Online Support",
        health_status: "healthy",
        last_http_status: 200,
        last_latency_ms: 120,
        last_checked_at: iso(40),
        monitoring_paused: false,
        sentry_project_slug: "arke-help",
        owner_bot: "Help Desk",
        domain_expiry_date: "2027-06-01",
        ssl_expiry_date: "2027-06-01",
        open_tickets: 1,
        open_work_items: 2
      },
      {
        id: "svc-ali",
        code: "ALIQUOT",
        name: "Aliquot",
        health_status: "down",
        last_http_status: 503,
        last_latency_ms: 2400,
        last_checked_at: iso(20),
        monitoring_paused: false,
        sentry_project_slug: null,
        owner_bot: "Aliquot Ops",
        domain_expiry_date: "2027-01-15",
        ssl_expiry_date: "2026-12-28",
        open_tickets: 3,
        open_work_items: 1
      },
      {
        id: "svc-sec",
        code: "SEC",
        name: "Edge shield",
        health_status: "degraded",
        last_http_status: 200,
        last_latency_ms: 800,
        monitoring_paused: false,
        sentry_project_slug: "edge-shield",
        owner_bot: "Site Security",
        open_tickets: 0,
        open_work_items: 0
      },
      {
        id: "svc-pause",
        code: "PAUSE",
        name: "Quiet cron",
        health_status: "healthy",
        monitoring_paused: true,
        owner_bot: "Server Desk",
        open_tickets: 0,
        open_work_items: 0
      }
    ],
    movements: [
      {
        id: "mv-elon",
        source_key: "ledger:1",
        source_type: "ledger",
        from_bot: "ELON",
        to_bot: "Help Desk",
        service_code: null,
        label: "Route the Aliquot outage",
        status: "open",
        priority: true,
        occurred_at: iso(5)
      },
      {
        id: "mv-down",
        source_key: "uptime:1",
        source_type: "uptime",
        from_bot: "Uptime Monitor",
        to_bot: null,
        service_code: "ALIQUOT",
        label: "Aliquot is down <img src=x onerror=window.__mcxss=1>",
        status: "down",
        priority: false,
        occurred_at: iso(12)
      },
      {
        id: "mv-hand",
        source_key: "handoff:1",
        source_type: "handoff",
        from_bot: "Help Desk",
        to_bot: "Repo Desk",
        service_code: "ARKEHELP",
        label: "Ask repo desk about alex@example.com",
        status: "accepted",
        priority: false,
        occurred_at: iso(30)
      }
    ],
    summary: {
      healthy: 1,
      degraded: 1,
      down: 1,
      paused: 1,
      no_url: 0,
      active_bots_24h: 4,
      movements_24h: 3,
      open_tickets: 4,
      open_work_items: 3,
      overdue_work_items: 2,
      generated_at: new Date(now).toISOString()
    }
  };
}

function watchPage(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
    if (/preload/i.test(msg.text()) && /not used|unused/i.test(msg.text())) errors.push(msg.text());
  });
  return errors;
}

function watchAdminNetwork(page) {
  const hits = { jsdelivr: [], csp: [], sentry: [] };
  page.on("request", (req) => {
    if (req.url().includes("cdn.jsdelivr.net")) hits.jsdelivr.push(req.url());
    if (/sentry\.io/i.test(req.url())) hits.sentry.push(req.url());
  });
  page.on("console", (msg) => {
    const text = msg.text();
    if (/content security policy|csp/i.test(text) && /violat|refus/i.test(text)) hits.csp.push(text);
  });
  return hits;
}

function staleMission(over) {
  const mission = missionFixture();
  mission.summary = Object.assign({}, mission.summary, over || {});
  return mission;
}

async function shotMission(page, name) {
  fs.mkdirSync(missionDir, { recursive: true });
  await page.locator("#v-mission").screenshot({ path: path.join(missionDir, name) });
}

function missionV2() {
  const now = Date.now();
  const iso = (mins) => new Date(now - mins * 60000).toISOString();
  const day = (offset) => new Date(now + offset * 86400000).toISOString().slice(0, 10);
  const catalog = [
    ["ARKEHELP", "Arke Online Support", "Help Desk", "healthy"],
    ["ARKEIND", "Arke Industries", "Arke Industries", "healthy"],
    ["ARKEBOT", "Arke Bot", "Arke Bot", "healthy"],
    ["ARKEAEO", "Arke AEO", "SEO Desk", "healthy"],
    ["ARKEGUARD", "Arke Guard", "Site Security", "degraded"],
    ["ARKEHR", "Arke HR", "HR Desk", "healthy"],
    ["AMPHA", "Ampha", "Lead Pages", "healthy"],
    ["ANDROPEAK", "AndroPeak", "Lead Pages", "healthy"],
    ["CINCO", "Cinco", "Lead Pages", "healthy"],
    ["CSA", "Cass and Suzie", "Cass And Suzie", "healthy"],
    ["LOWT", "Low T", "Lead Pages", "healthy"],
    ["PEPTIDEDOC", "Peptide Doc", "Lead Pages", "healthy"],
    ["REVITACORE", "Revitacore", "Lead Pages", "healthy"],
    ["THIRDSPRING", "Third Spring", "Third Spring Desk", "healthy"],
    ["ALIQUOT", "Aliquot", "Aliquot Ops", "down"],
    ["PRECISELY", "Precisely", "Precisely Ops", "degraded"],
    ["BLOODWORK", "Bloodwork Studio", "Bloodwork Ops", "healthy"],
    ["HEALTHWALLET", "Health Wallet", "Third Spring Desk", "healthy"],
    ["BLOCKSURE", "Blocksure", "Blocksure", "healthy"],
    ["SUPPORTERHUB", "SupporterHub", "SupporterHub", "healthy"],
    ["HLC", "HLC", "Fligno Desk", "healthy"],
    ["SYNAPSTECH", "SynapsTech", "Synaps Ops", "healthy"],
    ["INFRA_DNS", "DNS", "Server Desk", "paused"],
    ["INFRA_GHPAGES", "GitHub Pages", "Repo Desk", "healthy"],
    ["INFRA_RESEND", "Resend", "Server Desk", "healthy"],
    ["INFRA_SUPABASE", "Supabase", "Server Desk", "healthy"],
    ["INFRA_LOVABLE", "Lovable", "Grok Lovable", "healthy"],
    ["HOLISTICSCRIPTS", "Holistic Scripts", "Holistic Scripts", "healthy"],
    ["AUSSIEANGLER", "Aussie Angler", "Aussie Angler Desk", "healthy"],
    ["DMED", "DoctorMatch ED", "DoctorMatch Leads", "healthy"],
    ["DMWEIGHT", "DoctorMatch Weight", "DoctorMatch Leads", "healthy"],
    ["DMHAIR", "DoctorMatch Hair", "DoctorMatch Leads", "healthy"],
    ["DMLIBIDO", "DoctorMatch Libido", "DoctorMatch Leads", "healthy"],
    ["MYOSPOTS", "MYOSPOTS Demo", "MYOSPOTS", "healthy"],
    ["ORIENTFREIGHT", "Orient Freight", "Orient Freight Desk", "healthy"]
  ];
  const services = catalog.map((row, index) => {
    const paused = row[3] === "paused";
    const recent = row[0] === "SYNAPSTECH" || paused ? [] : [0, 1, 2, 3, 4, 5].map((step) => ({
      checked_at: iso(55 - step * 6),
      status: row[3],
      response_ms: 70 + index * 4 + step * 18,
      http_status: row[3] === "down" ? 503 : 200
    }));
    return {
      id: "svc-" + row[0].toLowerCase(),
      code: row[0],
      name: row[1],
      health_status: paused ? "healthy" : row[3],
      monitoring_paused: paused,
      last_http_status: row[3] === "down" ? 503 : 200,
      last_latency_ms: 90 + index * 8,
      last_checked_at: iso(12),
      owner_bot: row[2],
      domain_expiry_date: row[0] === "ALIQUOT" ? day(18) : day(140),
      ssl_expiry_date: row[0] === "ALIQUOT" ? day(4) : day(120),
      open_tickets: row[0] === "ALIQUOT" ? 3 : (row[0] === "ARKEHELP" ? 1 : 0),
      open_work_items: row[0] === "ALIQUOT" ? 1 : (row[0] === "ARKEHELP" ? 2 : 0),
      sentry_project_slug: row[0] === "ARKEHELP" ? "arke-help" : null,
      recent_checks: recent
    };
  });
  return {
    services: services,
    movements: [
      {
        id: "mv-elon",
        source_key: "ledger:1",
        source_type: "ledger",
        from_bot: "ELON",
        to_bot: "Help Desk",
        label: "Route the Aliquot outage",
        status: "open",
        priority: true,
        occurred_at: iso(5)
      },
      {
        id: "mv-down",
        source_key: "uptime:1",
        source_type: "uptime",
        from_bot: "Uptime Monitor",
        to_bot: "ELON",
        service_code: "ALIQUOT",
        label: "Aliquot is down <img src=x onerror=window.__mcxss=1>",
        status: "down",
        occurred_at: iso(12)
      }
    ],
    flow_edges: [
      { from_bot: "Uptime Monitor", to_bot: "ELON", movement_type: "uptime", count: 6, error_count: 2, latest_at: iso(8) },
      { from_bot: "Sentry", to_bot: "Help Desk", movement_type: "sentry", count: 3, error_count: 3, latest_at: iso(6) },
      { from_bot: "ELON", to_bot: "Help Desk", movement_type: "handoff", count: 12, error_count: 0, latest_at: iso(4) },
      { from_bot: "Help Desk", to_bot: "Aliquot Ops", movement_type: "handoff", count: 5, error_count: 1, latest_at: iso(3) },
      { from_bot: "Aliquot Ops", to_bot: "Repo Desk", movement_type: "handoff", count: 4, error_count: 0, latest_at: iso(2) },
      { from_bot: "Repo Desk", to_bot: "Cursor Desk", movement_type: "handoff", count: 4, error_count: 0, latest_at: iso(2) },
      { from_bot: "User Tickets", to_bot: "Help Desk", movement_type: "ticket", count: 2, error_count: 0, latest_at: iso(9) },
      { from_bot: "Ledger", to_bot: "ELON", movement_type: "ledger", count: 2, error_count: 0, latest_at: iso(7) }
    ],
    summary: {
      healthy: 23,
      degraded: 2,
      down: 1,
      paused: 1,
      no_url: 0,
      active_bots_24h: 6,
      movements_24h: 2,
      open_tickets: 4,
      open_work_items: 3,
      overdue_work_items: 2,
      generated_at: new Date(now).toISOString()
    }
  };
}

async function shotMissionV2(page, name) {
  fs.mkdirSync(missionV2Dir, { recursive: true });
  await page.locator("#v-mission").screenshot({ path: path.join(missionV2Dir, name) });
}

async function pauseMission(page) {
  const motion = page.locator("#mc-motion");
  if ((await motion.innerText()) === "Pause motion") await motion.click();
  await expect(motion).toHaveText("Resume motion");
}

async function clickBrainNode(page, id, label) {
  const motion = page.locator("#mc-motion");
  await motion.scrollIntoViewIfNeeded();
  if ((await motion.innerText()) === "Pause motion") await motion.click();
  let opened = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    const pos = await page.evaluate((nodeId) => {
      const canvas = document.getElementById("mc-canvas");
      canvas.__brain.fit();
      const point = canvas.__brain.screenPoint(nodeId);
      const rect = canvas.getBoundingClientRect();
      const targetY = rect.top + point.y;
      if (targetY < 90 || targetY > window.innerHeight - 30) window.scrollBy(0, targetY - window.innerHeight / 2);
      const next = canvas.getBoundingClientRect();
      return { x: next.left + point.x, y: next.top + point.y };
    }, id);
    await page.mouse.click(pos.x, pos.y);
    opened = await page.locator("#mc-inspector-body").getByRole("heading", { name: label, exact: true }).count();
    if (opened) break;
  }
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: label, exact: true })).toBeVisible();
}

test("mission control is the default tab and the bot brain is interactive", async ({ page }) => {
  const errors = watchPage(page);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await openDashboard(page, { mission: missionFixture(), services: phaseServices() }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: "Site Monitor" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Site Monitor", exact: true })).toBeVisible();
  await expect(page.locator("#v-mission")).toBeVisible();
  await expect(page.locator("#v-services")).toBeHidden();
  await expect(page.locator("#v-tickets")).toBeHidden();
  await expect(page.locator("#mc-livelabel")).toHaveText("Live");
  await expect(page.locator("#mc-dot")).toHaveClass(/is-live/);
  await expect(page.locator("#mc-refreshed")).toContainText("AEST");
  await expect(page.locator("#mc-kpis")).toContainText("Healthy");
  await expect(page.locator("#mc-kpis")).toContainText("Degraded");
  await expect(page.locator("#mc-kpis")).toContainText("Down");
  await expect(page.locator("#mc-kpis")).toContainText("Paused");
  await expect(page.locator("#mc-kpis")).toContainText("Active bots (24h)");
  await expect(page.locator("#mc-kpis")).toContainText("Movements (24h)");
  await expect(page.locator("#mc-kpis")).toContainText("Open tickets");
  await expect(page.locator("#mc-kpis")).toContainText("Overdue work items");
  await expect(page.locator("#mc-kpis")).toContainText("2");
  const box = await page.locator("#mc-canvas").boundingBox();
  expect(box.width).toBeGreaterThan(200);
  expect(box.height).toBeGreaterThan(200);
  const pixels = await page.evaluate(() => {
    const canvas = document.getElementById("mc-canvas");
    return { w: canvas.width, h: canvas.height };
  });
  expect(pixels.w).toBeGreaterThan(0);
  expect(pixels.h).toBeGreaterThan(0);
  const hours = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_get_mission_control").map((call) => call.args.p_hours));
  expect(hours).toContain(72);

  await page.locator("[data-mc-filter=bots]").click();
  await expect(page.locator("[data-mc-filter=bots]")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.visibleKinds())).toEqual(expect.objectContaining({ service: 0 }));
  await page.locator("[data-mc-filter=alerts]").click();
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.hasNode("svc:svc-ali"))).toBe(true);
  await page.locator("[data-mc-filter=active24h]").click();
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.hasNode("bot:ELON"))).toBe(true);
  await page.locator("[data-mc-filter=services]").click();
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.hasNode("svc:svc-help"))).toBe(true);
  await page.locator("[data-mc-filter=all]").click();
  await expect(page.locator("[data-mc-filter=all]")).toHaveAttribute("aria-pressed", "true");

  const beforeZoom = await page.evaluate(() => document.getElementById("mc-canvas").__brain.zoom());
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.zoom())).toBeGreaterThan(beforeZoom);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.getByRole("button", { name: "Fit" }).click();

  const beforeReplay = await page.evaluate(() => document.getElementById("mc-canvas").__brain.pulseCount());
  await page.getByRole("button", { name: "Replay 24h" }).click();
  await expect(page.locator("#mc-pulse")).toContainText("Replaying 24h");
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.pulseCount())).toBeGreaterThan(beforeReplay);

  await clickBrainNode(page, "bot:Help Desk", "Help Desk");
  await expect(page.locator("#mc-inspector-body")).toContainText("Movements (24h)");
  await expect(page.locator("#mc-inspector-body")).toContainText("Arke Online Support");
  await clickBrainNode(page, "svc:svc-ali", "Aliquot");
  await expect(page.locator("#mc-inspector-body")).toContainText("HTTP 503");
  await expect(page.locator("#mc-inspector-body")).toContainText("2400 ms");
  await expect(page.locator("#mc-inspector-body")).toContainText("Aliquot Ops");
  await expect(page.locator("#mc-inspector-body")).not.toContainText("Sentry:");
  await expect(page.locator("#mc-feed-list")).toContainText("ELON -> Help Desk");
  await expect(page.locator("#mc-feed-list")).toContainText("[email]");
  await expect(page.locator("#mc-feed-list img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mcxss)).toBeUndefined();
  const beforeFeed = await page.evaluate(() => document.getElementById("mc-canvas").__brain.pulseCount());
  await page.locator("#mc-feed-list button").first().click();
  await expect(page.locator("#mc-pulse")).toContainText("ELON -> Help Desk");
  await expect.poll(() => page.evaluate(() => document.getElementById("mc-canvas").__brain.pulseCount())).toBeGreaterThan(beforeFeed);

  await page.evaluate(() => {
    const channel = window.__hdMock.channels.find((item) => item.name === "mission-control");
    channel.handlers[0]({
      eventType: "INSERT",
      new: {
        id: "mv-live",
        source_key: "ledger:live",
        source_type: "ledger",
        from_bot: "Repo Desk",
        to_bot: "Cursor Desk",
        service_code: null,
        label: "Live handoff landed",
        status: "open",
        priority: false,
        occurred_at: new Date().toISOString()
      }
    });
  });
  await expect(page.locator("#mc-feed-list")).toContainText("Live handoff landed");
  await expect(page.locator("#mc-pulse")).toContainText("Repo Desk -> Cursor Desk");

  if ((await page.locator("#mc-motion").innerText()) === "Resume motion") await page.locator("#mc-motion").click();
  await expect(page.locator("#mc-motion")).toHaveText("Pause motion");
  await shotMission(page, "mission-control-desktop.png");
  await page.getByRole("button", { name: "Open this service" }).click();
  await expect(page.locator("#svctitle")).toHaveText("Aliquot");
  await expect(page.locator("#v-service")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mission control falls back to polling and resumes after reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDashboard(page, { mission: missionFixture(), realtimeStatus: "CHANNEL_ERROR" }, null, true, { home: true });
  await expect(page.locator("#mc-livelabel")).toHaveText("Polling 20s");
  await expect(page.locator("#mc-dot")).toHaveClass(/is-poll/);
  await expect(page.locator("#livestate")).toHaveText("Checking every 15 seconds");
  await expect(page.getByRole("button", { name: "Resume motion" })).toBeVisible();
  await page.getByRole("button", { name: "Resume motion" }).click();
  await expect(page.getByRole("button", { name: "Pause motion" })).toBeVisible();
  await expect(page.locator("#mc-canvas")).toBeVisible();
});

test("?tab=services still opens services", async ({ page }) => {
  await openDashboard(page, { services: phaseServices(), mission: missionFixture() }, "/admin/?tab=services", true, { home: true });
  await expect(page.locator("#v-services")).toBeVisible();
  await expect(page.locator("nav").getByRole("button", { name: /^Services/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-mission")).toBeHidden();
});

test.describe("mission control at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the brain, inspector and movement feed stack without overflow", async ({ page }) => {
    const errors = watchPage(page);
    await openDashboard(page, { mission: missionFixture() }, null, true, { home: true });
    await expect(page.locator("#v-mission")).toBeVisible();
    await expect(page.locator("nav button[data-view=mission]")).toHaveAttribute("aria-current", "page");
    const box = await page.locator("#mc-canvas").boundingBox();
    expect(box.width).toBeGreaterThan(100);
    expect(box.height).toBeGreaterThan(300);
    expect(box.height).toBeLessThan(420);
    await page.locator("[data-mc-filter=bots]").click();
    await page.locator("[data-mc-filter=all]").click();
    await page.getByRole("button", { name: "Replay 24h" }).click();
    await expect(page.locator("#mc-pulse")).toContainText("Replaying 24h");
    await clickBrainNode(page, "bot:ELON", "ELON");
    await expect(page.locator("#mc-inspector")).toBeVisible();
    await page.locator("#mc-feed-list button").first().click();
    await expect(page.locator("#mc-pulse")).toContainText("->");
    await expectNoOverflow(page);
    if ((await page.locator("#mc-motion").innerText()) === "Resume motion") await page.locator("#mc-motion").click();
    await shotMission(page, "mission-control-390.png");
    expect(errors).toEqual([]);
  });
});

test("mission control v2 switches brain, wallboard and fleet flow", async ({ page }) => {
  const errors = watchPage(page);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await openDashboard(page, { mission: missionV2(), services: phaseServices() }, null, true, { home: true });
  await expect(page.locator("#mc-tab-brain")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mc-panel-brain")).toBeVisible();
  await expect(page.locator("#mc-panel-wallboard")).toBeHidden();
  await expect(page.locator("#mc-kpis")).toContainText("Healthy");
  await expect(page.locator("#mc-livelabel")).toHaveText("Live");
  await expect(page.locator("#mc-refreshed")).toContainText("AEST");
  const rings = await page.evaluate(() => {
    const canvas = document.getElementById("mc-canvas");
    canvas.__brain.fit();
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    function place(id) {
      const point = canvas.__brain.screenPoint(id);
      return { y: point.y, d: Math.hypot(point.x - cx, point.y - cy) };
    }
    return { elon: place("bot:ELON"), sentry: place("bot:Sentry"), help: place("bot:Help Desk"), ali: place("svc:svc-aliquot") };
  });
  expect(rings.sentry.y).toBeLessThan(rings.elon.y);
  expect(rings.sentry.y).toBeLessThan(rings.help.y);
  expect(rings.ali.d).toBeGreaterThan(rings.elon.d);
  await pauseMission(page);
  await shotMissionV2(page, "mission-brain-v2-desktop.png");

  await page.locator("#mc-tab-wallboard").click();
  await expect(page.locator("#mc-tab-wallboard")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#mc-panel-wallboard")).toBeVisible();
  await expect(page.locator("#mc-panel-brain")).toBeHidden();
  await expect.poll(() => page.evaluate(() => location.search)).toContain("view=wallboard");
  await expect.poll(() => page.evaluate(() => location.search)).toContain("tab=mission");
  await expect(page.locator("#mc-tab-wallboard")).toHaveText("Service Wallboard");
  for (const name of ["Arke", "Lead Pages", "Health & Medical", "Fligno & Platforms", "Infrastructure", "Musk Fleet"]) {
    await expect(page.locator("#mc-wall-groups").getByRole("heading", { name: name, exact: true })).toBeVisible();
  }
  await expect(page.locator(".mc-tile")).toHaveCount(35);
  const muskServices = [
    ["svc:svc-holisticscripts", "Holistic Scripts", "HOLISTICSCRIPTS", "Holistic Scripts"],
    ["svc:svc-aussieangler", "Aussie Angler", "AUSSIEANGLER", "Aussie Angler Desk"],
    ["svc:svc-dmed", "DoctorMatch ED", "DMED", "DoctorMatch Leads"],
    ["svc:svc-dmweight", "DoctorMatch Weight", "DMWEIGHT", "DoctorMatch Leads"],
    ["svc:svc-dmhair", "DoctorMatch Hair", "DMHAIR", "DoctorMatch Leads"],
    ["svc:svc-dmlibido", "DoctorMatch Libido", "DMLIBIDO", "DoctorMatch Leads"],
    ["svc:svc-myospots", "MYOSPOTS Demo", "MYOSPOTS", "MYOSPOTS"],
    ["svc:svc-orientfreight", "Orient Freight", "ORIENTFREIGHT", "Orient Freight Desk"]
  ];
  for (const [id, name, code, owner] of muskServices) {
    const tile = page.locator(`[data-service-id='${id}']`);
    await expect(tile).toContainText(name);
    await expect(tile).toContainText(code);
    await expect(tile).toContainText(owner);
  }
  await expect(page.locator("#mc-wall-groups")).toContainText("1 down");
  await expect(page.locator("[data-service-id='svc:svc-arkehelp'] .mc-spark")).toBeVisible();
  await expect(page.locator("[data-service-id='svc:svc-arkehelp']")).toContainText("ms");
  await expect(page.locator("[data-service-id='svc:svc-synapstech']")).toContainText("No checks yet");
  await expect(page.locator("[data-service-id='svc:svc-aliquot'] .mc-exp-red")).toContainText("SSL");
  await expect(page.locator("[data-service-id='svc:svc-aliquot'] .mc-exp-amber")).toContainText("Domain");
  await expect(page.locator("[data-service-id='svc:svc-aliquot']")).toContainText("3 open tickets");
  await expect(page.locator("[data-service-id='svc:svc-aliquot']")).toContainText("Aliquot Ops");
  await page.locator("[data-service-id='svc:svc-aliquot']").click();
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.locator("#mc-inspector-body")).toContainText("HTTP 503");
  await page.locator("[data-mc-wall=down]").click();
  await expect(page.locator(".mc-tile")).toHaveCount(1);
  await page.locator("#mc-wall-q").fill("dns");
  await page.locator("[data-mc-wall=all]").click();
  await expect(page.locator(".mc-tile")).toHaveCount(1);
  await expect(page.locator(".mc-tile")).toContainText("Paused");
  await page.locator("#mc-wall-q").fill("");
  await expect(page.locator(".mc-tile")).toHaveCount(35);
  await expect(page.locator("#mc-feed-list img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mcxss)).toBeUndefined();
  await shotMissionV2(page, "mission-wallboard-desktop.png");

  await page.locator("#mc-tab-flow").click();
  await expect(page.locator("#mc-panel-flow")).toBeVisible();
  await expect(page.locator("#mc-panel-wallboard")).toBeHidden();
  await expect(page.locator("#mc-feed-list")).toBeVisible();
  for (const name of ["Triggers", "Front Door", "Ops Desks", "Build & Infra", "Live Services"]) {
    await expect(page.locator("#mc-panel-flow").getByRole("heading", { name: name, exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-flow-id='flow:tickets']")).toBeVisible();
  await expect(page.locator("[data-flow-id='flow:ledger']")).toBeVisible();
  await expect(page.locator("#mc-panel-flow [data-flow-id='bot:Musk']")).toBeVisible();
  await expect(page.locator("#mc-panel-flow [data-flow-id='group:musk']")).toContainText("Musk Fleet");
  const muskBots = [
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
  const flowLabels = await page.locator("#mc-panel-flow .mc-node-label").allTextContents();
  for (const name of muskBots) expect(flowLabels).toContain(name);
  const present = await page.evaluate((names) => {
    const brain = document.getElementById("mc-canvas").__brain;
    return names.every((name) => brain.hasNode("bot:" + name));
  }, muskBots);
  expect(present).toBe(true);
  await expect(page.locator("[data-flow-id='group:health'] .mc-healthdot")).toHaveClass(/is-down/);
  await expect.poll(() => page.locator("#mc-panel-flow .mc-ribbon").count()).toBeGreaterThan(3);
  await expect(page.locator("#mc-motion")).toHaveText("Resume motion");
  await expect.poll(() => page.locator("#mc-panel-flow .mc-ribbon").first().evaluate((node) => getComputedStyle(node).animationName)).toBe("none");
  await page.locator("#mc-motion").click();
  await expect(page.locator("#mc-motion")).toHaveText("Pause motion");
  await expect.poll(() => page.locator("#mc-panel-flow .mc-ribbon").first().evaluate((node) => getComputedStyle(node).animationName)).toBe("mcflow");
  await page.locator("#mc-motion").click();
  await expect(page.locator("#mc-motion")).toHaveText("Resume motion");
  await page.locator(".mc-flow-row").first().getByRole("button", { name: /Uptime Monitor -> ELON/ }).click();
  await expect(page.locator("#mc-inspector-body")).toContainText("Errors 2");
  await page.locator("[data-flow-id='bot:ELON']").click();
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: "ELON", exact: true })).toBeVisible();
  await page.locator("[data-flow-id='group:health']").click();
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: "Health & Medical", exact: true })).toBeVisible();
  await expect(page.locator("#mc-inspector-body")).toContainText("Aliquot");
  const red = await page.locator("#mc-panel-flow .mc-ribbon").evaluateAll((nodes) => nodes.some((node) => node.getAttribute("stroke") === "#EF4444"));
  expect(red).toBe(true);
  await page.locator("[data-flow-id='bot:Musk']").click();
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: "Musk", exact: true })).toBeVisible();
  await page.locator("[data-flow-id='group:musk']").click();
  await expect(page.locator("#mc-inspector-body").getByRole("heading", { name: "Musk Fleet", exact: true })).toBeVisible();
  await expect(page.locator("#mc-inspector-body")).toContainText("Holistic Scripts");
  await expect(page.locator("#mc-inspector-body")).toContainText("Orient Freight");
  await pauseMission(page);
  await shotMissionV2(page, "mission-flow-desktop.png");

  await expect.poll(() => page.locator("#mbot option").count()).toBe(35);
  await expect.poll(() => page.locator("#whbot option").count()).toBe(35);
  const ownerBots = await page.locator("#mbot option").evaluateAll((nodes) => nodes.map((node) => node.value));
  const handoffBots = await page.locator("#whbot option").evaluateAll((nodes) => nodes.map((node) => node.value));
  for (const name of muskBots) {
    expect(ownerBots).toContain(name);
    expect(handoffBots).toContain(name);
  }
  expect(new Set(ownerBots).size).toBe(ownerBots.length);
  await showNav(page, /^Services/);
  await page.getByRole("button", { name: "New service" }).click();
  await expect(page.locator("#svcbot")).toBeVisible();
  const serviceBots = await page.locator("#svcbot option").evaluateAll((nodes) => nodes.map((node) => node.value).filter(Boolean));
  for (const name of muskBots) expect(serviceBots).toContain(name);
  await page.locator("#svceditclose").click();
  await showNav(page, /^Tickets/);
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dsub")).toHaveText("Cannot sign in");
  const ticketBots = await page.locator("#hbot option").evaluateAll((nodes) => nodes.map((node) => node.value));
  for (const name of muskBots) expect(ticketBots).toContain(name);
  expect(errors).toEqual([]);
});

test("mission view deep links keep ticket and tab routes", async ({ page }) => {
  await openDashboard(page, { mission: missionV2(), services: phaseServices() }, "/admin/?tab=mission&view=wallboard", true, { home: true });
  await expect(page.locator("#mc-panel-wallboard")).toBeVisible();
  await expect(page.locator("#mc-panel-brain")).toBeHidden();
  await expect(page.locator("#mc-tab-wallboard")).toHaveText("Service Wallboard");
  await expect(page.locator(".mc-tile")).toHaveCount(35);
  await expect(page.locator("#mc-wall-groups").getByRole("heading", { name: "Musk Fleet", exact: true })).toBeVisible();
  await page.goto("/admin/?tab=mission&view=flow");
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#mc-panel-flow")).toBeVisible();
  await expect(page.locator("#mc-panel-brain")).toBeHidden();
  await expect(page.locator("[data-flow-id='bot:Help Desk']")).toBeVisible();
  await page.goto("/admin/?tab=mission&view=nope");
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#mc-panel-brain")).toBeVisible();
  await expect(page.locator("#mc-tab-brain")).toHaveAttribute("aria-selected", "true");
  await page.goto("/admin/?ticket=t1&tab=mission&view=wallboard");
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#v-mission")).toBeVisible();
  await expect(page.locator("#mc-panel-wallboard")).toBeVisible();
  await expect(page.locator("#v-services")).toBeHidden();
  await expect(page.locator("#detail")).not.toHaveClass(/\boff\b/);
  await expect(page.locator("#dsub")).toHaveText("Cannot sign in");
});

test.describe("mission control v2 at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("brain, wallboard and fleet flow stay inside the phone width", async ({ page }) => {
    const errors = watchPage(page);
    await openDashboard(page, { mission: missionV2() }, "/admin/?tab=mission&view=brain", true, { home: true });
    await expect(page.getByRole("tablist", { name: "Site Monitor views" })).toBeVisible();
    const canvas = await page.locator("#mc-canvas").boundingBox();
    expect(canvas.width).toBeGreaterThan(100);
    expect(canvas.width).toBeLessThanOrEqual(390);
    await expectNoOverflow(page);
    const muskBots = ["Musk", "Holistic Scripts", "Aussie Angler Desk", "SEO & AEO Desk", "Bti 2", "DoctorMatch Leads", "dr eggbot", "MYOSPOTS", "Team Messenger", "Deck & Video Studio", "Lovable Dev", "AEO Tracker", "Orient Freight Desk", "SWE", "Reuben Desk"];
    const brainHas = await page.evaluate((names) => {
      const brain = document.getElementById("mc-canvas").__brain;
      return names.every((name) => brain.hasNode("bot:" + name));
    }, muskBots);
    expect(brainHas).toBe(true);
    await page.locator("#mc-tab-wallboard").click();
    await expect(page.locator("#mc-tab-wallboard")).toHaveText("Service Wallboard");
    await expect(page.locator(".mc-tile")).toHaveCount(35);
    await expect(page.locator("#mc-wall-groups").getByRole("heading", { name: "Musk Fleet", exact: true })).toBeVisible();
    await expect(page.locator("[data-service-id='svc:svc-holisticscripts']")).toContainText("HOLISTICSCRIPTS");
    await expect(page.locator("[data-service-id='svc:svc-orientfreight']")).toContainText("Orient Freight");
    await expectNoOverflow(page);
    await page.locator("#mc-tab-flow").click();
    await expect(page.locator("#mc-panel-flow")).toBeVisible();
    await expect(page.locator("#mc-panel-flow [data-flow-id='bot:Musk']")).toBeVisible();
    await expect(page.locator("#mc-panel-flow [data-flow-id='group:musk']")).toContainText("Musk Fleet");
    const flowLabels = await page.locator("#mc-panel-flow .mc-node-label").allTextContents();
    for (const name of muskBots) expect(flowLabels).toContain(name);
    await expect.poll(() => page.locator("#mc-panel-flow .mc-ribbon").count()).toBeGreaterThan(0);
    await expectNoOverflow(page);
    const ownerBots = await page.locator("#mbot option").evaluateAll((nodes) => nodes.map((node) => node.value));
    const handoffBots = await page.locator("#whbot option").evaluateAll((nodes) => nodes.map((node) => node.value));
    for (const name of muskBots) {
      expect(ownerBots).toContain(name);
      expect(handoffBots).toContain(name);
    }
    await page.locator("#mc-tab-wallboard").click();
    await page.locator("#v-mission").scrollIntoViewIfNeeded();
    await pauseMission(page);
    await shotMissionV2(page, "mission-v2-390.png");
    expect(errors).toEqual([]);
  });
});

async function expectStaleBanner(page, lastCheckText) {
  const banner = page.locator("#mc-monitor-stale");
  await expect(banner).toBeVisible();
  await expect(banner).toHaveAttribute("role", "alert");
  await expect(banner).toContainText("Automated uptime checks are stale");
  await expect(banner).toContainText(">15 min");
  await expect(banner).toContainText("paused or missing the Vault secret");
  await expect(banner).toContainText(lastCheckText);
}

test("stale monitor banner shows Brisbane time across Site Monitor views", async ({ page }) => {
  const errors = watchPage(page);
  const net = watchAdminNetwork(page);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await openDashboard(page, {
    mission: staleMission({ monitor_stale: true, last_check_at: "2026-12-20T02:05:00.000Z" }),
    services: phaseServices()
  }, null, true, { home: true });
  await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
  await page.locator("#mc-tab-wallboard").click();
  await expect(page.locator("#mc-panel-wallboard")).toBeVisible();
  await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
  await page.locator("#mc-tab-flow").click();
  await expect(page.locator("#mc-panel-flow")).toBeVisible();
  await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
  await page.waitForTimeout(3500);
  expect(net.jsdelivr).toEqual([]);
  expect(net.csp).toEqual([]);
  expect(errors).toEqual([]);
});

test("stale monitor banner falls back when last_check_at is missing and hides when fresh", async ({ page }) => {
  const errors = watchPage(page);
  await openDashboard(page, {
    mission: staleMission({ monitor_stale: true, last_check_at: null })
  }, null, true, { home: true });
  await expectStaleBanner(page, "No automated checks recorded yet");
  await page.evaluate(() => {
    window.__hdMock.mission.summary.monitor_stale = false;
    window.__hdMock.mission.summary.last_check_at = "2026-12-20T02:05:00.000Z";
  });
  await page.locator("nav").getByRole("button", { name: "Site Monitor" }).click();
  await expect(page.locator("#mc-monitor-stale")).toBeHidden();
  expect(errors).toEqual([]);
});

test("missing monitor_stale stays hidden for older mission payloads", async ({ page }) => {
  await openDashboard(page, { mission: missionFixture() }, null, true, { home: true });
  await expect(page.locator("#mc-monitor-stale")).toBeHidden();
});

test("admin loads with no jsDelivr, CSP, console, or unused preload warnings", async ({ page }) => {
  const errors = watchPage(page);
  const net = watchAdminNetwork(page);
  await openDashboard(page, { mission: missionFixture() }, null, true, { home: true });
  await expect(page.locator("#v-mission")).toBeVisible();
  const vendor = await page.locator("script[src*='supabase-js-']").getAttribute("src");
  expect(vendor).toMatch(/^\/assets\/vendor\/supabase-js-2\.120\.1\.min\.js\?v=[a-f0-9]{10}$/);
  await page.waitForTimeout(3500);
  expect(net.jsdelivr).toEqual([]);
  expect(net.sentry).toEqual([]);
  expect(net.csp).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe("stale monitor banner at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the amber warning stays readable without horizontal overflow", async ({ page }) => {
    const errors = watchPage(page);
    const net = watchAdminNetwork(page);
    await openDashboard(page, {
      mission: staleMission({ monitor_stale: true, last_check_at: "2026-12-20T02:05:00.000Z" })
    }, null, true, { home: true });
    await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
    await expectNoOverflow(page);
    await page.locator("#mc-tab-wallboard").click();
    await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
    await expectNoOverflow(page);
    await page.locator("#mc-tab-flow").click();
    await expectStaleBanner(page, "20 Dec 2026, 12:05 pm AEST");
    await expectNoOverflow(page);
    await page.evaluate(() => {
      window.__hdMock.mission.summary.last_check_at = null;
    });
    await showNav(page, "Site Monitor");
    await expectStaleBanner(page, "No automated checks recorded yet");
    await expectNoOverflow(page);
    await page.evaluate(() => {
      window.__hdMock.mission.summary.monitor_stale = false;
    });
    await showNav(page, "Site Monitor");
    await expect(page.locator("#mc-monitor-stale")).toBeHidden();
    await page.waitForTimeout(3500);
    expect(net.jsdelivr).toEqual([]);
    expect(net.sentry).toEqual([]);
    expect(net.csp).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test("owner keeps Site Monitor, all tabs, and My jobs switching", async ({ page }) => {
  await openDashboard(page, {
    services: phaseServices(),
    workItems: jobsWorkItems(),
    projects: jobsProjects(),
    mission: missionFixture()
  }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: "Site Monitor" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-mission")).toBeVisible();
  for (const name of ["Site Monitor", /^My jobs/, /^Tickets/, "Work items", /^Services/, "Alerts", "Clients", "Projects", "Releases", /^Chats/, "Approvals", "With a bot", "Workload", "Staff"]) {
    await expect(page.locator("nav").getByRole("button", { name })).toBeVisible();
  }
  await showNav(page, /^My jobs/);
  await expect(page.locator("#jobssub")).toHaveText("Work assigned to one person. Owners can still see every service, ticket and project.");
  await expect(page.locator("#jobsperson")).toBeEnabled();
  await page.locator("#jobsperson").selectOption("staff-agent");
  await expect(page.locator("#job-work")).toContainText("Review the agent queue");
  await page.locator("#jobsperson").selectOption("unassigned");
  await expect(page.locator("#job-tickets")).toContainText("HD-ALI-001");
  await showNav(page, /^Tickets/);
  await expect(page.locator("#rows").getByRole("button", { name: "Assign to me" }).first()).toBeVisible();
});

test("an agent defaults to My jobs and only sees assigned work", async ({ page }) => {
  await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    services: phaseServices(),
    workItems: jobsWorkItems(),
    projects: jobsProjects(),
    releases: [{
      id: "rel-ali",
      service_id: "svc-aliquot",
      service_name: "Aliquot",
      environment: "staging",
      status: "deployed",
      commit_sha: "abc123",
      deployed_at: "2026-12-14T02:00:00.000Z"
    }, {
      id: "rel-help",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      environment: "production",
      status: "verified",
      commit_sha: "def456",
      deployed_at: "2026-12-15T14:30:00.000Z"
    }]
  }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: /^My jobs/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-jobs")).toBeVisible();
  await expect(page.locator("#v-mission")).toBeHidden();
  for (const name of ["Site Monitor", "Clients", "Approvals", "With a bot", "Workload", "Staff"]) {
    await expect(page.locator("nav").getByRole("button", { name })).toHaveCount(0);
  }
  for (const name of [/^My jobs/, /^Tickets/, "Work items", /^Services/, "Alerts", "Projects", "Releases", /^Chats/]) {
    await expect(page.locator("nav").getByRole("button", { name })).toBeVisible();
  }
  const missionCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_get_mission_control").length);
  expect(missionCalls).toBe(0);
  const workloadCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_workload_summary").length);
  expect(workloadCalls).toBe(0);
  await expect(page.locator("#jobssub")).toHaveText("Tickets, work items and projects assigned to you. Related services and releases appear with those jobs.");
  await expect(page.locator("#jobssub")).not.toContainText("Staff can still see every service, ticket and project.");
  await expect(page.locator("#jobsperson")).toBeDisabled();
  await expect(page.locator("#jobsperson option:checked")).toHaveText("Me (agent@example.com)");
  await expect(page.locator("#jobsperson option")).toHaveCount(1);
  await expect(page.locator("#job-work")).toContainText("Review the agent queue");
  await expect(page.locator("#job-work")).not.toContainText("Fix the overdue checkout");
  await expect(page.locator("#job-tickets")).toContainText("HD-CHAT-003");
  await expect(page.locator("#job-tickets")).not.toContainText("HD-BLD-014");
  await expect(page.locator("#job-projects")).toContainText("Agent rollout");
  await expect(page.locator("#job-projects")).not.toContainText("Sign in refresh");
  await expect(page.locator("#job-work").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await expect(page.locator("#n-jobs")).toHaveText("2");

  await showNav(page, /^Tickets/);
  await expect(page.getByRole("cell", { name: "HD-ALI-001" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "HD-CHAT-003" })).toHaveCount(0);
  await expect(page.locator("#n-tickets")).toHaveText("0");
  await expect(page.locator("#n-chats")).toHaveText("1");
  await showNav(page, /^Chats/);
  await expect(page.getByRole("cell", { name: "HD-CHAT-003" })).toBeVisible();
  await page.getByRole("cell", { name: "HD-CHAT-003" }).click();
  await page.locator("#dstatus").selectOption("waiting");
  await expect(page.locator("#smsg")).toHaveText("Status set to waiting.");
  await page.locator("#dtext").fill("Thanks, I am checking the order.");
  await page.getByRole("button", { name: "Send as chat reply" }).click();
  await expect(page.locator("#dmsg")).toHaveText("Chat reply sent.");
  await page.locator("#dclose").click();

  await showNav(page, "Work items");
  await expect(page.locator("#wrows")).toContainText("Review the agent queue");
  await expect(page.locator("#wrows")).not.toContainText("Triage the contact form");
  await expect(page.locator("#wnew")).toBeHidden();
  await expect(page.getByRole("button", { name: "New work item" })).toHaveCount(0);
  await page.locator("#wrows tr", { hasText: "Review the agent queue" }).click();
  await page.locator("#wstatus").selectOption("blocked");
  await page.getByRole("button", { name: "Save work item" }).click();
  await expect(page.locator("#wmsg")).toHaveText("Work item saved.");
  await page.locator("#wcomment").fill("Checked the agent queue.");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(page.locator("#wcomments")).toContainText("Checked the agent queue.");

  await showNav(page, "Projects");
  await expect(page.locator("#prows")).toContainText("Agent rollout");
  await expect(page.locator("#prows")).not.toContainText("Sign in refresh");
  await expect(page.locator("#pform")).toBeHidden();
  await expect(page.getByRole("button", { name: "New project" })).toHaveCount(0);

  await showNav(page, /^Services/);
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New service" })).toHaveCount(0);

  await showNav(page, "Releases");
  await expect(page.locator("#rrows")).toContainText("Aliquot");
  await expect(page.locator("#rrows")).toContainText("Arke Online Support");
  await expect(page.locator("#rform")).toBeHidden();
});

test("owner-only tab params fall back to My jobs for an agent", async ({ page }) => {
  for (const tab of ["mission", "workload", "approvals", "with_bot", "staff"]) {
    await page.goto("about:blank");
    await openDashboard(page, { email: "agent@example.com", userId: "auth-agent" }, "/admin/?tab=" + tab, true, { home: true });
    await expect(page.locator("#v-jobs")).toBeVisible();
    await expect(page.locator("nav").getByRole("button", { name: /^My jobs/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("#v-mission")).toBeHidden();
    const missionCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_get_mission_control").length);
    expect(missionCalls).toBe(0);
  }
});

test("an agent opening another person's ticket sees Ticket not found", async ({ page }) => {
  await openDashboard(page, { email: "agent@example.com", userId: "auth-agent" }, "/admin/?ticket=t2", true, { home: true });
  await expect(page.locator("#apperr")).toHaveText("Ticket not found");
  await expect(page.locator("#detail")).toHaveClass(/\boff\b/);
  await expect(page.locator("#dtitle")).not.toContainText("HD-BLD-014");
  await expect(page.locator("#dsub")).not.toHaveText("Report page is blank");
});

test("a viewer defaults to My jobs and stays read only", async ({ page }) => {
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    services: phaseServices(),
    tickets: dashboardState().tickets.map((ticket) => ticket.id === "t-chat" ? Object.assign({}, ticket, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : ticket),
    workItems: jobsWorkItems().map((row) => row.id === "w-agent" ? Object.assign({}, row, { assigned_to: "staff-viewer", assigned_to_email: "viewer@example.com" }) : row),
    projects: jobsProjects().map((row) => row.id === "prj-agent" ? Object.assign({}, row, { owner_id: "staff-viewer", owner_name: "viewer@example.com" }) : row)
  }, null, true, { home: true });
  await expect(page.locator("nav").getByRole("button", { name: /^My jobs/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#v-jobs")).toBeVisible();
  for (const name of ["Site Monitor", "Alerts", "Clients", "Approvals", "With a bot", "Workload", "Staff"]) {
    await expect(page.locator("nav").getByRole("button", { name })).toHaveCount(0);
  }
  const missionCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_get_mission_control").length);
  expect(missionCalls).toBe(0);
  await expect(page.locator("#jobsperson")).toBeDisabled();
  await expect(page.locator("#jobsperson option:checked")).toHaveText("Me (viewer@example.com)");
  await expect(page.locator("#job-work")).toContainText("Review the agent queue");
  await expect(page.locator("#job-work")).not.toContainText("Fix the overdue checkout");
  await expect(page.locator("#job-projects")).toContainText("Agent rollout");
  await expect(page.locator("#job-work").getByRole("combobox")).toHaveCount(0);
  await expect(page.locator("#job-work").getByRole("button", { name: "Assign to me" })).toHaveCount(0);
  await showNav(page, "Work items");
  await expect(page.locator("#weditor")).toBeHidden();
  await expect(page.locator("#wcommentbox")).toBeHidden();
  await showNav(page, "Projects");
  await expect(page.locator("#pform")).toBeHidden();
  await showNav(page, /^Services/);
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "New service" })).toHaveCount(0);
});

test.describe("non-owner my jobs at 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("agent My jobs stays usable without overflow", async ({ page }) => {
    await openDashboard(page, {
      email: "agent@example.com",
      userId: "auth-agent",
      services: phaseServices(),
      workItems: jobsWorkItems(),
      projects: jobsProjects()
    }, null, true, { home: true });
    await expect(page.locator("#v-jobs")).toBeVisible();
    await expect(page.locator("#jobsperson")).toBeDisabled();
    await expect(page.locator("#job-work")).toContainText("Review the agent queue");
    await expectNoOverflow(page);
    await page.locator("#menu").click();
    await expect(page.locator("nav").getByRole("button", { name: "Site Monitor" })).toHaveCount(0);
    await expect(page.locator("nav").getByRole("button", { name: /^My jobs/ })).toBeVisible();
  });
});

const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const TINY_PDF = Buffer.from("%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

const publicTurnstileStub = `
window.turnstile = {
  render: function (el) {
    var node = typeof el === "string" ? document.querySelector(el) : el;
    if (node && !node.querySelector('[name="cf-turnstile-response"]')) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "cf-turnstile-response";
      input.value = "test-token";
      node.appendChild(input);
    }
    return "stub";
  },
  reset: function () {}
};
`;

async function stubPublicTurnstile(page) {
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    if (route.request().resourceType() === "script") {
      await route.fulfill({ status: 200, contentType: "application/javascript", body: publicTurnstileStub });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
}

async function fillPublicTicket(page) {
  await page.locator("#site").fill("Aliquot");
  await page.locator("#role").selectOption("Business owner");
  await page.locator("#type").selectOption("Website down");
  await page.locator("#msg").fill("Need help signing in today");
  await page.locator("#email").fill("alex@example.com");
}

test("public ticket form accepts PNG and PDF attachments and submits multipart", async ({ page }) => {
  await stubPublicTurnstile(page);
  const submits = [];
  await page.route("**/submit-ticket", async (route) => {
    const request = route.request();
    submits.push({
      contentType: request.headers()["content-type"] || "",
      body: request.postDataBuffer()
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, number: "HD-ALI-099", attachments_count: 2 })
    });
  });
  await page.goto("/");
  await expect(page.locator("#attachments")).toHaveAttribute("accept", ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf");
  await expect(page.locator("#attach-help")).toContainText("Up to 3 files");
  await expect(page.locator("#attach-help")).toContainText("Do not attach passwords, PINs or health details");
  await page.locator("#attachments").setInputFiles([
    { name: "shot.png", mimeType: "image/png", buffer: TINY_PNG },
    { name: "notes.pdf", mimeType: "application/pdf", buffer: TINY_PDF }
  ]);
  await expect(page.locator("#attach-list")).toContainText("shot.png");
  await expect(page.locator("#attach-list")).toContainText("notes.pdf");
  await expect(page.locator("#attach-list")).toContainText("PDF");
  await expect(page.locator("#attach-list img")).toHaveCount(1);
  await expect(page.locator("#attach-list img")).toHaveAttribute("src", /^data:image\/png/);
  await fillPublicTicket(page);
  await page.locator("#send").click();
  await expect(page.locator("#tnum")).toHaveText("HD-ALI-099");
  expect(submits).toHaveLength(1);
  expect(submits[0].contentType).toMatch(/^multipart\/form-data;/);
  const payload = submits[0].body.toString("latin1");
  expect(payload).toContain('name="attachments"');
  expect(payload).toContain("shot.png");
  expect(payload).toContain("notes.pdf");
  expect(payload).toContain('name="site"');
  expect(payload).toContain('name="turnstile_token"');
});

test("public ticket form rejects SVG oversized and extra files and can remove a file", async ({ page }) => {
  await stubPublicTurnstile(page);
  await page.goto("/");
  await page.locator("#attachments").setInputFiles({ name: "icon.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg></svg>") });
  await expect(page.locator("#e-attachments")).toHaveText("Only PNG, JPEG, WebP and PDF files are allowed.");
  await expect(page.locator("#attach-list li")).toHaveCount(0);
  await page.locator("#attachments").setInputFiles({
    name: "huge.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 1)
  });
  await expect(page.locator("#e-attachments")).toHaveText("Each file must be 5 MB or smaller.");
  await page.locator("#attachments").setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: TINY_PNG },
    { name: "b.png", mimeType: "image/png", buffer: TINY_PNG },
    { name: "c.png", mimeType: "image/png", buffer: TINY_PNG },
    { name: "d.png", mimeType: "image/png", buffer: TINY_PNG }
  ]);
  await expect(page.locator("#attach-list li")).toHaveCount(3);
  await expect(page.locator("#e-attachments")).toHaveText("You can attach up to 3 files.");
  await page.getByRole("button", { name: "Remove a.png" }).click();
  await expect(page.locator("#attach-list")).not.toContainText("a.png");
  await expect(page.locator("#attach-list li")).toHaveCount(2);
});

test("public ticket form keeps JSON submit when no files are attached", async ({ page }) => {
  await stubPublicTurnstile(page);
  const submits = [];
  await page.route("**/submit-ticket", async (route) => {
    const request = route.request();
    submits.push({
      contentType: request.headers()["content-type"] || "",
      body: request.postDataJSON()
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, number: "HD-ALI-100" })
    });
  });
  await page.goto("/");
  await fillPublicTicket(page);
  await page.locator("#send").click();
  await expect(page.locator("#tnum")).toHaveText("HD-ALI-100");
  expect(submits[0].contentType).toContain("application/json");
  expect(submits[0].body.site).toBe("Aliquot");
});

test("public ticket form shows the attachments field error from the API", async ({ page }) => {
  await stubPublicTurnstile(page);
  await page.route("**/submit-ticket", async (route) => {
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "validation", fields: { attachments: "too_large" } })
    });
  });
  await page.goto("/");
  await page.locator("#attachments").setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: TINY_PNG });
  await fillPublicTicket(page);
  await page.locator("#send").click();
  await expect(page.locator("#e-attachments")).toHaveText("Each file must be 5 MB or smaller.");
  await expect(page.locator("#err")).toBeVisible();
});

test("ticket drawer lists attachments and downloads through staff-attachment-url", async ({ page }) => {
  const downloads = [];
  page.on("request", (req) => {
    if (req.url().includes("/functions/v1/staff-attachment-url")) {
      downloads.push({
        authorization: req.headers().authorization || "",
        body: req.postDataJSON()
      });
    }
  });
  await openDashboard(page, {
    ticketAttachments: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        ticket_id: "t1",
        original_filename: "<b>shot.png</b>",
        mime_type: "image/png",
        size_bytes: 2048,
        created_at: "2026-12-16T00:50:00.000Z"
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        ticket_id: "t1",
        original_filename: "notes.pdf",
        mime_type: "application/pdf",
        size_bytes: 4096,
        created_at: "2026-12-16T00:51:00.000Z"
      }
    ]
  });
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dtitle")).toContainText("HD-ALI-001");
  await expect(page.locator("#tattach")).toContainText("<b>shot.png</b>");
  await expect(page.locator("#tattach")).toContainText("PNG");
  await expect(page.locator("#tattach")).toContainText("2 KB");
  await expect(page.locator("#tattach")).toContainText("notes.pdf");
  await expect(page.locator("#tattach")).toContainText("PDF");
  await expect(page.locator("#tattach b")).toHaveCount(0);
  await page.getByRole("button", { name: "Download <b>shot.png</b>" }).click();
  await expect.poll(() => downloads.length).toBe(1);
  expect(downloads[0].authorization).toBe("Bearer test-access-token");
  expect(downloads[0].body).toEqual({ attachment_id: "11111111-1111-4111-8111-111111111111" });
});

test("ticket drawer still opens when ticket attachments fail to load", async ({ page }) => {
  await openDashboard(page, { failTicketAttachments: true });
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#dtitle")).toContainText("HD-ALI-001");
  await expect(page.locator("#detail")).not.toHaveClass(/\boff\b/);
  await expect(page.locator("#tattach")).toContainText("Could not load ticket attachments.");
});

function maintenanceServices() {
  const markup = "<img src=x onerror=window.__xss=1>";
  return phaseServices().map((row) => {
    if (row.id === "svc-arke") {
      return Object.assign({}, row, {
        maintenance_package: "full_monitoring",
        maintenance_notes: "Watch the contact form after each deploy.",
        sentry_project_slug: "arke-help",
        monitoring_paused: false,
        account_status: "active",
        subscription_tier: "business",
        degraded_ms_threshold: 1500,
        is_healthcare: false,
        attachments_enabled: true,
        last_backup_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        last_backup_status: "success"
      });
    }
    if (row.id === "svc-aliquot") {
      return Object.assign({}, row, {
        maintenance_package: "uptime_only",
        maintenance_notes: markup,
        sentry_project_slug: "aliquot",
        monitoring_paused: false
      });
    }
    if (row.id === "svc-peptide") {
      return Object.assign({}, row, {
        maintenance_package: "paused",
        maintenance_notes: null,
        monitoring_paused: true
      });
    }
    return Object.assign({}, row, {
      maintenance_package: "client_managed",
      maintenance_notes: "Client looks after DNS.",
      live_url: null
    });
  });
}

function maintenanceTemplates() {
  return [
    { id: "mt-ssl", service_id: "svc-arke", title: "Weekly SSL check", cadence: "weekly", next_due_at: "2026-12-23T00:00:00.000Z", enabled: true, owner_bot: "Help Desk" },
    { id: "mt-off", service_id: "svc-arke", title: "Disabled backup", cadence: "monthly", next_due_at: "2026-12-24T00:00:00.000Z", enabled: false, owner_bot: "Help Desk" },
    { id: "mt-review", service_id: "svc-arke", title: "Fortnightly review", cadence: "fortnightly", next_due_at: "2026-12-29T00:00:00.000Z", enabled: true, owner_bot: "Help Desk" }
  ];
}

test("service cards and detail show maintenance package, notes and active checks", async ({ page }) => {
  const markup = "<img src=x onerror=window.__xss=1>";
  await openDashboard(page, {
    services: maintenanceServices(),
    templates: maintenanceTemplates(),
    healthChecks: [{
      id: "hc-arke",
      service_id: "svc-arke",
      health_status: "healthy",
      http_status: 200,
      response_ms: 84,
      checked_at: "2026-12-22T01:55:00.000Z"
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(serviceCard(page, "Arke Online Support").getByText("Full Monitoring", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Aliquot").getByText("Uptime Only", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Peptide Doctor").getByText("Paused", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "DNS and domains (IONOS, Name.com, Cloudflare, GoDaddy)").getByText("Client-Managed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#svcmaint-title")).toHaveText("Maintenance Package & Checks");
  await expect(page.locator("#svcmaintbadge")).toContainText("Full Monitoring");
  await expect(page.locator("#svcmaintpkg")).toHaveValue("full_monitoring");
  await expect(page.locator("#svcmaintnotes")).toHaveValue("Watch the contact form after each deploy.");
  await expect(page.getByRole("button", { name: "Save maintenance" })).toBeVisible();
  await expect(page.locator("#svcchecks")).toContainText("Uptime check");
  await expect(page.locator("#svcchecks")).toContainText("Every 5 min");
  await expect(page.locator("#svcchecks")).toContainText("Error tracking");
  await expect(page.locator("#svcchecks")).toContainText("Hourly (Mon-Fri)");
  await expect(page.locator("#svcchecks")).toContainText("Linked (arke-help)");
  await expect(page.locator("#svcchecks")).toContainText("SSL certificate expiry");
  await expect(page.locator("#svcchecks")).toContainText("Daily");
  await expect(page.locator("#svcchecks tr").filter({ hasText: "SSL certificate expiry" })).toContainText("22 Dec 2026, 11:55 am");
  await expect(page.locator("#svcchecks")).toContainText("Security & maintenance audit");
  await expect(page.locator("#svcchecks")).toContainText("Fortnightly (Tue)");
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Security & maintenance audit" })).toContainText("Scheduled");
  await expect(page.locator("#svcchecks")).toContainText("Weekly SSL check");
  await expect(page.locator("#svcchecks")).toContainText("Fortnightly review");
  await expect(page.locator("#svcchecks")).not.toContainText("Disabled backup");
  await expect(page.locator("#svcchecks")).toContainText("Healthy, HTTP 200, 84 ms");

  await page.locator("#svcback").click();
  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await expect(page.locator("#svcmaintnotes")).toHaveValue(markup);
  await expect(page.locator("#svcmaint img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test("service drawer shows account status, subscription tier, degraded threshold and backup status", async ({ page }) => {
  await openDashboard(page, {
    services: maintenanceServices(),
    templates: maintenanceTemplates(),
    healthChecks: [{
      id: "hc-arke",
      service_id: "svc-arke",
      health_status: "healthy",
      http_status: 200,
      response_ms: 84,
      checked_at: "2026-12-22T01:55:00.000Z"
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(serviceCard(page, "Arke Online Support").getByText("Active", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Arke Online Support").getByText("Business", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#svcbadges")).toContainText("Active");
  await expect(page.locator("#svcbadges")).toContainText("Business");
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Uptime check" })).toContainText("Degraded > 1,500 ms");
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Daily off-site backup" })).toContainText("Success");
  await expect(page.locator("#svcmaintpkg")).toHaveValue("full_monitoring");
  await expect(page.getByRole("button", { name: "Save maintenance" })).toBeVisible();
});

test("owner and agent can save a service maintenance package and notes", async ({ page }) => {
  await openDashboard(page, {
    services: maintenanceServices(),
    templates: maintenanceTemplates()
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await page.locator("#svcmaintpkg").selectOption("paused");
  await page.locator("#svcmaintnotes").fill("Pause checks while the host migrates.");
  await page.getByRole("button", { name: "Save maintenance" }).click();
  await expect(page.locator("#svcmaintmsg")).toHaveText("Maintenance saved.");
  await expect(page.locator("#svcmaintbadge")).toContainText("Paused");
  await expect(page.locator("#svcbadges")).toContainText("Paused");
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Uptime check" })).toContainText("Paused");
  const ownerSave = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_service_maintenance").map((call) => call.args));
  expect(ownerSave[0]).toEqual({
    p_service_id: "svc-arke",
    p_maintenance_package: "paused",
    p_maintenance_notes: "Pause checks while the host migrates."
  });
  await page.locator("#svcback").click();
  await expect(serviceCard(page, "Arke Online Support").getByText("Paused", { exact: true })).toBeVisible();

  await page.goto("about:blank");
  await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    services: maintenanceServices(),
    templates: maintenanceTemplates(),
    workItems: [{
      id: "w-arke",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      title: "Watch the support site",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      checklist: []
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await page.locator("#svcmaintpkg").selectOption("client_managed");
  await page.locator("#svcmaintnotes").fill("Client owns the package this month.");
  await page.getByRole("button", { name: "Save maintenance" }).click();
  await expect(page.locator("#svcmaintmsg")).toHaveText("Maintenance saved.");
  await expect(page.locator("#svcmaintbadge")).toContainText("Client-Managed");
  const agentSave = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_service_maintenance").map((call) => call.args));
  expect(agentSave[0].p_maintenance_package).toBe("client_managed");
});

test("a viewer sees read-only maintenance package and notes", async ({ page }) => {
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    services: maintenanceServices(),
    templates: maintenanceTemplates(),
    workItems: [{
      id: "w-arke",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      title: "Watch the support site",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-viewer",
      assigned_to_email: "viewer@example.com",
      checklist: []
    }]
  }, null, true, { home: true });
  await showNav(page, /^Services/);
  await expect(serviceCard(page, "Arke Online Support").getByText("Full Monitoring", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#svcmaintbadge")).toContainText("Full Monitoring");
  await expect(page.locator("#svcmaintnotesread")).toHaveText("Watch the contact form after each deploy.");
  await expect(page.locator("#svcmaintpkg")).toBeHidden();
  await expect(page.locator("#svcmaintnotes")).toBeHidden();
  await expect(page.getByRole("button", { name: "Save maintenance" })).toBeHidden();
  await expect(page.locator("#svcchecks")).toContainText("Uptime check");
  await expect(page.locator("#svcchecks")).toContainText("Weekly SSL check");
  const writes = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_update_service_maintenance").length);
  expect(writes).toBe(0);

  await page.locator("#svcback").click();
  await openDashboard(page, {
    email: "viewer@example.com",
    userId: "auth-viewer",
    services: maintenanceServices().map((row) => row.id === "svc-arke" ? Object.assign({}, row, { maintenance_notes: null }) : row),
    workItems: [{
      id: "w-arke",
      service_id: "svc-arke",
      service_name: "Arke Online Support",
      title: "Watch the support site",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-viewer",
      assigned_to_email: "viewer@example.com",
      checklist: []
    }]
  }, "/admin/?tab=services", true, { home: true });
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#svcmaintnotesread")).toHaveText("No maintenance notes.");
});

function sitesFlowsServices() {
  const markup = "<img src=x onerror=window.__xss=1>";
  return [
    {
      id: "svc-help",
      code: "ARKEHELP",
      name: "Arke Online Support",
      service_type: "arke_product",
      live_url: "https://arkehelp.com",
      dns_host: "arkehelp.com",
      owner_bot: "Help Desk",
      health_status: "healthy",
      last_health_check_at: "2026-12-22T01:00:00.000Z",
      ssl_expires_at: "2027-06-01T00:00:00.000Z",
      domain_expires_at: "2027-06-01T00:00:00.000Z",
      sentry_project_slug: "arke-help",
      last_backup_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      last_backup_status: "success",
      last_latency_ms: 110,
      degraded_ms_threshold: 1500,
      subscription_tier: "business",
      account_status: "active",
      maintenance_package: "full_monitoring",
      is_healthcare: false,
      monitoring_paused: false,
      active: true,
      open_tickets: 0,
      open_work_items: 0,
      needs_attention: false
    },
    {
      id: "svc-aliquot",
      code: "ALIQUOT",
      name: "Aliquot",
      service_type: "client_platform",
      live_url: "https://aliquotcompound.com",
      dns_host: "cloudflare",
      owner_bot: "Aliquot Ops",
      health_status: "degraded",
      last_health_check_at: "2026-12-22T01:00:00.000Z",
      ssl_expires_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      domain_expires_at: "2027-06-01T00:00:00.000Z",
      subscription_tier: "growth",
      account_status: "active",
      maintenance_package: "uptime_only",
      is_healthcare: false,
      monitoring_paused: false,
      active: true,
      open_tickets: 2,
      open_work_items: 1,
      needs_attention: true
    },
    {
      id: "svc-peptide",
      code: "PEPTIDEDOC",
      name: "Peptide Doctor",
      service_type: "lead_site",
      live_url: "https://peptidedoctorau.com",
      lovable_project_id: "lov-peptide",
      owner_bot: "Lead Pages",
      health_status: "down",
      ssl_expires_at: "2026-12-20T00:00:00.000Z",
      last_backup_status: "failed",
      last_backup_at: "2026-12-19T00:00:00.000Z",
      subscription_tier: "essential",
      is_healthcare: true,
      monitoring_paused: false,
      active: true,
      open_tickets: 1,
      notes: markup,
      needs_attention: true
    },
    {
      id: "svc-bot",
      code: "ARKEBOT",
      name: "Arke Bot",
      service_type: "arke_product",
      owner_bot: "Arke Bot",
      health_status: "unknown",
      monitoring_paused: true,
      maintenance_package: "paused",
      subscription_tier: "internal",
      active: true,
      open_tickets: 0,
      needs_attention: false
    },
    {
      id: "svc-dns",
      code: "INFRA_DNS",
      name: "DNS and domains",
      service_type: "shared_infra",
      owner_bot: "Server Desk",
      health_status: "unknown",
      maintenance_package: "client_managed",
      account_status: "client_managed",
      dns_host: "ionos",
      subscription_tier: "standard",
      active: true,
      open_tickets: 0,
      needs_attention: false
    }
  ];
}

test("sites and flows attention queue, filters, drawer and flow controls", async ({ page }) => {
  await openDashboard(page, {
    services: sitesFlowsServices(),
    journeysReady: true,
    journeys: [
      { id: "j-checkout", service_id: "svc-peptide", journey_key: "checkout", name: "Checkout", last_status: "failed", enabled: true }
    ],
    portalReady: true,
    clientUsers: [{ id: "cli-1", email: "pat@example.com", display_name: "Pat", status: "invited" }],
    clientAccess: [{ client_user_id: "cli-1", service_id: "svc-peptide", revoked_at: null }],
    tickets: dashboardState().tickets,
    healthChecks: [{
      id: "hc-help",
      service_id: "svc-help",
      health_status: "healthy",
      http_status: 200,
      response_ms: 110,
      checked_at: "2026-12-22T01:55:00.000Z"
    }]
  }, "/admin/?tab=services", true, { home: true });

  await expect(page.getByRole("heading", { name: "Sites & Flows" })).toBeVisible();
  await expect(page.locator("#attention-queue")).toBeVisible();
  await expect(page.locator("#attention-list")).toContainText("Peptide Doctor is down");
  await expect(page.locator("#attention-list")).toContainText("Aliquot is degraded");
  await expect(page.locator("#attention-list")).toContainText("Peptide Doctor SSL expiry");
  await expect(page.locator("#attention-list")).toContainText("Peptide Doctor journey failed");
  await expect(page.locator("#attention-list")).toContainText("Aliquot has open tickets");
  await expect(serviceCard(page, "Arke Online Support").locator(".scorebadge")).toContainText("Site Care Score:");
  await expect(serviceCard(page, "Peptide Doctor").locator(".scorebadge")).toContainText("/100");

  await page.locator("#fsvcstatus").selectOption("down");
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();
  await page.locator("#fsvctier").selectOption("business");
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();
  await page.locator("#fsvcprovider").selectOption("lovable");
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();
  await page.locator("#fhealthcare").check();
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();
  await page.locator("#fsvcstatus").selectOption("paused");
  await expect(page.getByRole("button", { name: "Arke Bot", exact: true })).toBeVisible();
  await page.locator("#svcclear").click();
  await page.locator("#fsvcstatus").selectOption("client_managed");
  await expect(page.getByRole("button", { name: "DNS and domains", exact: true })).toBeVisible();
  await page.locator("#svcclear").click();
  await page.locator("#fsvcq").fill("aliquot");
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Peptide Doctor", exact: true })).toHaveCount(0);
  await page.locator("#fsvcq").fill("<img src=x onerror=window.__xss=1>");
  await expect(page.locator("#svcempty")).toBeVisible();
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await page.locator("#svcclear").click();

  await page.locator("#attention-list").getByRole("button", { name: /Peptide Doctor is down/ }).click();
  await expect(page.locator("#v-service")).not.toHaveClass(/\boff\b/);
  await expect(page.locator("#svctitle")).toHaveText("Peptide Doctor");
  await expect(page.locator("#svcscore")).toContainText("Site Care Score:");
  await expect(page.locator("#svcscore")).toContainText("Critical override");
  await expect(page.locator("#dpanel-health")).toContainText("SSL expiry");
  await page.locator("#dtab-flows").click();
  await expect(page.locator("#dpanel-flows")).toContainText("Checkout");
  await expect(page.locator("#dpanel-flows")).toContainText("failed");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#dpanel-flows").getByRole("button", { name: "Pause journey" }).click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Journey paused.");
  const journeySave = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_customer_journey").map((call) => call.args));
  expect(journeySave[0]).toMatchObject({ p_id: "j-checkout", p_enabled: false });
  await page.locator("#dtab-backups").click();
  await expect(page.locator("#dpanel-backups")).toContainText("Failed");
  await page.locator("#dtab-portal").click();
  await expect(page.locator("#dpanel-portal")).toContainText("pat@example.com");
  await expect(page.locator("#v-service img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();

  await page.locator("#portalemail").fill("newclient@example.com");
  await page.locator("#portalname").fill("New Client");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Create portal invite" }).click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Invite email sent.");
  const invite = await page.evaluate(() => window.__hdMock.inviteCalls || []);
  expect(invite[0].body).toMatchObject({ email: "newclient@example.com", service_ids: ["svc-peptide"] });

  await page.keyboard.press("Escape");
  await expect(page.locator("#v-service")).toHaveClass(/\boff\b/);
  await expect(page.locator("#v-services")).toBeVisible();

  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#dpanel-health")).toContainText("110 ms");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Pause monitoring" }).click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Monitoring was not changed.");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Pause monitoring" }).click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Monitoring paused.");
  const paused = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args));
  expect(paused[0]).toMatchObject({ p_id: "svc-help", p_monitoring_paused: true });

  await page.getByRole("button", { name: "Log manual check" }).click();
  await expect(page.locator("#hvnotes")).toBeFocused();
  await page.getByRole("button", { name: "Open tickets", exact: true }).click();
  await expect(page.locator("#v-tickets")).toBeVisible();
});

test("sites and flows stays honest when journeys and portal RPCs are missing", async ({ page }) => {
  await openDashboard(page, { services: sitesFlowsServices() }, "/admin/?tab=services", true, { home: true });
  await page.getByRole("button", { name: "Peptide Doctor", exact: true }).click();
  await page.locator("#dtab-flows").click();
  await expect(page.locator("#dpanel-flows")).toContainText("Customer journeys are not available on this backend yet.");
  await page.locator("#dtab-portal").click();
  await expect(page.locator("#dpanel-portal")).toContainText("Client portal access RPCs are not available on this backend yet.");
});

test("sites and flows review fixes cover pause state, labels, portal fail-closed and provider priority", async ({ page }) => {
  const services = sitesFlowsServices().concat([
    {
      id: "svc-paused-account",
      code: "PAUSEACC",
      name: "Paused Account Site",
      service_type: "client_platform",
      owner_bot: "Help Desk",
      health_status: "healthy",
      account_status: "paused",
      monitoring_paused: false,
      maintenance_package: "full_monitoring",
      dns_host: "ionos",
      active: true,
      open_tickets: 0
    },
    {
      id: "svc-ionos",
      code: "IONOSSITE",
      name: "Cloudflare marketing microsite",
      service_type: "lead_site",
      owner_bot: "Lead Pages",
      health_status: "healthy",
      dns_host: "ionos",
      live_url: "https://cloudflare-example.test",
      active: true,
      open_tickets: 0
    }
  ]);

  await openDashboard(page, {
    services: services,
    journeysReady: true,
    portalReady: true,
    failClientAccess: true,
    clientUsers: [
      { id: "cli-1", email: "pat@example.com", display_name: "Pat", status: "invited" },
      { id: "cli-2", email: "other@example.com", display_name: "Other", status: "active" }
    ],
    clientAccess: [{ client_user_id: "cli-1", service_id: "svc-peptide", revoked_at: null }]
  }, "/admin/?tab=services", true, { home: true });

  await page.locator("#fsvcprovider").selectOption("ionos");
  await expect(page.getByRole("button", { name: "Cloudflare marketing microsite", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "DNS and domains", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();

  await page.getByRole("button", { name: "Arke Bot", exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Resume monitoring" }).click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Monitoring resumed.");
  const resumed = await page.evaluate(() => ({
    upsert: window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args),
    maint: window.__hdMock.calls.filter((call) => call.name === "staff_update_service_maintenance").map((call) => call.args)
  }));
  expect(resumed.upsert[0]).toMatchObject({ p_id: "svc-bot", p_monitoring_paused: false });
  expect(resumed.maint[0]).toMatchObject({ p_service_id: "svc-bot", p_maintenance_package: "full_monitoring" });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Paused Account Site", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume monitoring" })).toBeDisabled();
  await expect(page.locator("#svcflowacts")).toContainText("paused at the account level");
  await expect(page.getByRole("button", { name: "Log manual check" })).toBeVisible();
  await page.locator("#dtab-portal").click();
  await expect(page.locator("#dpanel-portal")).toContainText("Could not load client portal access.");
  await expect(page.locator("#dpanel-portal")).not.toContainText("pat@example.com");
  await expect(page.locator("#dpanel-portal")).not.toContainText("other@example.com");
  await expect(page.getByRole("button", { name: "Revoke access" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create portal invite" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.goto("about:blank");
  await openDashboard(page, {
    email: "agent@example.com",
    userId: "auth-agent",
    services: sitesFlowsServices(),
    workItems: [{
      id: "w-bot",
      service_id: "svc-bot",
      service_name: "Arke Bot",
      title: "Watch the bot service",
      status: "in_progress",
      kind: "maintenance",
      priority: "normal",
      assigned_to: "staff-agent",
      assigned_to_email: "agent@example.com",
      checklist: []
    }]
  }, "/admin/?tab=services", true, { home: true });
  await page.getByRole("button", { name: "Arke Bot", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume monitoring" })).toBeDisabled();
  await expect(page.locator("#svcflowacts")).toContainText("Only an owner can resume it");
  const writes = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").length);
  expect(writes).toBe(0);
});

test.describe("sites and flows at 390px and 1440px", () => {
  test("attention queue, filters and drawer fit a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDashboard(page, { services: sitesFlowsServices() }, "/admin/?tab=services", true, { home: true });
    await expect(page.locator("#attention-queue")).toBeVisible();
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "Peptide Doctor", exact: true }).click();
    await expect(page.locator("#svctitle")).toHaveText("Peptide Doctor");
    await expectNoOverflow(page);
    await page.keyboard.press("Escape");
    await expect(page.locator("#v-service")).toHaveClass(/\boff\b/);
  });

  test("sites list and drawer fit a desktop canvas", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDashboard(page, { services: sitesFlowsServices() }, "/admin/?tab=services", true, { home: true });
    await expect(page.getByRole("heading", { name: "Sites & Flows" })).toBeVisible();
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
    await expect(page.locator("#svcscore")).toContainText("Site Care Score:");
    await expectNoOverflow(page);
  });
});

function restoreDrill(over) {
  return Object.assign({
    id: "drill-1",
    service_id: "svc-help",
    status: "passed",
    checksum_matched: true,
    drilled_at: "2026-12-22T00:10:00.000Z",
    created_at: "2026-12-22T00:00:00.000Z"
  }, over || {});
}

async function openSiteBackups(page, over) {
  await openDashboard(page, Object.assign({ services: sitesFlowsServices() }, over || {}), "/admin/?tab=services", true, { home: true });
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await page.locator("#dtab-backups").click();
}

async function expectRestoreDrillQuery(page) {
  const calls = await page.evaluate(() => (window.__hdMock.calls || []).filter((call) => call.table === "backup_restore_drills"));
  expect(calls.length).toBeGreaterThan(0);
  expect(calls[0].select).toBe("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at");
  expect(calls[0].order).toEqual({ key: "drilled_at", asc: false });
}

test("admin backups drawer shows a SHA-256 integrity badge without claiming a full restore", async ({ page }) => {
  await openSiteBackups(page, { backupRestoreDrills: [restoreDrill({ verification_mode: "s3_sha256" })] });
  await expect(page.locator("#dpanel-backups")).toContainText("Last backup");
  await expect(page.locator("#restore-drill")).toHaveText(/Backup Integrity Verified \(SHA-256\): .+/);
  await expect(page.locator("#restore-drill-pill")).toHaveText("Integrity verified");
  await expect(page.locator("#svcgroups")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Isolated DB");
  await expect(page.locator("#restore-pitr")).toHaveCount(0);
  await expectRestoreDrillQuery(page);
});

test("admin backups drawer shows an isolated DB restore badge when that drill passed", async ({ page }) => {
  await openSiteBackups(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "isolated_db_restore",
      isolated_db_restored: true
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Verified Restore \(Isolated DB\): .+/);
  await expect(page.locator("#restore-drill-pill")).toHaveText("Restore verified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Backup Integrity Verified");
  await expectRestoreDrillQuery(page);
});

test("admin backups drawer shows Restore to a chosen time only when PITR is verified with a recoverable time", async ({ page }) => {
  await openSiteBackups(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "isolated_db_restore",
      isolated_db_restored: true,
      pitr_verified: true,
      pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z"
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Verified Restore \(Isolated DB\): .+/);
  await expect(page.locator("#restore-pitr")).toHaveText(/Restore to a chosen time: earliest recoverable .+/);
  await expect(page.locator("#restore-pitr-pill")).toHaveText("Restore to a chosen time");
  await expectRestoreDrillQuery(page);

  await page.goto("about:blank");
  await openSiteBackups(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "s3_sha256",
      pitr_verified: true
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Backup Integrity Verified \(SHA-256\): .+/);
  await expect(page.locator("#restore-pitr")).toHaveCount(0);
  await expect(page.locator("#restore-pitr-pill")).toHaveCount(0);
  await expect(page.locator("#dpanel-backups")).not.toContainText("Restore to a chosen time");
});

test("admin backups drawer shows a failed restore drill without a verified badge", async ({ page }) => {
  await openSiteBackups(page, { backupRestoreDrills: [restoreDrill({ status: "failed", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Restore Drill: Failed \(.+\)/);
  await expect(page.locator("#restore-drill-pill")).toHaveText("Restore failed");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Backup Integrity Verified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Restore to a chosen time");
});

test("admin backups drawer stays unverified for skipped drills, empty tables, and a missing table", async ({ page }) => {
  await openSiteBackups(page, { backupRestoreDrills: [restoreDrill({ status: "skipped_unconfigured", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#restore-drill-pill")).toHaveText("Restore unverified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Restore to a chosen time");

  await page.goto("about:blank");
  await openSiteBackups(page, { backupRestoreDrills: [] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");

  await page.goto("about:blank");
  await openSiteBackups(page, { backupRestoreDrillsMissing: true });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Backup Integrity Verified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Restore to a chosen time");
});

test("admin does not treat a passed drill with checksum_matched false as verified", async ({ page }) => {
  await openSiteBackups(page, { backupRestoreDrills: [restoreDrill({ status: "passed", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#restore-drill-pill")).toHaveText("Restore unverified");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#dpanel-backups")).not.toContainText("Backup Integrity Verified");
});

test("admin restore badge fits a 390px drawer without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSiteBackups(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "isolated_db_restore",
      isolated_db_restored: true,
      pitr_verified: true,
      pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z"
    })]
  });
  await expect(page.locator("#restore-drill")).toBeVisible();
  await expect(page.locator("#restore-drill")).toContainText("Isolated DB");
  await expect(page.locator("#restore-pitr")).toContainText("Restore to a chosen time");
  await expectNoOverflow(page);
});

function cadenceServices() {
  return sitesFlowsServices().map((row) => {
    if (row.id === "svc-help") {
      return Object.assign({}, row, { subscription_tier: "enterprise", uptime_interval_seconds: 60 });
    }
    if (row.id === "svc-aliquot") {
      return Object.assign({}, row, { uptime_interval_seconds: 300 });
    }
    if (row.id === "svc-peptide") {
      return Object.assign({}, row, { uptime_interval_seconds: null });
    }
    return Object.assign({}, row);
  });
}

test("sites directory and live health drawer show 1-min, 5-min and missing cadence fallbacks", async ({ page }) => {
  await openDashboard(page, { services: cadenceServices() }, "/admin/?tab=services", true, { home: true });
  await expect(serviceCard(page, "Arke Online Support").getByText("1-min Enterprise", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Aliquot").getByText("5-min", { exact: true })).toBeVisible();
  await expect(serviceCard(page, "Peptide Doctor").getByText("5-min", { exact: true })).toBeVisible();
  await expect(page.locator("#fsvcstatus")).toBeVisible();
  await expect(page.locator("#attention-queue")).toBeVisible();

  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#dpanel-health")).toBeVisible();
  await expect(page.locator("#dpanel-health").getByText("1-min Enterprise", { exact: true })).toBeVisible();
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Uptime check" })).toContainText("Every 1 min");
  await page.locator("#svcback").click();

  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await expect(page.locator("#dpanel-health").getByText("5-min", { exact: true })).toBeVisible();
  await expect(page.locator("#svcchecks tr").filter({ hasText: "Uptime check" })).toContainText("Every 5 min");
  await page.locator("#svcback").click();

  await page.getByRole("button", { name: "Peptide Doctor", exact: true }).click();
  await expect(page.locator("#dpanel-health").getByText("5-min", { exact: true })).toBeVisible();
  await expect(page.locator("#dpanel-health")).not.toContainText("1-min Enterprise");
});

test("sites directory falls back to 5-min when uptime_interval_seconds is absent", async ({ page }) => {
  await openDashboard(page, { services: sitesFlowsServices() }, "/admin/?tab=services", true, { home: true });
  await expect(serviceCard(page, "Arke Online Support").getByText("5-min", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
  await expect(page.locator("#dpanel-health").getByText("5-min", { exact: true })).toBeVisible();
});

test.describe("uptime cadence at 390px", () => {
  test("enterprise cadence badges fit a phone on the sites list and live health drawer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDashboard(page, { services: cadenceServices() }, "/admin/?tab=services", true, { home: true });
    await expect(serviceCard(page, "Arke Online Support").getByText("1-min Enterprise", { exact: true })).toBeVisible();
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "Arke Online Support", exact: true }).click();
    await expect(page.locator("#dpanel-health").getByText("1-min Enterprise", { exact: true })).toBeVisible();
    await expectNoOverflow(page);
  });
});

test("expanded service editor saves operational fields and growth tier filter works", async ({ page }) => {
  await openDashboard(page, { services: sitesFlowsServices() }, "/admin/?tab=services", true, { home: true });
  await page.locator("#fsvctier").selectOption("growth");
  await expect(page.getByRole("button", { name: "Aliquot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Arke Online Support", exact: true })).toHaveCount(0);
  await page.locator("#svcclear").click();
  await page.locator("#fsvctier").selectOption("standard");
  await expect(page.getByRole("button", { name: "DNS and domains", exact: true })).toBeVisible();
  await page.locator("#svcclear").click();
  await serviceCard(page, "Arke Online Support").getByRole("button", { name: "Edit service" }).click();
  await expect(page.locator("#svclive")).toHaveValue("https://arkehelp.com");
  await page.locator("#svclive").fill("https://arkehelp.com");
  await page.locator("#svcstaging").fill("https://staging.arkehelp.com");
  await page.locator("#svcrepo").fill("https://github.com/raf-sketch/help-desk-site");
  await page.locator("#svcdns").fill("cloudflare");
  await page.locator("#svcsupabase").fill("otzizwvltiiaaimjnwzd");
  await page.locator("#svctier").selectOption("business");
  await page.locator("#svcinterval").selectOption("300");
  await page.locator("#svcdegraded").fill("1800");
  await page.locator("#svcdown").fill("9000");
  await page.locator("#svcnotes").fill("Primary help desk");
  await page.getByRole("checkbox", { name: "Healthcare privacy controls" }).uncheck();
  await page.getByRole("checkbox", { name: "Ticket attachments enabled" }).check();
  await page.getByRole("button", { name: "Save service" }).click();
  await expect(page.locator("#svcformmsg")).toHaveText("Service saved.");
  const saved = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_service").map((call) => call.args).pop());
  expect(saved).toMatchObject({
    p_id: "svc-help",
    p_live_url: "https://arkehelp.com",
    p_staging_url: "https://staging.arkehelp.com",
    p_repo_url: "https://github.com/raf-sketch/help-desk-site",
    p_dns_host: "cloudflare",
    p_supabase_project_ref: "otzizwvltiiaaimjnwzd",
    p_subscription_tier: "business",
    p_uptime_interval_seconds: 300,
    p_degraded_ms_threshold: 1800,
    p_down_ms_threshold: 9000,
    p_notes: "Primary help desk",
    p_attachments_enabled: true
  });
});

test("journeys can be created, run now, and screenshots open from a signed url", async ({ page }) => {
  await openDashboard(page, {
    services: sitesFlowsServices(),
    journeysReady: true,
    journeys: [{
      id: "j-checkout",
      service_id: "svc-peptide",
      journey_key: "checkout",
      name: "Checkout",
      template: "tpl04_checkout_connectivity",
      target_url: "https://peptidedoctorau.com/checkout",
      interval_minutes: 360,
      last_status: "failed",
      enabled: true
    }],
    journeyRuns: [{
      id: "run-1",
      journey_id: "j-checkout",
      status: "failed",
      duration_ms: 840,
      failed_step: "submit",
      finished_at: "2026-12-23T01:00:00.000Z",
      screenshot_path: "svc/j-checkout/run-1.webp"
    }]
  }, "/admin/?tab=services", true, { home: true });
  await page.getByRole("button", { name: "Peptide Doctor", exact: true }).click();
  await page.locator("#dtab-flows").click();
  await page.getByRole("button", { name: "Create journey" }).click();
  await page.locator("#journeyname").fill("Contact form");
  await page.locator("#journeykey").fill("contact-form");
  await page.locator("#journeytemplate").selectOption("tpl01_contact_form");
  await page.locator("#journeytarget").fill("https://peptidedoctorau.com/contact");
  await page.getByRole("button", { name: "Save journey" }).click();
  await expect(page.locator("#dpanel-flows")).toContainText("Contact form");
  const created = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_upsert_customer_journey").map((call) => call.args).pop());
  expect(created).toMatchObject({ p_name: "Contact form", p_journey_key: "contact-form", p_service_id: "svc-peptide" });
  await page.locator("#dpanel-flows").getByRole("button", { name: "Run now" }).first().click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Journey run queued.");
  const runNow = await page.evaluate(() => window.__hdMock.runNowCalls || []);
  expect(runNow[0].journey_id).toBe("j-checkout");
  await page.locator("#dpanel-flows").getByRole("button", { name: "Show run history" }).first().click();
  await expect(page.locator("#dpanel-flows")).toContainText("Failed step: submit");
  await page.getByRole("button", { name: "View screenshot" }).click();
  await expect(page.locator("#shotview")).toBeVisible();
  await expect(page.locator("#shotimage")).toHaveAttribute("src", /otzizwvltiiaaimjnwzd\.supabase\.co\/storage\/v1\//);
  await page.locator("#shotclose").click();
  await expect(page.locator("#shotview")).toHaveClass(/\boff\b/);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#dpanel-flows").getByRole("button", { name: "Delete journey" }).first().click();
  await expect(page.locator("#svcflowmsg")).toHaveText("Journey deleted.");
});

test("client directory lists users, resends invites and updates status", async ({ page }) => {
  await openDashboard(page, {
    services: sitesFlowsServices(),
    portalReady: true,
    clientUsers: [{
      id: "cli-1",
      email: "pat@example.com",
      display_name: "Pat",
      status: "invited",
      invited_at: "2026-12-20T01:00:00.000Z",
      activated_at: null,
      last_seen_at: null,
      services: [{ service_id: "svc-peptide", code: "PEPTIDEDOC", name: "Peptide Doctor" }]
    }],
    clientAccess: [{ client_user_id: "cli-1", service_id: "svc-peptide", revoked_at: null }]
  }, "/admin/?tab=clients", true, { home: true });
  await expect(page.getByRole("heading", { name: "Client Portal", exact: true })).toBeVisible();
  await expect(page.locator("#clientrows")).toContainText("pat@example.com");
  await expect(page.locator("#clientrows")).toContainText("Peptide Doctor");
  await expect(page.getByRole("button", { name: "Toggle access" })).toBeVisible();
  await page.locator("#clientinviteemail").fill("new@example.com");
  await page.locator("#clientinvitename").fill("New Client");
  await page.locator("#clientinviteservice").selectOption("svc-help");
  await page.locator("#clientinvitebtn").click();
  await expect(page.locator("#clientinvitemsg")).toHaveText("Invite email sent.");
  const invite = await page.evaluate(() => window.__hdMock.inviteCalls || []);
  expect(invite[0].body).toMatchObject({ email: "new@example.com", display_name: "New Client", service_ids: ["svc-help"] });
  await page.getByRole("button", { name: "Resend invite" }).first().click();
  await expect(page.locator("#clientdirmsg")).toHaveText("Invite email sent.");
  const resent = await page.evaluate(() => (window.__hdMock.inviteCalls || []).map((call) => call.body));
  expect(resent[1]).toMatchObject({ email: "pat@example.com", resend_only: true });
  await page.getByRole("button", { name: "Toggle access" }).first().click();
  await expect(page.locator("#clientdirmsg")).toHaveText("Service access revoked.");
  const accessCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_set_client_access").map((call) => call.args));
  expect(accessCalls[0]).toMatchObject({ p_client_user_id: "cli-1", p_service_id: "svc-peptide", p_revoke: true });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.locator("#clientdirmsg")).toHaveText("Client status updated.");
  const statusCalls = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_set_client_status").map((call) => call.args));
  expect(statusCalls[0]).toMatchObject({ p_client_user_id: "cli-1", p_status: "suspended" });
  await expect(page.getByRole("button", { name: "Reactivate" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Reactivate" }).click();
  await expect(page.locator("#clientdirmsg")).toHaveText("Client status updated.");
  const reactivated = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_set_client_status").map((call) => call.args));
  expect(reactivated[1]).toMatchObject({ p_client_user_id: "cli-1", p_status: "active" });
});

test("alerts panel acknowledges one row and bulk dismisses selected alerts", async ({ page }) => {
  await openDashboard(page, {
    alertsReady: true,
    alerts: [
      { id: "al-1", kind: "New ticket", status: "queued", created_at: "2026-12-23T01:00:00.000Z", acknowledged_at: null },
      { id: "al-2", kind: "Customer follow-up", status: "failed", created_at: "2026-12-23T02:00:00.000Z", acknowledged_at: null }
    ]
  }, "/admin/?tab=alerts", true, { home: true });
  await expect(page.getByRole("heading", { name: "Alerts", exact: true })).toBeVisible();
  await expect(page.locator("#n-alerts")).toHaveText("2");
  await page.locator("#alertrows").getByRole("button", { name: "Acknowledge" }).first().click();
  await expect(page.locator("#alertmsg")).toHaveText("Alert acknowledged.");
  await expect(page.locator("#n-alerts")).toHaveText("1");
  await page.locator("#falertunack").uncheck();
  await page.locator("#alertrows input[type=checkbox]").nth(1).check();
  await page.getByRole("button", { name: "Dismiss selected" }).click();
  await expect(page.locator("#alertmsg")).toHaveText("Selected alerts dismissed.");
  const bulk = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff_bulk_acknowledge_alerts").map((call) => call.args));
  expect(bulk[0].p_dismiss).toBe(true);
});

test("mission KPI cards drill into wallboard filters and clear cleanly", async ({ page }) => {
  await openDashboard(page, { mission: missionFixture(), services: phaseServices() }, null, true, { home: true });
  await expect(page.locator("#mc-down")).toBeVisible();
  await page.locator("#mc-down").click();
  await expect(page.locator("#mc-down")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#mc-filter-banner")).toBeVisible();
  await expect(page.locator("#mc-panel-wallboard")).toBeVisible();
  await expect(page.locator("#mc-wall-groups")).toContainText("Aliquot");
  await expect(page.locator("#mc-wall-groups")).not.toContainText("Arke Online Support");
  await page.locator("#mc-filter-clear").click();
  await expect(page.locator("#mc-filter-banner")).toBeHidden();
  await page.locator("#mc-healthy").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#mc-healthy")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#mc-wall-groups")).toContainText("Arke Online Support");
  await page.locator("#mc-kpis").getByRole("button", { name: /Open tickets/ }).click();
  await expect(page.locator("#v-tickets")).toBeVisible();
  await expect(page.locator("#admin-filter-banner")).toBeVisible();
  await page.locator("#admin-filter-clear").click();
  await expect(page.locator("#admin-filter-banner")).toBeHidden();
});

