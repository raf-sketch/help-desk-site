const test = require("node:test");
const assert = require("node:assert/strict");
const portal = require("../portal/portal-helpers.js");

test("score bands follow the 100-point thresholds", () => {
  assert.equal(portal.scoreBand(100), "healthy");
  assert.equal(portal.scoreBand(85), "healthy");
  assert.equal(portal.scoreBand(84), "needs_attention");
  assert.equal(portal.scoreBand(60), "needs_attention");
  assert.equal(portal.scoreBand(59), "at_risk");
  assert.equal(portal.scoreBand(26), "at_risk");
  assert.equal(portal.scoreBand(25), "critical");
  assert.equal(portal.scoreBand(0), "critical");
  assert.equal(portal.bandLabel("needs_attention"), "Needs attention");
});

test("round half up and clamp scores to 0-100", () => {
  assert.equal(portal.roundHalfUp(72.4), 72);
  assert.equal(portal.roundHalfUp(72.5), 73);
  assert.equal(portal.clampScore(140), 100);
  assert.equal(portal.clampScore(-3), 0);
  assert.equal(portal.clampScore(null), null);
});

test("outage cap never lets a confirmed outage display above 25", () => {
  assert.equal(portal.applyScoreCap(92, 25), 25);
  assert.equal(portal.hasOutageCap(["Critical Outage"], 25), true);
  assert.equal(portal.hasOutageCap([{ label: "Critical Outage", cap: 25 }], 18), true);
  assert.equal(portal.hasOutageCap(["Critical Security Risk"], 20), false);
  assert.equal(portal.hasOutageCap(["Recovery At Risk"], 15), false);
  const view = portal.scoreView({
    score: 22,
    band: "critical",
    caps_applied: ["Critical Outage"],
    health_status: "down",
    pillars_included: 6,
    pillars: [
      { key: "uptime", weight: 25, state: "failing", fraction: 0 },
      { key: "latency", weight: 10, state: "failing", fraction: 0 },
      { key: "ssl_domain", weight: 10, state: "passing", fraction: 1 },
      { key: "backups", weight: 15, state: "passing", fraction: 1 },
      { key: "security_headers", weight: 15, state: "passing", fraction: 1 },
      { key: "journeys", weight: 25, state: "failing", fraction: 0 }
    ]
  });
  assert.equal(view.score <= 25, true);
  assert.equal(view.outageCapped, true);
  assert.equal(view.band, "critical");
  assert.equal(view.pillars.length, 6);
});

test("non-outage caps do not trigger the Critical Outage banner", () => {
  const security = portal.scoreView({
    score: 20,
    band: "critical",
    caps_applied: ["Critical Security Risk"],
    health_status: "healthy"
  });
  assert.equal(security.outageCapped, false);
  assert.equal(security.score, 20);
  const backups = portal.scoreView({
    score: 15,
    band: "critical",
    caps_applied: ["Recovery At Risk"],
    health_status: "degraded"
  });
  assert.equal(backups.outageCapped, false);
  assert.equal(backups.score, 15);
});

test("score band is computed from the displayed post-cap score", () => {
  const view = portal.scoreView({
    score: 71,
    band: "needs_attention",
    score_band: "needs_attention",
    caps_applied: ["Critical Outage"],
    health_status: "healthy"
  });
  assert.equal(view.score, 25);
  assert.equal(view.band, "critical");
  assert.equal(view.bandLabel, "Critical");
  assert.equal(view.outageCapped, true);
});

test("paused services are detected from score_state", () => {
  assert.equal(portal.isPaused({ score_state: "paused" }), true);
  assert.equal(portal.isPaused({ account_status: "client_managed" }), true);
  assert.equal(portal.scoreView({ score_state: "paused", score: 90 }).paused, true);
});

test("pillar states use the specified labels including pending and not included", () => {
  assert.equal(portal.pillarStateLabel("untested"), "Pending initial check");
  assert.equal(portal.pillarStateLabel("not_included"), "Not included");
  const pillars = portal.normalizePillars([{ key: "journeys", state: "not_included", weight: 25 }]);
  assert.equal(pillars.length, 6);
  assert.equal(pillars[5].stateLabel, "Not included");
  assert.equal(portal.scoreView({ score: 100, pillars_included: 5, pillars: pillars }).pillarsNote, "Score reflects 5 of 6 monitoring pillars");
});

test("AEST formatting and expiry countdowns", () => {
  assert.equal(portal.formatBrisbane(null), "-");
  assert.match(portal.formatBrisbane("2026-12-16T02:00:00.000Z"), /AEST$/);
  assert.equal(portal.daysLeftLabel(12), "12 days left");
  assert.equal(portal.daysLeftLabel(-1), "Expired");
  assert.equal(portal.formatPercent(99.84), "99.8%");
  assert.equal(portal.formatMs(241.2), "241 ms");
});

test("magic link args never create a user", () => {
  const args = portal.otpArgs(" Client@Example.COM ");
  assert.equal(args.email, "client@example.com");
  assert.equal(args.options.shouldCreateUser, false);
  assert.equal(args.options.emailRedirectTo, "https://arkehelp.com/portal/");
  assert.equal(portal.validateEmail("").ok, false);
});

test("session, not_found, and signed URL helpers stay client safe", () => {
  assert.deepEqual(portal.sessionView({ client: false }), { client: false, displayName: "", services: 0 });
  assert.equal(portal.sessionView({ client: true, display_name: "Pilot", services: 1 }).client, true);
  assert.equal(portal.rpcErrorKind({ message: "not_found", code: "P0002" }), "not_found");
  assert.equal(portal.httpsUrl("javascript:alert(1)"), "");
  assert.equal(portal.httpsUrl("http://example.com"), "");
  assert.equal(
    portal.signedUrlFromPayload({ url: "https://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/object/sign/journey-evidence/a.webp?token=1" }).indexOf("https://") === 0,
    true
  );
  assert.equal(portal.signedFileUrl(portal.SB_URL, "https://evil.example/x.pdf"), "");
  assert.equal(portal.signedUrlFromPayload({ url: "https://evil.example/x.pdf" }), "");
  assert.equal(portal.STORAGE_KEY, "arke-portal-auth");
  assert.equal(portal.CLIENT_RPCS.includes("client_list_monthly_reports"), true);
  assert.equal(portal.CLIENT_RPCS.includes("client_billing_entitlements"), false);
});

test("overview metrics accept the backend SQL keys p95_latency_ms and open_incidents", () => {
  const metrics = portal.overviewMetrics({
    health_status: "healthy",
    p95_latency_ms: 241,
    open_incidents: 2,
    uptime_30d: 99.8
  });
  assert.equal(metrics.p95, "241 ms");
  assert.equal(metrics.openIncidents, 2);
  assert.equal(metrics.status.key, "incident");
  assert.equal(metrics.status.label, "Incident Active");
  const fallback = portal.overviewMetrics({
    health_status: "healthy",
    p95_ms: 180,
    open_incident_count: 0
  });
  assert.equal(fallback.p95, "180 ms");
  assert.equal(fallback.openIncidents, 0);
});

test("restore drill badge is verified only for a passed SHA-256 match", () => {
  const passed = portal.restoreDrillView([{
    id: "drill-pass",
    status: "passed",
    checksum_matched: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(passed.verified, true);
  assert.equal(passed.kind, "verified");
  assert.equal(passed.tone, "ok");
  assert.equal(passed.label, "Backup Integrity Verified (SHA-256): " + portal.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.match(passed.label, /SHA-256/);
  assert.equal(passed.label.includes("Last Verified Restore"), false);
  assert.equal(passed.pitrActive, false);
  assert.equal(portal.restoreDrillAt({ drilled_at: "2026-12-22T00:10:00.000Z", created_at: "2026-12-21T00:00:00.000Z" }), "2026-12-22T00:10:00.000Z");
  assert.equal(portal.restoreDrillAt({ created_at: "2026-12-21T00:00:00.000Z" }), "2026-12-21T00:00:00.000Z");
});

test("s3_sha256 mode reports backup integrity rather than an isolated DB restore", () => {
  const view = portal.restoreDrillView([{
    id: "drill-s3",
    status: "passed",
    checksum_matched: true,
    verification_mode: "s3_sha256",
    isolated_db_restored: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(view.verified, true);
  assert.equal(view.label, "Backup Integrity Verified (SHA-256): " + portal.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(view.label.includes("Isolated DB"), false);
  assert.equal(view.pitrActive, false);
});

test("isolated DB restore is claimed only when mode and isolated_db_restored are both true", () => {
  const isolated = portal.restoreDrillView([{
    id: "drill-isolated",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(isolated.verified, true);
  assert.equal(isolated.label, "Last Verified Restore (Isolated DB): " + portal.formatBrisbane("2026-12-22T00:10:00.000Z"));
  const incomplete = portal.restoreDrillView([{
    id: "drill-incomplete",
    status: "passed",
    checksum_matched: true,
    verification_mode: "isolated_db_restore",
    isolated_db_restored: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(incomplete.label, "Backup Integrity Verified (SHA-256): " + portal.formatBrisbane("2026-12-22T00:10:00.000Z"));
  assert.equal(incomplete.label.includes("Isolated DB"), false);
  const stringTrue = portal.restoreDrillView([{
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
  const active = portal.restoreDrillView([{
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
  assert.equal(active.pitrLabel, "Restore to a chosen time: earliest recoverable " + portal.formatBrisbane("2026-12-21T04:00:00.000Z"));
  const missingTime = portal.restoreDrillView([{
    id: "drill-pitr-missing",
    status: "passed",
    checksum_matched: true,
    pitr_verified: true,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(missingTime.pitrActive, false);
  assert.equal(missingTime.pitrLabel, "");
  const invalidTime = portal.restoreDrillView([{
    id: "drill-pitr-invalid",
    status: "passed",
    checksum_matched: true,
    pitr_verified: true,
    pitr_earliest_recoverable_at: "not-a-timestamp",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(invalidTime.pitrActive, false);
  const stringTrue = portal.restoreDrillView([{
    id: "drill-pitr-string",
    status: "passed",
    checksum_matched: true,
    pitr_verified: "true",
    pitr_earliest_recoverable_at: "2026-12-21T04:00:00.000Z",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(stringTrue.pitrActive, false);
  const failed = portal.restoreDrillView([{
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
  const failed = portal.restoreDrillView([{
    id: "drill-fail",
    status: "failed",
    checksum_matched: false,
    drilled_at: "2026-12-21T04:00:00.000Z"
  }]);
  assert.equal(failed.verified, false);
  assert.equal(failed.kind, "failed");
  assert.equal(failed.tone, "bad");
  assert.equal(failed.label, "Last Restore Drill: Failed (" + portal.formatBrisbane("2026-12-21T04:00:00.000Z") + ")");
  assert.equal(failed.label.includes("Last Verified Restore"), false);
});

test("restore drill badge stays unverified for skipped, pending, empty, and unavailable rows", () => {
  const skipped = portal.restoreDrillView([{ id: "drill-skip", status: "skipped_unconfigured", checksum_matched: false }]);
  const pending = portal.restoreDrillView([{ id: "drill-pending", status: "pending", checksum_matched: true }]);
  const empty = portal.restoreDrillView([]);
  const missing = portal.restoreDrillView(null, { unavailable: true });
  [skipped, pending, empty, missing].forEach((view) => {
    assert.equal(view.verified, false);
    assert.equal(view.kind, "unverified");
    assert.equal(view.tone, "neutral");
    assert.equal(view.label, "Restore Drill: Not yet verified");
    assert.equal(view.label.includes("Last Verified Restore"), false);
  });
});

test("a passed restore drill without a SHA-256 match is not shown as verified", () => {
  const view = portal.restoreDrillView([{
    id: "drill-mismatch",
    status: "passed",
    checksum_matched: false,
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(view.verified, false);
  assert.equal(view.kind, "unverified");
  assert.equal(view.label, "Restore Drill: Not yet verified");
  assert.equal(view.label.includes("SHA-256 verified"), false);
  const stringTrue = portal.restoreDrillView([{
    id: "drill-string",
    status: "passed",
    checksum_matched: "true",
    drilled_at: "2026-12-22T00:10:00.000Z"
  }]);
  assert.equal(stringTrue.verified, false);
  assert.equal(stringTrue.label, "Restore Drill: Not yet verified");
});

test("restore drill view uses the latest row rather than an older verified drill", () => {
  const view = portal.restoreDrillView([
    { id: "old", status: "passed", checksum_matched: true, drilled_at: "2026-12-20T00:00:00.000Z" },
    { id: "new", status: "failed", checksum_matched: false, drilled_at: "2026-12-22T00:00:00.000Z" }
  ]);
  assert.equal(view.kind, "failed");
  assert.equal(view.verified, false);
});

test("uptime cadence reads 60s enterprise checks and defaults missing values to 300s", () => {
  assert.equal(portal.uptimeIntervalSeconds({ uptime_interval_seconds: 60 }), 60);
  assert.equal(portal.uptimeIntervalSeconds({ uptime_interval_seconds: "60" }), 60);
  assert.equal(portal.uptimeIntervalSeconds({ uptime_interval_seconds: 300 }), 300);
  assert.equal(portal.uptimeIntervalSeconds({}), 300);
  assert.equal(portal.uptimeIntervalSeconds({ uptime_interval_seconds: null }), 300);
  assert.equal(portal.uptimeIntervalSeconds({ uptime_interval_seconds: "" }), 300);
  assert.equal(portal.uptimeCadence({ uptime_interval_seconds: 60 }).label, "1-min Enterprise checks");
  assert.equal(portal.uptimeCadence({ uptime_interval_seconds: 300 }).label, "5-min checks");
  assert.equal(portal.uptimeCadence({}).label, "5-min checks");
  assert.equal(portal.uptimeCadence({ uptime_interval_seconds: null }).label, "5-min checks");
  assert.equal(portal.overviewMetrics({ uptime_interval_seconds: 60 }).uptimeCadenceLabel, "1-min Enterprise checks");
  assert.equal(portal.overviewMetrics({ uptime_interval_seconds: 300 }).uptimeCadenceLabel, "5-min checks");
  assert.equal(portal.overviewMetrics({}).uptimeCadenceLabel, "5-min checks");
  const listed = portal.serviceList([{ service_id: "svc-ent", name: "Enterprise Site", uptime_interval_seconds: 60 }]);
  assert.equal(listed[0].uptimeIntervalSeconds, 60);
  const fallback = portal.serviceList([{ service_id: "svc-std", name: "Standard Site" }]);
  assert.equal(fallback[0].uptimeIntervalSeconds, 300);
});

test("list helpers keep only the fixed client columns", () => {
  const services = portal.serviceList([{ service_id: "svc-hlc", code: "HLC", name: "Health Lead Connect", score: 91, score_band: "healthy", notes: "secret" }]);
  assert.equal(services[0].name, "Health Lead Connect");
  assert.equal(Object.prototype.hasOwnProperty.call(services[0], "notes"), false);
  const incidents = portal.incidentList([{ incident_id: "i1", category: "Availability", status: "open", title: "internal", opened_at: "2026-12-20T00:00:00.000Z" }]);
  assert.equal(incidents[0].category, "Availability");
  assert.equal(Object.prototype.hasOwnProperty.call(incidents[0], "title"), false);
});
