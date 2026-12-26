const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const SB = "https://otzizwvltiiaaimjnwzd.supabase.co";
const SVC = "svc-aliquot";
const REPORT = "rep-1";
const SITE = "site-aliquot";
const TENANT = "ten-aliquot";
const TICKET = "t1";

function staffState(over) {
  return Object.assign({
    userId: "auth-owner",
    email: "owner@example.com",
    realtimeStatus: "SUBSCRIBED",
    calls: [],
    channels: [],
    drafts: [],
    staff: [
      { id: "staff-owner", email: "owner@example.com", role: "owner", active: true, user_id: "auth-owner" },
      { id: "staff-agent", email: "agent@example.com", role: "agent", active: true, user_id: "auth-agent" }
    ],
    sites: [{ code: "ALIQUOT", name: "Aliquot", owner_bot: "Aliquot Ops" }],
    overview: [{ site_code: "ALIQUOT", site_name: "Aliquot", total: 1, new_count: 1, open_count: 0, waiting_count: 0, resolved_count: 0, closed_count: 0, health_flagged: 0 }],
    counts: { new: 1, assigned: 0, with_bot: 0, awaiting_approval: 0, overdue: 0, stale_handoffs: 0 },
    tickets: [{
      id: TICKET,
      number: "HD-ALI-001",
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      site_id: SITE,
      type: "login",
      status: "new",
      subject: "Cannot sign in",
      updated_at: "2026-12-16T01:00:00.000Z",
      created_at: "2026-12-16T00:40:00.000Z",
      channel: "email",
      assigned_to: null,
      requester_name: "Alex Example",
      requester_email: "alex@example.com",
      body: "The sign in email never arrived.",
      health_flag: false,
      redaction_flags: [],
      priority: "normal",
      sla_first_response_due_at: "2026-12-16T02:00:00.000Z",
      sla_resolution_due_at: "2026-12-17T00:40:00.000Z"
    }, {
      id: "t2",
      number: "HD-ALI-002",
      site_name: "Aliquot",
      site_tag: "ALIQUOT",
      type: "other",
      status: "open",
      subject: "Duplicate login issue",
      updated_at: "2026-12-16T01:10:00.000Z",
      created_at: "2026-12-16T01:00:00.000Z",
      requester_email: "alex@example.com",
      body: "Same login problem.",
      health_flag: false,
      redaction_flags: [],
      priority: "low"
    }],
    services: [{
      id: SVC,
      code: "ALIQUOT",
      name: "Aliquot",
      service_type: "client_platform",
      live_url: "https://aliquot.example",
      health_status: "healthy",
      owner_bot: "Aliquot Ops"
    }],
    monthlyReports: [{
      id: REPORT,
      service_id: SVC,
      service_name: "Aliquot",
      period_month: "2026-11-01",
      staff_summary_notes: "November stayed stable.",
      client_visible: false,
      generated_at: "2026-12-01T02:00:00.000Z",
      size_bytes: 20480
    }],
    domainChecks: [{
      id: "dc-1",
      service_id: SVC,
      checked_at: "2026-12-22T01:00:00.000Z",
      ssl_expires_at: "2027-02-08T00:00:00.000Z",
      domain_expires_at: "2027-07-20T00:00:00.000Z",
      spf_ok: true,
      dmarc_ok: true,
      caa_ok: true,
      hsts_ok: true,
      csp_ok: false,
      content_type_options_ok: true,
      referrer_policy_ok: true,
      frame_protection_ok: true
    }],
    brokenLinkRuns: [{
      id: "bl-1",
      service_id: SVC,
      status: "partial",
      links_discovered: 12,
      links_checked: 10,
      links_broken: 1,
      findings: [{ url: "https://aliquot.example/missing", status: 404, reason: "Not found" }],
      started_at: "2026-12-22T02:00:00.000Z"
    }],
    performanceRuns: [{
      id: "pr-1",
      service_id: SVC,
      status: "unavailable",
      error_code: "unconfigured",
      started_at: "2026-12-22T03:00:00.000Z"
    }],
    sitesAndTenants: {
      tenants: [{ id: TENANT, name: "Aliquot", slug: "aliquot", status: "active" }],
      sites: [{
        id: SITE,
        tenant_id: TENANT,
        code: "ALIQUOT",
        name: "Aliquot",
        owner_bot: "Aliquot Ops",
        aliases: ["aliquot.example"],
        notify_emails: ["ops@example.com"],
        is_healthcare: false,
        attachments_enabled: true,
        matchable: true
      }]
    },
    ticketAttachments: [{
      id: "att-1",
      ticket_id: TICKET,
      original_filename: "reset.pdf",
      mime_type: "application/pdf",
      size_bytes: 1200,
      created_at: "2026-12-16T01:00:00.000Z"
    }],
    internalNotes: {},
    emailClientsSent: true,
    runCheckUnconfigured: false
  }, over || {});
}

async function openAdmin(page, over) {
  const initial = staffState(over);
  await page.addInitScript((mockState) => { window.__hdMock = mockState; }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    }
    if (url.includes("/functions/v1/staff-monthly-report-action")) {
      const body = request.postDataJSON() || {};
      if (body.action === "download_url") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true, url: SB + "/storage/v1/object/sign/monthly-reports/aliquot-2026-11.pdf?token=test" })
        });
      }
      if (body.action === "email_clients") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            email_sent: initial.emailClientsSent !== false,
            message: initial.emailClientsSent === false ? "The report was not emailed. Email delivery is not configured." : "Report emailed to the selected clients."
          })
        });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, report_id: REPORT }) });
    }
    if (url.includes("/functions/v1/staff-run-check-now")) {
      const body = request.postDataJSON() || {};
      if (initial.runCheckUnconfigured && body.check_type === "performance") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: false, unconfigured: true, warning: "GOOGLE_PAGESPEED_API_KEY is not set" })
        });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, message: "Check finished." }) });
    }
    if (url.includes("/storage/v1/object/sign/")) {
      return route.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-test" });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const html = (await response.text()).replace(/(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/, "$1>");
      return route.fulfill({ status: response.status(), contentType: "text/html", body: html });
    }
    return route.continue();
  });
  await page.goto("/admin/");
  await expect(page.locator("#app")).toBeVisible();
}

async function showNav(page, name) {
  const btn = page.locator("nav").getByRole("button", { name });
  if (!(await btn.isVisible())) await page.locator("#menu").click();
  await btn.click();
}

test("monthly reports tab lists, generates, edits notes, downloads and emails honestly", async ({ page }) => {
  await openAdmin(page, { emailClientsSent: false });
  await showNav(page, "Monthly Reports");
  await expect(page.locator("#v-reports")).toBeVisible();
  await expect(page.locator("#mr-list")).toContainText("November 2026");
  await expect(page.locator("#mr-notes")).toHaveValue("November stayed stable.");
  await page.locator("#mr-notes").fill("Updated staff notes.");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.locator("#mr-preview-msg")).toHaveText("Notes saved.");
  await page.locator("#mr-gen-service").selectOption(SVC);
  await page.locator("#mr-gen-month").fill("2026-12");
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(page.locator("#mr-gen-msg")).toHaveText("Report generated.");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByRole("link", { name: "Open PDF" })).toBeVisible();
  const href = await page.getByRole("link", { name: "Open PDF" }).getAttribute("href");
  expect(href).toMatch(/^https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co\/storage\/v1\//);
  await page.getByRole("button", { name: "Release to Portal" }).click();
  await expect(page.locator("#mr-preview-msg")).toContainText("Released to the client portal.");
  await page.getByRole("button", { name: "Email to clients" }).click();
  await page.locator("#mr-email-to").fill("client@example.com");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.locator("#mr-email-msg")).toContainText("not emailed");
});

test("on-demand checks, result tabs and sites tenants management work", async ({ page }) => {
  await openAdmin(page, { runCheckUnconfigured: true });
  await showNav(page, /^Services/);
  await page.getByRole("button", { name: "Aliquot", exact: true }).click();
  await expect(page.getByRole("button", { name: "Run check now: Performance" })).toBeVisible();
  await page.getByRole("button", { name: "Run check now: Performance" }).click();
  await expect(page.locator("#svc-run-checks-msg")).toContainText("GOOGLE_PAGESPEED_API_KEY");
  await page.locator("#svcback").click();
  await showNav(page, "Checks");
  await expect(page.locator("#check-panel-ssl")).toContainText("SSL expiry");
  await expect(page.locator("#check-panel-ssl")).toContainText("CSP");
  await page.getByRole("tab", { name: "Broken Links" }).click();
  await expect(page.locator("#check-panel-links")).toContainText("broken 1");
  await expect(page.locator("#check-panel-links")).toContainText("https://aliquot.example/missing");
  await page.getByRole("tab", { name: "Performance" }).click();
  await expect(page.locator("#check-panel-perf")).toContainText("not configured");
  await showNav(page, "Sites & Tenants");
  await expect(page.locator("#st-list")).toContainText("Aliquot");
  await expect(page.locator("#st-list")).toContainText("matchable");
  await page.getByRole("button", { name: "Edit site" }).click();
  await page.locator("#st-site-emails").fill("help@example.com");
  await page.getByRole("button", { name: "Save site" }).click();
  await expect(page.locator("#st-site-msg")).toHaveText("Site saved.");
});

test("agents see Sites and Tenants as read only", async ({ page }) => {
  await openAdmin(page, { email: "agent@example.com", userId: "auth-agent" });
  await showNav(page, "Sites & Tenants");
  await expect(page.locator("#st-list")).toContainText("Aliquot");
  await expect(page.getByRole("button", { name: "Edit site" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save site" })).toHaveCount(0);
  await expect(page.locator("#st-tenant-save")).toBeHidden();
});

test("admin ticketing upgrades cover new ticket, internal notes, priority, SLA, merge and attachments", async ({ page }) => {
  await openAdmin(page);
  await showNav(page, /^Tickets/);
  await page.getByRole("button", { name: "New Ticket" }).click();
  await expect(page.locator("#new-ticket")).toBeVisible();
  await expect(page.locator("#nt-assign")).toContainText("owner@example.com");
  await expect(page.locator("#nt-assign")).toContainText("agent@example.com");
  await page.locator("#nt-site").selectOption(SITE);
  await page.locator("#nt-email").fill("walkin@example.com");
  await page.locator("#nt-subject").fill("Walk-in printer issue");
  await page.locator("#nt-body").fill("Logged at the front desk.");
  await page.getByRole("button", { name: "Create ticket" }).click();
  await expect(page.locator("#new-ticket")).toBeHidden();
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#d-internal-box")).toContainText("Internal only. Not visible to client.");
  await expect(page.locator("#d-sla")).toContainText("SLA");
  await page.locator("#d-internal-body").fill("Called the client. Waiting on a screenshot.");
  await page.getByRole("button", { name: "Save internal note" }).click();
  await expect(page.locator("#d-internal-msg")).toContainText("Clients cannot see this.");
  await expect(page.locator("#d-internal-list")).toContainText("Called the client.");
  await page.locator("#d-priority").selectOption("urgent");
  await page.getByRole("button", { name: "Save priority" }).click();
  await expect(page.locator("#d-priority-msg")).toHaveText("Priority saved.");
  await expect(page.locator("#d-reply-attach")).toContainText("reset.pdf");
  await page.locator("#reply-att-att-1").check();
  await page.locator("#dtext").fill("Please try the reset link.");
  await page.getByRole("button", { name: "Send email reply" }).click();
  await expect(page.locator("#dmsg")).toHaveText("Email reply sent.");
  const reply = await page.evaluate(() => window.__hdMock.calls.filter((call) => call.name === "staff-send-email-reply").map((call) => call.args));
  expect(reply[0].attachment_ids).toEqual(["att-1"]);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#d-merge-target").selectOption("t2");
  await page.locator("#d-merge-reason").fill("Same login issue");
  await page.getByRole("button", { name: "Merge ticket" }).click();
  await expect(page.locator("#d-merge-msg")).toHaveText("Tickets merged.");
});

test("staff ticket timeline shows the inbound email body rather than the channel label", async ({ page }) => {
  const body = "The reset email never arrived after I asked for help.";
  await openAdmin(page, {
    timeline: [{
      ticket_id: TICKET,
      at: "2026-12-16T00:40:00.000Z",
      kind: "message",
      actor: "alex@example.com",
      summary: "inbound email",
      ref_id: "m-in-1"
    }],
    messages: [{
      id: "m-in-1",
      ticket_id: TICKET,
      direction: "inbound",
      channel: "email",
      body: body,
      created_at: "2026-12-16T00:40:00.000Z"
    }]
  });
  await showNav(page, /^Tickets/);
  await page.getByRole("cell", { name: "HD-ALI-001" }).click();
  await expect(page.locator("#timeline")).toContainText(body);
  await expect(page.locator("#timeline")).toContainText("inbound email");
});

test("client portal lists tickets, opens a thread, replies and submits a new ticket", async ({ page }) => {
  const HLC = "11111111-1111-4111-8111-111111111111";
  const ticketId = "ct-1";
  await page.addInitScript((mockState) => { window.__hdMock = mockState; }, {
    userId: "auth-client",
    email: "pilot@example.com",
    signedOut: false,
    calls: [],
    portalSession: { client: true, display_name: "Pilot Client", services: 1 },
    clientServices: [{ service_id: HLC, code: "HLC", name: "Health Lead Connect", health_status: "healthy", score: 96, score_band: "healthy" }],
    clientOverviews: { [HLC]: { service_id: HLC, name: "Health Lead Connect", health_status: "healthy", score: 96, band: "healthy", pillars: [], backup: { included: false }, security: {} } },
    clientIncidents: { [HLC]: [] },
    clientJourneys: { [HLC]: [] },
    clientUptime: { [HLC]: [] },
    clientReports: { [HLC]: [] },
    clientTickets: {
      [HLC]: [{ id: ticketId, number: "HD-HLC-001", subject: "Portal login", status: "open", priority: "high", updated_at: "2026-12-22T04:00:00.000Z" }]
    },
    clientTicketDetails: {
      [ticketId]: {
        ticket: { id: ticketId, number: "HD-HLC-001", subject: "Portal login", status: "open", priority: "high", updated_at: "2026-12-22T04:00:00.000Z", body: "Cannot open the portal." },
        messages: [{ id: "m1", body: "Cannot open the portal.", direction: "inbound", author_name: "Pilot Client", created_at: "2026-12-22T04:00:00.000Z" }]
      }
    }
  });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, account_id: null, plan: null, subscription: null }) });
    }
    if (url.includes("/functions/v1/client-create-ticket")) {
      expect(request.method()).toBe("POST");
      expect(request.headers()["authorization"] || request.headers()["Authorization"]).toMatch(/^Bearer /);
      expect(request.headers()["apikey"]).toBeTruthy();
      const post = request.postData() || "";
      expect(post).toContain('name="attachments"');
      expect(post).not.toContain('name="files"');
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, ticket_id: "ct-2" }) });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const html = (await response.text()).replace(/(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/, "$1>");
      return route.fulfill({ status: response.status(), contentType: "text/html", body: html });
    }
    return route.continue();
  });
  await page.goto("/portal/");
  await expect(page.locator("#portal-tickets")).toBeVisible();
  await expect(page.locator("#portal-ticket-list")).toContainText("HD-HLC-001");
  await expect(page.locator("#portal-ticket-list")).toContainText("high");
  await page.getByRole("button", { name: /HD-HLC-001/ }).click();
  await expect(page.locator("#portal-ticket-thread")).toContainText("Cannot open the portal.");
  await page.locator("#portal-ticket-reply").fill("Thanks, we are checking this.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.locator("#portal-ticket-thread")).toContainText("Thanks, we are checking this.");
  await page.getByRole("button", { name: "New Ticket" }).click();
  await page.locator("#portal-nt-subject").fill("Need a new user");
  await page.locator("#portal-nt-body").fill("Please add Sam to the portal.");
  await page.locator("#portal-nt-files").setInputFiles({
    name: "note.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-test")
  });
  await page.getByRole("button", { name: "Submit ticket" }).click();
  await expect(page.locator("#portal-ticket-msg")).toHaveText("");
});

test("health check lead capture emails the PDF or shows an honest fallback", async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    if (route.request().resourceType() === "script") {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: `window.turnstile={render:function(el){var node=typeof el==="string"?document.querySelector(el):el;if(node&&!node.querySelector('[name="cf-turnstile-response"]')){var input=document.createElement("input");input.type="hidden";input.name="cf-turnstile-response";input.value="test-token";node.appendChild(input);}return "hc-widget";},reset:function(){}};`
      });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
  await page.route(SB + "/functions/v1/public-website-health-check", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        url: "https://healthy.example/",
        normalized_url: "https://healthy.example/",
        overall: { score: 95, max_score: 100, band: "Excellent", status: "pass", summary: "Provisional health check score 95/100 (Excellent)." },
        categories: {
          availability: { status: "pass", score: 25, max_score: 25, summary: "HTTP 200", details: { http_status: 200 } },
          speed: { status: "pass", score: 15, max_score: 15, summary: "Fast", details: { total_ms: 380 } },
          ssl: { status: "pass", score: 20, max_score: 20, summary: "Valid", details: { days_remaining: 92 } },
          dns_email: { status: "pass", score: 15, max_score: 15, summary: "OK", details: { spf: { present: true }, dmarc: { present: true } } },
          broken_links: { status: "pass", score: 15, max_score: 15, summary: "None", details: { sampled: 10, broken: 0 } },
          mobile: { status: "pass", score: 10, max_score: 10, summary: "OK", details: { viewport_present: true, device_width: true } }
        },
        recommendation: { plan: "Essential", plan_id: "essential", price_label: "Essential $79 AUD ex. GST", reason: "Brochure site." },
        cta: { heading: "Book a complimentary 15-minute consultation", booking_path: "/#contact" }
      })
    });
  });
  await page.route(SB + "/functions/v1/health-check-lead", async (route) => {
    const body = route.request().postDataJSON() || {};
    expect(body.email).toBe("lead@example.com");
    expect(body.turnstile_token).toBe("test-token");
    expect(route.request().headers()["apikey"]).toBeTruthy();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, email_sent: false, message: "We saved your request in Arke Help. Email delivery is not configured yet, so the PDF was not sent." })
    });
  });
  await page.goto("/health-check/");
  await page.locator("#hc-url").fill("https://healthy.example/");
  await page.getByRole("button", { name: "Check website" }).click();
  await expect(page.locator("#hc-lead")).toBeVisible();
  await expect(page.locator("#ts-health-check-lead")).toHaveCount(1);
  await expect(page.locator("#hc-lead-form [name='cf-turnstile-response']")).toHaveCount(1);
  await page.locator("#hc-lead-email").fill("lead@example.com");
  await page.locator("#hc-lead-name").fill("Lead Example");
  await page.getByRole("button", { name: "Email me this PDF report" }).click();
  await expect(page.locator("#hc-lead-status")).toContainText("not configured");
  await expect(page.locator("#hc-lead-status")).not.toContainText("/#contact");
});
