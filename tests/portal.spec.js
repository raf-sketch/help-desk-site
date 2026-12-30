const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const mockJs = fs.readFileSync(path.join(__dirname, "supabase-mock.js"), "utf8");

const HLC = "11111111-1111-4111-8111-111111111111";
const CINCO = "22222222-2222-4222-8222-222222222222";
const RUN = "33333333-3333-4333-8333-333333333333";
const REPORT = "44444444-4444-4444-8444-444444444444";

function passingPillars() {
  return [
    { key: "uptime", weight: 25, state: "passing", fraction: 0.998 },
    { key: "latency", weight: 10, state: "passing", fraction: 1 },
    { key: "ssl_domain", weight: 10, state: "passing", fraction: 1 },
    { key: "backups", weight: 15, state: "passing", fraction: 1 },
    { key: "security_headers", weight: 15, state: "passing", fraction: 1 },
    { key: "journeys", weight: 25, state: "passing", fraction: 0.96 }
  ];
}

function overview(over) {
  return Object.assign({
    service_id: HLC,
    code: "HLC",
    name: "Health Lead Connect",
    live_url: "https://healthleadconnect.example",
    subscription_tier: "business",
    account_status: "active",
    health_status: "healthy",
    last_health_check_at: "2026-12-22T01:00:00.000Z",
    score: 96,
    raw_score: 96,
    band: "healthy",
    score_band: "healthy",
    caps_applied: [],
    pillars_included: 6,
    pillars: passingPillars(),
    uptime_30d: 99.8,
    p95_ms: 220,
    ssl_days_left: 48,
    domain_days_left: 210,
    ssl_expires_at: "2027-02-08T00:00:00.000Z",
    domain_expires_at: "2027-07-20T00:00:00.000Z",
    backup: {
      included: true,
      last_success_at: "2026-12-22T00:10:00.000Z",
      runs_30d: 30,
      success_30d: 30
    },
    security: {
      spf_ok: true,
      dmarc_ok: true,
      caa_ok: true,
      hsts_ok: true,
      csp_ok: true,
      content_type_options_ok: true,
      referrer_policy_ok: true,
      frame_protection_ok: true
    },
    open_incident_count: 1
  }, over || {});
}

function portalState(over) {
  return Object.assign({
    userId: "auth-client",
    email: "pilot@example.com",
    signedOut: false,
    calls: [],
    portalSession: { client: true, display_name: "Pilot Client", services: 1 },
    clientServices: [
      {
        service_id: HLC,
        code: "HLC",
        name: "Health Lead Connect",
        live_url: "https://healthleadconnect.example",
        subscription_tier: "business",
        health_status: "healthy",
        last_health_check_at: "2026-12-22T01:00:00.000Z",
        score: 96,
        score_band: "healthy",
        score_state: "scored"
      }
    ],
    clientOverviews: { [HLC]: overview() },
    clientIncidents: {
      [HLC]: [
        {
          incident_id: "inc-1",
          category: "Availability",
          status: "open",
          opened_at: "2026-12-21T04:00:00.000Z",
          last_updated_at: "2026-12-21T05:00:00.000Z"
        }
      ]
    },
    clientJourneys: {
      [HLC]: [
        {
          journey_key: "contact-form",
          name: "Contact form",
          template: "tpl01_contact_form",
          is_critical: true,
          last_status: "passed",
          last_passed_at: "2026-12-22T00:40:00.000Z",
          pass_rate_30d: 98.5,
          avg_duration_ms: 4200,
          latest_screenshot_run_id: RUN
        }
      ]
    },
    clientUptime: {
      [HLC]: [
        { day: "2026-12-21", checks: 288, healthy: 288, p95_ms: 210 },
        { day: "2026-12-22", checks: 288, healthy: 287, p95_ms: 220 }
      ]
    },
    clientReports: {
      [HLC]: [
        {
          report_id: REPORT,
          period_month: "2026-11-01",
          generated_at: "2026-12-01T02:00:00.000Z",
          size_bytes: 20480
        }
      ]
    }
  }, over || {});
}

async function openPortal(page, over, pathName) {
  const hits = [];
  page.on("request", (req) => {
    if (req.url().includes("supabase.co") && !req.url().includes("/functions/v1/client-") && !req.url().includes("/functions/v1/billing-entitlements") && !req.url().includes("/storage/v1/object/sign/")) hits.push(req.url());
  });
  const initial = portalState(over);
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
    if (url.includes("/functions/v1/client-journey-evidence-url")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/journey-evidence/masked.webp?token=test"
        })
      });
    }
    if (url.includes("/functions/v1/client-monthly-report-url")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/monthly-reports/hlc-2026-11.pdf?token=test"
        })
      });
    }
    if (url.includes("/storage/v1/object/sign/")) {
      return route.fulfill({
        status: 200,
        contentType: url.includes(".pdf") ? "application/pdf" : "image/webp",
        body: url.includes(".pdf") ? "%PDF-test" : "webp"
      });
    }
    if (url.includes("supabase.co")) return route.abort();
    if (url.includes("/assets/vendor/supabase-js-")) {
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
  await page.goto(pathName || "/portal/");
  return hits;
}

async function expectNoOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test("unauthenticated visitors see the magic-link form and OTP uses shouldCreateUser false", async ({ page }) => {
  await openPortal(page, { signedOut: true, session: null });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Client portal" })).toBeVisible();
  await page.locator("#email").fill("pilot@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.locator("#login-status")).toHaveText("Check your email for a sign-in link.");
  const otp = await page.evaluate(() => window.__hdMock.otpCalls);
  expect(otp).toHaveLength(1);
  expect(otp[0].email).toBe("pilot@example.com");
  expect(otp[0].options.shouldCreateUser).toBe(false);
  expect(otp[0].options.emailRedirectTo).toBe("https://arkehelp.com/portal/");
  const storageKey = await page.evaluate(() => window.__hdMock.createClientOptions.auth.storageKey);
  expect(storageKey).toBe("arke-portal-auth");
});

test("pilot client sees only their services, score breakdown, journeys, incidents, and released report", async ({ page }) => {
  const hits = await openPortal(page);
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#who")).toHaveText("Pilot Client");
  await expect(page.getByRole("button", { name: /Health Lead Connect/ })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Cinco Medical");
  await expect(page.locator("#score-value")).toHaveText("96");
  await expect(page.locator("#score-band")).toHaveText("Healthy");
  await expect(page.locator("#pillars")).toContainText("Uptime");
  await expect(page.locator("#pillars")).toContainText("Playwright Journey Pass Rate");
  await expect(page.locator("#journeys")).toContainText("Contact form");
  await expect(page.locator("#journeys")).toContainText("98.5%");
  await expect(page.locator("#incidents")).toContainText("Availability");
  await expect(page.locator("#incidents")).not.toContainText("internal");
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
  await expect(page.locator("#reports")).toContainText("November 2026");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByRole("link", { name: "Open PDF" })).toBeVisible();
  const href = await page.getByRole("link", { name: "Open PDF" }).getAttribute("href");
  expect(href).toMatch(/^https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co\/storage\/v1\//);
  expect(hits).toEqual([]);
});

test("simulated outage displays a score capped at 25 or below", async ({ page }) => {
  await openPortal(page, {
    clientServices: [{
      service_id: HLC,
      code: "HLC",
      name: "Health Lead Connect",
      health_status: "down",
      score: 22,
      score_band: "critical",
      score_state: "scored"
    }],
    clientOverviews: {
      [HLC]: overview({
        health_status: "down",
        score: 22,
        raw_score: 71,
        band: "critical",
        score_band: "critical",
        caps_applied: ["Critical Outage"],
        open_incident_count: 1
      })
    }
  });
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#outage-banner")).toBeVisible();
  await expect(page.locator("#outage-banner")).toContainText("capped at 25/100");
  const score = Number(await page.locator("#score-value").textContent());
  expect(score).toBeLessThanOrEqual(25);
  await expect(page.locator("#score-band")).toHaveText("Critical");
});

test("cross-tenant service ids return not_found cleanly", async ({ page }) => {
  await openPortal(page, {}, "/portal/?service=" + CINCO);
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#missing")).toBeVisible();
  await expect(page.locator("#missing")).toHaveText("This service is not available.");
  await expect(page.locator("#detail")).toBeHidden();
  await expect(page.locator("body")).not.toContainText("Cinco Medical");
});

test("non-client accounts see the blocked portal state", async ({ page }) => {
  await openPortal(page, { portalSession: { client: false } });
  await expect(page.locator("#denied")).toBeVisible();
  await expect(page.locator("#denied")).toContainText("This account does not have portal access.");
  await expect(page.locator("#denied")).toContainText("/admin/");
  await expect(page.locator("#app")).toBeHidden();
  const blockedSignOut = await page.evaluate(() => window.__hdMock.signOutArgs || []);
  expect(blockedSignOut.length).toBeGreaterThan(0);
  blockedSignOut.forEach((args) => {
    expect(args).toEqual({ scope: "local" });
  });
});

test("portal sign out uses local scope only", async ({ page }) => {
  await openPortal(page);
  await expect(page.locator("#app")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator("#login")).toBeVisible();
  const signOutArgs = await page.evaluate(() => window.__hdMock.signOutArgs || []);
  expect(signOutArgs).toEqual([{ scope: "local" }]);
});

test("portal layout fits a 390px viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page);
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#score-value")).toHaveText("96");
  await expectNoOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoOverflow(page);
});

function restoreDrill(over) {
  return Object.assign({
    id: "drill-1",
    service_id: HLC,
    status: "passed",
    checksum_matched: true,
    drilled_at: "2026-12-22T00:10:00.000Z",
    created_at: "2026-12-22T00:00:00.000Z"
  }, over || {});
}

async function expectRestoreDrillQuery(page) {
  const calls = await page.evaluate(() => (window.__hdMock.calls || []).filter((call) => call.table === "backup_restore_drills"));
  expect(calls.length).toBeGreaterThan(0);
  expect(calls[0].select).toBe("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at");
  expect(calls[0].order).toEqual({ key: "drilled_at", asc: false });
}

test("portal backups card shows a SHA-256 integrity badge without claiming a full restore", async ({ page }) => {
  await openPortal(page, { backupRestoreDrills: [restoreDrill({ verification_mode: "s3_sha256" })] });
  await expect(page.locator("#backup")).toContainText("Last successful off-site backup:");
  await expect(page.locator("#restore-drill")).toHaveText(/Backup Integrity Verified \(SHA-256\): .+/);
  await expect(page.locator("#restore-drill")).toHaveClass(/restore-ok/);
  await expect(page.locator("#backup")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#backup")).not.toContainText("Isolated DB");
  await expect(page.locator("#restore-pitr")).toHaveCount(0);
  await expectRestoreDrillQuery(page);
});

test("portal backups card shows an isolated DB restore badge when that drill passed", async ({ page }) => {
  await openPortal(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "isolated_db_restore",
      isolated_db_restored: true
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Verified Restore \(Isolated DB\): .+/);
  await expect(page.locator("#restore-drill")).toHaveClass(/restore-ok/);
  await expect(page.locator("#backup")).not.toContainText("Backup Integrity Verified");
  await expectRestoreDrillQuery(page);
});

test("portal backups card shows Restore to a chosen time only when PITR is verified with a recoverable time", async ({ page }) => {
  await openPortal(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "isolated_db_restore",
      isolated_db_restored: true,
      pitr_verified: true,
      pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z"
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Verified Restore \(Isolated DB\): .+/);
  await expect(page.locator("#restore-pitr")).toHaveText(/Restore to a chosen time: earliest recoverable .+/);
  await expectRestoreDrillQuery(page);

  await page.goto("about:blank");
  await openPortal(page, {
    backupRestoreDrills: [restoreDrill({
      verification_mode: "s3_sha256",
      pitr_verified: true
    })]
  });
  await expect(page.locator("#restore-drill")).toHaveText(/Backup Integrity Verified \(SHA-256\): .+/);
  await expect(page.locator("#restore-pitr")).toHaveCount(0);
  await expect(page.locator("#backup")).not.toContainText("Restore to a chosen time");
});

test("portal backups card shows a failed restore drill without a verified badge", async ({ page }) => {
  await openPortal(page, { backupRestoreDrills: [restoreDrill({ status: "failed", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText(/Last Restore Drill: Failed \(.+\)/);
  await expect(page.locator("#restore-drill")).toHaveClass(/restore-bad/);
  await expect(page.locator("#backup")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#backup")).not.toContainText("Backup Integrity Verified");
  await expect(page.locator("#backup")).not.toContainText("Restore to a chosen time");
});

test("portal backups card stays unverified for skipped drills, empty tables, and a missing table", async ({ page }) => {
  await openPortal(page, { backupRestoreDrills: [restoreDrill({ status: "skipped_unconfigured", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#restore-drill")).toHaveClass(/restore-neutral/);
  await expect(page.locator("#backup")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#backup")).not.toContainText("Restore to a chosen time");

  await page.goto("about:blank");
  await openPortal(page, { backupRestoreDrills: [] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");

  await page.goto("about:blank");
  await openPortal(page, { backupRestoreDrillsMissing: true });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#backup")).not.toContainText("Backup Integrity Verified");
  await expect(page.locator("#backup")).not.toContainText("Restore to a chosen time");
});

test("portal does not treat a passed drill with checksum_matched false as verified", async ({ page }) => {
  await openPortal(page, { backupRestoreDrills: [restoreDrill({ status: "passed", checksum_matched: false })] });
  await expect(page.locator("#restore-drill")).toHaveText("Restore Drill: Not yet verified");
  await expect(page.locator("#backup")).not.toContainText("Last Verified Restore");
  await expect(page.locator("#backup")).not.toContainText("Backup Integrity Verified");
});

test("portal restore badge wraps cleanly at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page, {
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

async function expectPortalCadence(page, label) {
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#uptime-cadence")).toHaveText(label);
  await expect(page.locator("#metrics .metric").filter({ hasText: "30-day uptime" })).toContainText(label);
}

test("portal uptime card shows 1-min Enterprise checks when the interval is 60 seconds", async ({ page }) => {
  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ uptime_interval_seconds: 60, subscription_tier: "enterprise" }) }
  });
  await expectPortalCadence(page, "1-min Enterprise checks");
  await expect(page.locator("#uptime-cadence")).not.toHaveText("5-min checks");
});

test("portal uptime card shows 5-min checks when the interval is 300 seconds", async ({ page }) => {
  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ uptime_interval_seconds: 300 }) }
  });
  await expectPortalCadence(page, "5-min checks");
});

test("portal uptime card falls back to 5-min checks when the interval is missing or null", async ({ page }) => {
  await openPortal(page);
  await expectPortalCadence(page, "5-min checks");
  await page.goto("about:blank");
  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ uptime_interval_seconds: null }) }
  });
  await expectPortalCadence(page, "5-min checks");
});

test("portal KPI cards drill into journeys and incidents and clear cleanly", async ({ page }) => {
  await openPortal(page);
  await expect(page.locator("#portal-kpi-journeys")).toBeVisible();
  await page.locator("#portal-kpi-journeys").click();
  await expect(page.locator("#portal-kpi-journeys")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#portal-filter-banner")).toBeVisible();
  await expect(page.locator("#journeys")).toContainText("Contact form");
  await page.locator("#portal-filter-clear").click();
  await expect(page.locator("#portal-filter-banner")).toBeHidden();
  await page.locator("#portal-kpi-incidents").focus();
  await page.keyboard.press(" ");
  await expect(page.locator("#portal-kpi-incidents")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#incidents")).toContainText("Availability");
  await page.locator("#portal-filter-clear").click();
  await expect(page.locator("#portal-kpi-incidents")).toHaveAttribute("aria-pressed", "false");
});

test("portal enterprise cadence badge fits a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortal(page, {
    clientOverviews: { [HLC]: overview({ uptime_interval_seconds: 60, subscription_tier: "enterprise" }) }
  });
  await expectPortalCadence(page, "1-min Enterprise checks");
  await expectNoOverflow(page);
});
