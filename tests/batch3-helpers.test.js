const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const h = require("../admin/batch3-helpers.js");
const statusPage = require("../status/status-helpers.js");

const root = path.join(__dirname, "..");

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("incident helpers validate severity, status and client notify payloads", () => {
  const rows = h.incidentList([{
    id: "inc-1",
    service_id: "svc-1",
    service_name: "Aliquot",
    title: "API latency",
    summary: "Checkout is slow",
    severity: "major",
    status: "investigating",
    is_public: true,
    started_at: "2026-12-23T01:00:00.000Z"
  }]);
  assert.equal(rows[0].title, "API latency");
  assert.equal(h.upsertIncidentArgs({ serviceId: "svc-1", title: "API latency", summary: "Checkout is slow", severity: "major", status: "investigating" }).ok, true);
  assert.equal(h.upsertIncidentArgs({ serviceId: "svc-1", title: "API latency", summary: "   ", severity: "major", status: "investigating" }).ok, false);
  assert.match(h.upsertIncidentArgs({ serviceId: "svc-1", title: "API latency", summary: "", severity: "major", status: "investigating" }).error, /summary/i);
  assert.equal(h.upsertIncidentArgs({ serviceId: "svc-1", title: "API latency", summary: "x".repeat(4001), severity: "major", status: "investigating" }).ok, false);
  assert.equal(h.upsertIncidentArgs({ serviceId: "svc-1", title: "API latency", severity: "severe", status: "investigating" }).ok, false);
  assert.deepEqual(h.listIncidentsArgs("svc-1", "investigating", 20), { p_service_id: "svc-1", p_status: "investigating", p_limit: 20 });
  assert.equal(h.notifyIncidentBody("inc-1", "We are investigating.").ok, true);
  assert.match(h.notifyIncidentStatus({ ok: true, sent_count: 2, skipped_count: 1, mode: "sent" }).message, /Notified 2/);
  assert.equal(h.notifyIncidentStatus({ ok: false, sent_count: 0, skipped_count: 0, mode: "unconfigured" }).unconfigured, true);
  assert.match(h.notifyIncidentStatus({ mode: "unconfigured" }).message, /not configured/i);
});

test("maintenance helpers require ends_at after starts_at", () => {
  const ok = h.upsertMaintenanceArgs({
    serviceId: "svc-1",
    title: "Database upgrade",
    startsAt: "2026-12-24T01:00:00.000Z",
    endsAt: "2026-12-24T03:00:00.000Z",
    suppressAlerts: true
  });
  assert.equal(ok.ok, true);
  assert.equal(h.upsertMaintenanceArgs({
    serviceId: "svc-1",
    title: "Database upgrade",
    startsAt: "2026-12-24T03:00:00.000Z",
    endsAt: "2026-12-24T01:00:00.000Z"
  }).ok, false);
});

test("visual regression helpers pin signed Storage URLs and validate page input", () => {
  assert.equal(h.upsertVisualPageArgs({
    serviceId: "svc-1",
    name: "Home",
    url: "https://aliquot.example/",
    viewportWidth: 1280,
    viewportHeight: 800,
    diffThresholdPct: 1.5
  }).ok, true);
  assert.equal(h.upsertVisualPageArgs({
    serviceId: "svc-1",
    name: "Home",
    url: "http://aliquot.example/",
    viewportWidth: 1280,
    viewportHeight: 800,
    diffThresholdPct: 1
  }).ok, false);
  assert.equal(h.upsertVisualPageArgs({
    serviceId: "svc-1",
    name: "Home",
    url: "https://aliquot.example/",
    viewportWidth: 200,
    viewportHeight: 800,
    diffThresholdPct: 1
  }).ok, false);
  assert.equal(h.signedUrlFromPayload({ url: "https://evil.example/storage/v1/object/sign/x" }, h.SB_URL), "");
  assert.equal(
    h.signedUrlFromPayload({ url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/visual-diff/a.webp?token=1" }, h.SB_URL).startsWith(h.SB_URL + "/storage/v1/"),
    true
  );
  assert.equal(h.signedUrlFromPayload({ url: "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/staff-visual-diff-evidence-url" }, h.SB_URL), "");
  assert.deepEqual(h.visualEvidenceBody("run-1", "diff").body, { run_id: "run-1", kind: "diff" });
});

test("backup helpers badge parked Sydney S3 honestly and validate restore drills", () => {
  assert.equal(h.s3Badge(false), "Ready for Sydney S3");
  assert.equal(h.s3Badge(true), "Configured");
  assert.match(h.s3StatusCopy(false), /not active yet/);
  const target = h.backupTargetList([{ id: "bak-1", service_id: "svc-1", target_type: "database", retention_days: 30, storage_region: "ap-southeast-2", s3_configured: false }])[0];
  assert.equal(target.s3Badge, "Ready for Sydney S3");
  assert.equal(h.upsertBackupTargetArgs({ serviceId: "svc-1", targetType: "database", scheduleLabel: "Nightly", retentionDays: 30 }).ok, true);
  assert.equal(h.upsertBackupTargetArgs({ serviceId: "svc-1", targetType: "database", scheduleLabel: "  ", retentionDays: 30 }).ok, false);
  assert.match(h.upsertBackupTargetArgs({ serviceId: "svc-1", targetType: "database", retentionDays: 30 }).error, /schedule/i);
  assert.equal(h.upsertBackupTargetArgs({ serviceId: "svc-1", targetType: "database", scheduleLabel: "Nightly", retentionDays: 0 }).ok, false);
  assert.equal(h.logBackupDrillArgs({ targetId: "bak-1", status: "passed", notes: "Checksum matched", sizeBytes: 2048 }).ok, true);
  assert.equal(h.updateRestoreRequestArgs({ id: "req-1", status: "approved", staffNotes: "Queued" }).ok, true);
  assert.equal(h.clientRestoreArgs({ serviceId: "svc-1", targetType: "database", pointInTimeLabel: "Last night", reason: "Need yesterday's data" }).ok, true);
  assert.equal(h.clientRestoreArgs({ serviceId: "svc-1", targetType: "database", pointInTimeLabel: "x".repeat(121), reason: "Need restore" }).ok, false);
});

test("plan helpers read entitlements_json and keep a fallback for entitlements", () => {
  const fromJson = h.planAssignmentList([{ service_id: "svc-1", billing_mode: "manual_invoice", entitlements_json: { seats: 5 } }])[0];
  assert.deepEqual(fromJson.entitlements, { seats: 5 });
  const fromFallback = h.planAssignmentList([{ service_id: "svc-1", billing_mode: "manual_invoice", entitlements: { seats: 2 } }])[0];
  assert.deepEqual(fromFallback.entitlements, { seats: 2 });
});

test("plan helpers show Unassigned when a service has no assignment row", () => {
  const unassignedMode = h.planAssignmentList([{
    service_id: "svc-open",
    service_name: "Open Site",
    billing_mode: null,
    plan_code: null
  }])[0];
  assert.equal(unassignedMode.unassigned, true);
  assert.equal(unassignedMode.billingModeLabel, "Unassigned");
  assert.equal(unassignedMode.billingMode, "");

  const unassignedFlag = h.planAssignmentList([{
    service_id: "svc-flag",
    service_name: "Flag Site",
    billing_mode: "unassigned",
    subscription_tier: "business"
  }])[0];
  assert.equal(unassignedFlag.billingModeLabel, "Unassigned");

  const defaulted = h.planAssignmentList([{
    service_id: "svc-default",
    service_name: "Default Site",
    billing_mode: "manual_invoice",
    subscription_tier: "essential"
  }], [])[0];
  assert.equal(defaulted.unassigned, true);
  assert.equal(defaulted.billingModeLabel, "Unassigned");
  assert.notEqual(defaulted.billingModeLabel, "manual_invoice");

  const assigned = h.planAssignmentList([{
    service_id: "svc-1",
    service_name: "Aliquot",
    subscription_tier: "business",
    billing_mode: "manual_invoice",
    invoice_reference: "INV-100"
  }], [{ service_id: "svc-1" }])[0];
  assert.equal(assigned.unassigned, false);
  assert.equal(assigned.billingMode, "manual_invoice");
  assert.equal(assigned.billingModeLabel, "manual_invoice");
  assert.equal(assigned.subscriptionTier, "business");
});

test("plan and branding helpers reject unsafe logo URLs and colours", () => {
  assert.equal(h.assignManualPlanArgs({
    serviceId: "svc-1",
    subscriptionTier: "business",
    billingMode: "manual_invoice",
    monthlyPriceAud: 199,
    entitlements: { seats: 5 }
  }).ok, true);
  assert.equal(h.assignManualPlanArgs({ serviceId: "svc-1", subscriptionTier: "gold", billingMode: "manual_invoice" }).ok, false);
  assert.equal(h.upsertTenantBrandingArgs({ tenantId: "ten-1", logoUrl: "https://cdn.example/logo.png", primaryColor: "#F26A1B" }).ok, true);
  assert.equal(h.upsertTenantBrandingArgs({ tenantId: "ten-1", logoUrl: "http://cdn.example/logo.png" }).ok, false);
  assert.equal(h.upsertTenantBrandingArgs({ tenantId: "ten-1", primaryColor: "orange" }).ok, false);
  const brand = h.portalBrandingView({ brand_name: "Aliquot Support", logo_url: "https://cdn.example/logo.png", primary_color: "#112233", show_powered_by_arke: true });
  assert.equal(brand.brandName, "Aliquot Support");
  assert.equal(brand.primaryColor, "#112233");
  assert.equal(h.portalBrandingView({ logo_url: "javascript:alert(1)", primary_color: "red" }).logoUrl, "");
});

test("public status helpers parse recent incidents and maintenance windows", () => {
  const view = statusPage.parsePublicStatus({
    status: "degraded",
    incidents: [{ title: "API latency", summary: "Slow checkout", severity: "major", status: "investigating", started_at: "2026-12-23T01:00:00.000Z" }],
    maintenance_windows: { count: 1, windows: [{ title: "Database upgrade", starts_at: "2026-12-24T01:00:00.000Z", ends_at: "2026-12-24T03:00:00.000Z" }] }
  });
  assert.equal(view.incidents[0].severity, "major");
  assert.equal(view.maintenanceWindows[0].title, "Database upgrade");
});

test("batch 3 files keep CSP-safe sinks, Australian English and cache-bust hashes", () => {
  const files = [
    "admin/batch3-helpers.js",
    "admin/batch3-incidents.js",
    "admin/batch3-visual.js",
    "admin/batch3-backups.js",
    "admin/batch3-plans.js",
    "portal/portal-batch3.js",
    "admin/index.html",
    "portal/index.html",
    "status/index.html",
    "status/status.js",
    "status/status-helpers.js"
  ];
  files.forEach((rel) => {
    const text = read(rel);
    ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval("].forEach((sink) => {
      assert.equal(text.includes(sink), false, rel + " " + sink);
    });
    assert.equal(/[—–]/.test(text), false, rel);
    assert.equal(/Optimal DX/i.test(text), false, rel);
    assert.equal(/stripe\.com|checkout\.stripe|customer portal/i.test(text) && /Buy|Subscribe|Manage billing/i.test(text), false, rel);
  });
  const adminHtml = read("admin/index.html");
  [
    "admin/batch3-helpers.js",
    "admin/batch3-incidents.js",
    "admin/batch3-visual.js",
    "admin/batch3-backups.js",
    "admin/batch3-plans.js",
    "admin/dashboard.js",
    "assets/admin.css"
  ].forEach((rel) => {
    const token = hash10(rel);
    const href = rel.indexOf("assets/") === 0 ? "/" + rel : rel.replace("admin/", "");
    assert.match(adminHtml, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\?v=" + token));
  });
  assert.match(read("portal/index.html"), new RegExp("portal-batch3\\.js\\?v=" + hash10("portal/portal-batch3.js")));
  assert.match(read("status/index.html"), new RegExp("status-helpers\\.js\\?v=" + hash10("status/status-helpers.js")));
  assert.match(read("status/index.html"), new RegExp("status\\.js\\?v=" + hash10("status/status.js")));
  assert.match(read("admin/batch3-backups.js"), /Ready for Sydney S3|s3Badge/);
  assert.equal(read("admin/index.html").includes("Stripe Checkout"), true);
});
