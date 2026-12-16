const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const shotDir = path.join(__dirname, "..", "docs", "screenshots", "1217-hd-1");

function dashboardState(over) {
  const staff = [
    { id: "staff-owner", email: "owner@example.com", role: "owner", active: true, user_id: "auth-owner" },
    { id: "staff-agent", email: "agent@example.com", role: "agent", active: true, user_id: "auth-agent" }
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
    counts: { new: 4, assigned: 2, with_bot: 1, awaiting_approval: 7, overdue: 3 },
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
        page_path: "/reports"
      }
    ],
    handoffs: [
      {
        id: "h1",
        ticket_id: "t2",
        bot: "Bloodwork Ops",
        status: "proposed",
        bot_note: "Waiting on an owner to approve.",
        destructive: true,
        priority: true,
        ask: "The report page returns a blank screen.",
        created_at: "2026-12-16T01:05:00.000Z"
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

async function openDashboard(page, over) {
  const hits = [];
  page.on("request", (req) => {
    if (req.url().includes("supabase.co")) hits.push(req.url());
  });
  await page.addInitScript((initial) => {
    window.__hdMock = initial;
  }, dashboardState(over));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("@supabase/supabase-js")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    return route.continue();
  });
  await page.goto("/admin/");
  await expect(page.locator("#app")).toBeVisible();
  return hits;
}

async function shot(page, name) {
  fs.mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: path.join(shotDir, name) });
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
