const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");
const SB = "https://otzizwvltiiaaimjnwzd.supabase.co";
const SVC = "svc-aliquot";
const INC = "inc-1";
const WIN = "win-1";
const PAGE = "page-1";
const RUN = "run-1";
const TARGET = "bak-1";
const REQ = "req-1";
const TENANT = "ten-1";
const HLC = "11111111-1111-4111-8111-111111111111";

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
    tickets: [],
    services: [{
      id: SVC,
      code: "ALIQUOT",
      name: "Aliquot",
      service_type: "client_platform",
      live_url: "https://aliquot.example",
      health_status: "healthy",
      owner_bot: "Aliquot Ops",
      subscription_tier: "business"
    }, {
      id: "svc-open",
      code: "OPEN",
      name: "Open Site",
      service_type: "client_platform",
      live_url: "https://open.example",
      health_status: "healthy",
      owner_bot: "Help Desk",
      subscription_tier: "essential"
    }],
    incidents: [{
      id: INC,
      service_id: SVC,
      service_code: "ALIQUOT",
      service_name: "Aliquot",
      title: "API latency",
      summary: "Checkout is slow",
      severity: "major",
      status: "investigating",
      is_public: true,
      started_at: "2026-12-23T01:00:00.000Z",
      created_by_email: "owner@example.com"
    }],
    maintenanceWindows: [{
      id: WIN,
      service_id: SVC,
      service_name: "Aliquot",
      title: "Database upgrade",
      starts_at: "2026-12-24T01:00:00.000Z",
      ends_at: "2026-12-24T03:00:00.000Z",
      suppress_alerts: true,
      notes: "Read only during the window"
    }],
    visualPages: [{
      id: PAGE,
      service_id: SVC,
      service_code: "ALIQUOT",
      service_name: "Aliquot",
      name: "Home",
      url: "https://aliquot.example/",
      viewport_width: 1280,
      viewport_height: 800,
      diff_threshold_pct: 1,
      active: true,
      last_run_status: "failed",
      last_diff_pct: 4.2,
      last_run_at: "2026-12-23T04:00:00.000Z"
    }],
    visualRuns: [{
      id: RUN,
      page_id: PAGE,
      status: "failed",
      diff_pct: 4.2,
      created_at: "2026-12-23T04:00:00.000Z"
    }],
    backupTargets: [{
      id: TARGET,
      service_id: SVC,
      service_name: "Aliquot",
      target_type: "database",
      schedule_label: "Nightly",
      retention_days: 30,
      storage_region: "ap-southeast-2",
      enabled: true,
      s3_configured: false
    }],
    backupRuns: [{
      id: "brun-1",
      target_id: TARGET,
      service_id: SVC,
      status: "succeeded",
      started_at: "2026-12-23T00:10:00.000Z",
      size_bytes: 2048
    }],
    restoreRequests: [{
      id: REQ,
      service_id: SVC,
      service_name: "Aliquot",
      target_type: "database",
      point_in_time_label: "Last night",
      reason: "Need yesterday's orders",
      status: "pending",
      staff_notes: ""
    }],
    planAssignments: [{
      service_id: SVC,
      service_name: "Aliquot",
      subscription_tier: "business",
      billing_mode: "manual_invoice",
      invoice_reference: "INV-100",
      monthly_price_aud: 199,
      renewal_date: "2027-01-01",
      entitlements_json: { seats: 5 }
    }],
    tenantBranding: [{
      tenant_id: TENANT,
      tenant_name: "Aliquot",
      is_reseller: true,
      brand_name: "Aliquot Support",
      logo_url: "https://cdn.example/logo.png",
      support_domain: "support.aliquot.example",
      primary_color: "#112233",
      show_powered_by_arke: true
    }]
  }, over || {});
}

function portalState(over) {
  return Object.assign({
    userId: "auth-client",
    email: "pilot@example.com",
    signedOut: false,
    calls: [],
    portalReady: true,
    portalSession: { client: true, display_name: "Pilot Client", services: 1 },
    clientServices: [{
      service_id: HLC,
      code: "HLC",
      name: "Health Lead Connect",
      live_url: "https://healthleadconnect.example",
      subscription_tier: "business",
      health_status: "healthy"
    }],
    clientOverviews: {
      [HLC]: {
        service_id: HLC,
        code: "HLC",
        name: "Health Lead Connect",
        health_status: "healthy",
        score: 96,
        band: "healthy",
        pillars: [],
        backup: { included: true }
      }
    },
    portalBranding: {
      brand_name: "Health Lead Connect",
      logo_url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/public/branding/hlc.png",
      support_domain: "support.healthleadconnect.example",
      primary_color: "#224466",
      show_powered_by_arke: true
    },
    clientRestoreRequests: [{
      id: "creq-1",
      service_id: HLC,
      target_type: "database",
      point_in_time_label: "Last night",
      reason: "Need yesterday's data",
      status: "pending"
    }]
  }, over || {});
}

async function openAdmin(page, over) {
  const initial = staffState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, account_id: null, plan: null, subscription: null }) });
    }
    if (url.includes("/functions/v1/staff-notify-incident")) {
      const body = request.postDataJSON() || {};
      await page.evaluate((payload) => {
        window.__hdMock.notifyCalls = window.__hdMock.notifyCalls || [];
        window.__hdMock.notifyCalls.push(payload);
      }, body);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(initial.notifyResponse || { ok: true, sent_count: 2, skipped_count: 0, mode: "sent" })
      });
    }
    if (url.includes("/functions/v1/staff-visual-diff-evidence-url")) {
      const body = request.postDataJSON() || {};
      const origin = initial.evidenceOrigin || SB;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          url: origin + "/storage/v1/object/sign/visual-diff/" + encodeURIComponent(body.run_id || "run") + "-" + (body.kind || "diff") + ".webp?token=test"
        })
      });
    }
    if (url.includes("/storage/v1/object/sign/visual-diff/")) {
      return route.fulfill({ status: 200, contentType: "image/webp", body: "img" });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(/(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/, "$1>");
      return route.fulfill({ status: response.status(), contentType: "text/html", body });
    }
    return route.continue();
  });
  await page.goto("/admin/");
  await expect(page.locator("#app")).toBeVisible();
}

async function openPortal(page, over) {
  const initial = portalState(over);
  await page.addInitScript((mockState) => {
    window.__hdMock = mockState;
  }, initial);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes("/functions/v1/billing-entitlements")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    }
    if (url.includes("/storage/v1/")) {
      return route.fulfill({ status: 200, contentType: "image/png", body: "png" });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
      return route.fulfill({ status: 200, contentType: "text/javascript", body: mockJs });
    }
    if (request.resourceType() === "document") {
      const response = await route.fetch();
      const body = (await response.text()).replace(/(<script src="\/assets\/vendor\/supabase-js-[^"]+")[^>]*>/, "$1>");
      return route.fulfill({ status: response.status(), contentType: "text/html", body });
    }
    return route.continue();
  });
  await page.goto("/portal/");
  await expect(page.locator("#app")).toBeVisible();
}

test("staff can manage incidents, notify clients and maintenance windows", async ({ page }) => {
  await openAdmin(page);
  await page.getByRole("button", { name: "Incidents & Maintenance" }).click();
  await expect(page.getByRole("heading", { name: "Incidents & Maintenance" })).toBeVisible();
  await expect(page.locator("#b3-incident-list")).toContainText("API latency");
  await page.locator("#b3-inc-notify").fill("We are investigating the latency.");
  await page.getByRole("button", { name: "Notify clients" }).click();
  await expect(page.locator("#b3-inc-msg")).toContainText("Notified 2 clients");
  await page.locator("#b3-inc-service").selectOption(SVC);
  await page.locator("#b3-inc-title").fill("Portal outage");
  await page.locator("#b3-inc-summary").fill("Sign in is failing");
  await page.locator("#b3-inc-severity").selectOption("critical");
  await page.getByRole("button", { name: "Save incident" }).click();
  await expect(page.locator("#b3-incident-list")).toContainText("Portal outage");
  await expect(page.locator("#b3-window-list")).toContainText("Database upgrade");
  await page.locator("#b3-win-service").selectOption(SVC);
  await page.locator("#b3-win-title").fill("Cache rebuild");
  await page.locator("#b3-win-start").fill("2026-12-25T10:00");
  await page.locator("#b3-win-end").fill("2026-12-25T12:00");
  await page.getByRole("button", { name: "Save window" }).click();
  await expect(page.locator("#b3-window-list")).toContainText("Cache rebuild");
});

test("staff incident notify shows a clear unconfigured message", async ({ page }) => {
  await openAdmin(page, { notifyResponse: { ok: false, sent_count: 0, skipped_count: 0, mode: "unconfigured" } });
  await page.getByRole("button", { name: "Incidents & Maintenance" }).click();
  await page.getByRole("button", { name: "Notify clients" }).click();
  await expect(page.locator("#b3-inc-msg")).toContainText("not configured");
});

test("staff can inspect visual regression runs with pinned signed URLs", async ({ page }) => {
  await openAdmin(page);
  await page.getByRole("button", { name: "Visual Regression" }).click();
  await expect(page.locator("#b3-vis-list")).toContainText("Home");
  await page.getByRole("button", { name: "Inspect runs" }).click();
  await expect(page.locator("#b3-vis-runs")).toContainText("failed");
  await page.getByRole("button", { name: "Open viewer" }).click();
  await expect(page.locator("#b3-vis-baseline")).toHaveAttribute("src", new RegExp("^" + SB + "/storage/v1/"));
  await page.getByRole("button", { name: "Approve as new baseline" }).click();
  await expect(page.locator("#b3-vis-view-msg")).toContainText("Approved as the new baseline");
});

test("visual viewer rejects signed URLs that are not pinned to Storage", async ({ page }) => {
  await openAdmin(page, { evidenceOrigin: "https://evil.example" });
  await page.getByRole("button", { name: "Visual Regression" }).click();
  await page.getByRole("button", { name: "Inspect runs" }).click();
  await page.getByRole("button", { name: "Open viewer" }).click();
  await expect(page.locator("#b3-vis-view-msg")).toContainText("not pinned to Storage");
  await expect(page.locator("#b3-vis-baseline")).toBeHidden();
});

test("backups badge parked Sydney S3 and restore requests can be updated", async ({ page }) => {
  await openAdmin(page);
  await page.getByRole("button", { name: "Backups & Restore" }).click();
  await expect(page.locator("#b3-bak-list")).toContainText("Ready for Sydney S3");
  await expect(page.locator("#b3-bak-list")).toContainText("Live S3 backups are not active yet");
  await expect(page.locator("#b3-bak-list")).not.toContainText("Configured");
  await page.getByRole("button", { name: "Run history" }).click();
  await expect(page.locator("#b3-bak-runs")).toContainText("succeeded");
  await page.getByRole("button", { name: "Log restore drill" }).click();
  await page.locator("#b3-drill-notes").fill("Checksum matched");
  await page.getByRole("button", { name: "Log drill" }).click();
  await expect(page.locator("#b3-drill-msg")).toContainText("Restore drill logged");
  await expect(page.locator("#b3-restore-list")).toContainText("Need yesterday's orders");
  await page.getByRole("button", { name: "Update request" }).click();
  await expect(page.locator("#b3-restore-msg")).toContainText("Restore request updated");
});

test("owners can assign a manual plan and white-label branding without Stripe", async ({ page }) => {
  await openAdmin(page);
  await page.getByRole("button", { name: "Plans & White-Label" }).click();
  await expect(page.locator("#b3-plan-list")).toContainText("business");
  await page.locator("#b3-plan-list .batch3-card").filter({ hasText: "Aliquot" }).getByRole("button", { name: "Edit plan" }).click();
  await expect(page.locator("#b3-plan-entitlements")).toHaveValue(/"seats": 5/);
  await expect(page.locator("body")).not.toContainText("Stripe Checkout button");
  await page.locator("#b3-plan-service").selectOption(SVC);
  await page.locator("#b3-plan-tier").selectOption("growth");
  await page.locator("#b3-plan-mode").selectOption("reseller");
  await page.getByRole("button", { name: "Save manual plan" }).click();
  await expect(page.locator("#b3-plan-msg")).toContainText("Stripe Checkout stays parked");
  await page.locator("#b3-plan-list .batch3-card").filter({ hasText: "Aliquot" }).getByRole("button", { name: "Edit plan" }).click();
  await expect(page.locator("#b3-plan-entitlements")).toHaveValue(/"seats": 5/);
  await page.locator("#b3-brand-name").fill("Aliquot Support");
  await page.locator("#b3-brand-logo").fill("https://cdn.example/logo.png");
  await page.locator("#b3-brand-color").fill("#112233");
  await page.locator("#b3-brand-tenant").selectOption(TENANT);
  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.locator("#b3-brand-msg")).toContainText("Tenant branding saved");
});

test("unassigned services show Unassigned instead of manual_invoice", async ({ page }) => {
  await openAdmin(page);
  await page.getByRole("button", { name: "Plans & White-Label" }).click();
  const assigned = page.locator("#b3-plan-list .batch3-card").filter({ hasText: "Aliquot" });
  const unassigned = page.locator("#b3-plan-list .batch3-card").filter({ hasText: "Open Site" });
  await expect(assigned).toContainText("business");
  await expect(assigned).toContainText("Billing mode: manual_invoice");
  await expect(unassigned).toContainText("Unassigned");
  await expect(unassigned).toContainText("Billing mode: Unassigned");
  await expect(unassigned).not.toContainText("manual_invoice");
  await expect(unassigned).not.toContainText("Manual invoice");
});

test("agents cannot open the owner-only plans tab", async ({ page }) => {
  await openAdmin(page, { userId: "auth-agent", email: "agent@example.com" });
  await expect(page.getByRole("button", { name: "Plans & White-Label" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Incidents & Maintenance" })).toBeVisible();
});

test("portal applies white-label branding and restore requests", async ({ page }) => {
  await openPortal(page);
  await expect(page.locator(".brand span").first()).toHaveText("Health Lead Connect");
  await expect(page.locator("#portal-powered-by")).toHaveText("Powered by Arke");
  await expect(page.locator("#portal-support-domain")).toContainText("support.healthleadconnect.example");
  const color = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand-primary").trim());
  expect(color).toBe("#224466");
  await expect(page.locator("#portal-restore-list")).toContainText("Need yesterday's data");
  await page.locator("#portal-restore-point").fill("This morning");
  await page.locator("#portal-restore-reason").fill("Please restore the catalogue.");
  await page.getByRole("button", { name: "Submit restore request" }).click();
  await expect(page.locator("#portal-restore-msg")).toContainText("Restore request submitted");
  await expect(page.locator("#portal-restore-list")).toContainText("This morning");
});

test("public status page renders incidents and maintenance windows", async ({ page }) => {
  await page.route(SB + "/functions/v1/public-status", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "degraded",
        summary: { uptime_24h_pct: 99.1 },
        components: [{ name: "Help desk", status: "degraded" }],
        incidents: [{ title: "API latency", summary: "Slow checkout", severity: "major", status: "investigating", started_at: "2026-12-23T01:00:00.000Z" }],
        maintenance_windows: { count: 1, windows: [{ title: "Database upgrade", starts_at: "2026-12-24T01:00:00.000Z", ends_at: "2026-12-24T03:00:00.000Z", notes: "Read only" }] }
      })
    });
  });
  await page.goto("/status/");
  await expect(page.locator("#st-incidents")).toContainText("API latency");
  await expect(page.locator("#st-incidents")).toContainText("major");
  await expect(page.locator("#st-maintenance")).toContainText("Database upgrade");
});
