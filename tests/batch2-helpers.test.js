const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const h = require("../admin/batch2-helpers.js");
const lead = require("../health-check/health-check-lead.js");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("monthly report helpers normalise rows, period months and signed URLs", () => {
  const rows = h.monthlyReportList([
    { id: "r1", service_id: "svc-1", service_name: "Aliquot", period_month: "2026-11-01", staff_summary_notes: "Stable month", client_visible: true, generated_at: "2026-12-01T02:00:00.000Z" }
  ]);
  assert.equal(rows[0].id, "r1");
  assert.equal(rows[0].notes, "Stable month");
  assert.equal(h.formatMonth("2026-11-01").includes("November"), true);
  assert.equal(h.periodMonthValue("2026-11"), "2026-11-01");
  assert.deepEqual(h.generateReportBody("svc-1", "2026-11"), { action: "generate", service_id: "svc-1", period_month: "2026-11-01" });
  assert.deepEqual(h.downloadReportBody("r1"), { action: "download_url", report_id: "r1" });
  assert.equal(h.signedUrlFromPayload({ url: "https://evil.example/storage/v1/object/sign/x" }, h.SB_URL), "");
  assert.equal(
    h.signedUrlFromPayload({ url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/monthly-reports/a.pdf?token=1" }, h.SB_URL).startsWith(h.SB_URL),
    true
  );
  assert.deepEqual(h.parseRecipientEmails("Alex@Example.com, bad, alex@example.com"), ["alex@example.com"]);
  assert.equal(h.emailClientsStatus({ email_sent: false }).sent, false);
  assert.match(h.emailClientsStatus({ email_sent: false }).message, /not emailed|not configured/i);
});

test("check helpers keep unconfigured performance honest and parse result rows", () => {
  assert.equal(h.checkTypeOk("performance"), true);
  assert.equal(h.checkTypeOk("visual"), false);
  assert.deepEqual(h.runCheckBody("svc-1", "uptime"), { service_id: "svc-1", check_type: "uptime" });
  const unconfigured = h.runCheckStatus({ ok: false, unconfigured: true, warning: "GOOGLE_PAGESPEED_API_KEY is not set" });
  assert.equal(unconfigured.unconfigured, true);
  assert.match(unconfigured.message, /GOOGLE_PAGESPEED_API_KEY/);
  const domain = h.domainCheckList([{ ssl_expires_at: "2027-01-01T00:00:00.000Z", spf_ok: true, hsts_ok: false }])[0];
  assert.equal(h.boolLabel(domain.spfOk), "Pass");
  assert.equal(h.boolLabel(domain.hstsOk), "Fail");
  const links = h.brokenLinkRunList([{ status: "partial", links_discovered: 12, links_checked: 10, links_broken: 1, findings: [{ url: "https://a.example/x", status: 404, reason: "missing" }] }])[0];
  assert.equal(links.broken, 1);
  assert.equal(links.findings[0].url, "https://a.example/x");
  const perf = h.performanceRunList([{ status: "unavailable", error_code: "unconfigured" }]);
  assert.match(h.performanceEmptyState(perf, true), /not configured/);
  assert.equal(h.performanceEmptyState([], false), "No performance runs recorded yet.");
});

test("sites, tickets, SLA and merge helpers validate staff input", () => {
  const view = h.sitesAndTenantsView({
    tenants: [{ id: "ten-1", name: "Aliquot", slug: "aliquot", status: "active" }],
    sites: [{ id: "site-1", tenant_id: "ten-1", code: "ALIQUOT", name: "Aliquot", owner_bot: "Aliquot Ops", aliases: ["aliquot.example"], notify_emails: ["ops@example.com"], is_healthcare: false, attachments_enabled: true, matchable: true }]
  });
  assert.equal(view.sites[0].matchable, true);
  assert.equal(h.upsertTenantArgs({ name: "Aliquot", slug: "aliquot" }).ok, true);
  assert.equal(h.upsertTenantArgs({ name: "Aliquot", slug: "ali--quot" }).ok, false);
  assert.equal(h.upsertTenantArgs({ name: "Aliquot", slug: "aliquot-" }).ok, false);
  assert.equal(h.upsertTenantArgs({ name: "Aliquot", slug: "aliquot", status: "paused" }).ok, false);
  assert.equal(h.upsertTenantArgs({ name: "Aliquot", slug: "aliquot", status: "suspended" }).ok, true);
  assert.equal(h.upsertSiteArgs({ tenantId: "ten-1", code: "aliquot", name: "Aliquot", aliases: "a.example", notifyEmails: "ops@example.com", matchable: true }).args.p_code, "ALIQUOT");
  assert.equal(h.upsertSiteArgs({ tenantId: "ten-1", code: "A", name: "Aliquot" }).ok, false);
  assert.match(h.mergeConfirmText("HD-1", "HD-2"), /audit note/);
  assert.equal(h.mergeConfirmText("HD-1", "HD-2").includes("Messages move"), false);
  const ticket = h.createTicketArgs({ siteId: "site-1", subject: "Phone call", body: "Walk-in asked about login.", requesterEmail: "pat@example.com", type: "login", priority: "high" });
  assert.equal(ticket.ok, true);
  assert.equal(ticket.args.p_priority, "high");
  assert.equal(h.internalNoteBody("").ok, false);
  const sla = h.slaView({ sla_first_response_due_at: "2026-12-23T01:00:00.000Z", sla_resolution_due_at: "2026-12-24T01:00:00.000Z" }, Date.parse("2026-12-23T03:00:00.000Z"));
  assert.equal(sla.first.breached, true);
  assert.equal(sla.badge, "SLA breach");
  assert.equal(h.mergeArgs("t1", "t1", "dup").ok, false);
  assert.deepEqual(h.emailReplyArgs("t1", "Hello", ["att-1"]).attachment_ids, ["att-1"]);
});

test("health check lead helpers validate email and keep an honest unsent status", () => {
  assert.equal(lead.validateLead({ email: "nope" }).ok, false);
  assert.equal(lead.validateLead({ email: "Pat@Example.com", name: "Pat" }).email, "pat@example.com");
  assert.equal(lead.leadStatus({ email_sent: false }, 200).emailed, false);
  assert.match(lead.leadStatus({ email_sent: false }, 200).message, /not configured|saved/i);
  assert.match(lead.leadStatus({ ok: true }, 200).message, /health-check summary/);
  assert.equal(lead.leadStatus({ ok: true }, 200).message.includes("PDF"), false);
  assert.equal(lead.API_URL, "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/health-check-lead");
  assert.equal(lead.TURNSTILE_SLOT, "ts-health-check-lead");
});

test("batch 2 sources avoid unsafe HTML sinks, inline handlers and dash characters", () => {
  [
    "admin/batch2-helpers.js",
    "admin/batch2-reports.js",
    "admin/batch2-checks.js",
    "admin/batch2-ticketing.js",
    "portal/portal-tickets.js",
    "health-check/health-check-lead.js",
    "admin/index.html",
    "portal/index.html",
    "health-check/index.html"
  ].forEach((rel) => {
    const text = read(rel);
    assert.equal(/\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write|\beval\(/.test(text), false, rel);
    assert.equal(/\sonclick=|\sonchange=|\sonsubmit=/i.test(text), false, rel);
    assert.equal(/[—–]/.test(text), false, rel);
    assert.equal(text.includes("Optimal DX"), false, rel);
  });
  assert.match(read("admin/index.html"), /Internal only\. Not visible to client\./);
  assert.match(read("admin/index.html"), /Monthly Reports/);
  assert.match(read("portal/index.html"), /portal-tickets\.js/);
  assert.match(read("health-check/index.html"), /Email me this PDF report/);
  assert.match(read("health-check/index.html"), /id="ts-health-check-lead"/);
  assert.match(read("portal/index.html"), /maxlength="200"/);
  assert.match(read("portal/index.html"), /maxlength="4000"/);
  assert.match(read("admin/index.html"), /id="st-tenant-name" maxlength="120"/);
  assert.match(read("admin/index.html"), /id="st-site-name" maxlength="120"/);
  assert.match(read("admin/index.html"), /id="st-tenant-status"><option value="active">Active<\/option><option value="suspended">Suspended<\/option>/);
  assert.equal(/id="st-tenant-status"[\s\S]*value="paused"/.test(read("admin/index.html")), false);
  assert.match(read("portal/portal-tickets.js"), /form\.append\("attachments"/);
  assert.equal(read("portal/portal-tickets.js").includes('form.append("files"'), false);
  assert.equal(read("admin/batch2-ticketing.js").includes('row.role !== "owner"'), false);
  assert.equal(read("health-check/index.html").includes("/#contact"), true);
});
