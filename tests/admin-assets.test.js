const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "admin/index.html"), "utf8");

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

test("admin page self-hosts the pinned supabase bundle and drops jsDelivr from CSP", () => {
  assert.equal(html.includes("cdn.jsdelivr.net"), false);
  assert.match(html, /script-src 'self';/);
  assert.match(html, /https:\/\/\*\.ingest\.us\.sentry\.io/);
  assert.match(html, /\/assets\/vendor\/supabase-js-2\.120\.1\.min\.js\?v=[a-f0-9]{10}/);
  assert.match(html, /integrity="sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21\+ooyn1d4\/w2k41CctUzs4Fn9o3nO11RE7"/);
  assert.equal(fs.existsSync(path.join(root, "assets/vendor/supabase-js-2.120.1.min.js")), true);
});

test("admin scripts and stylesheets use content-hash cache busting and matching preloads", () => {
  const assets = [
    ["assets/admin.css", "/assets/admin.css"],
    ["assets/vendor/supabase-js-2.120.1.min.js", "/assets/vendor/supabase-js-2.120.1.min.js"],
    ["admin/frame-guard.js", "frame-guard.js"],
    ["admin/dashboard-helpers.js", "dashboard-helpers.js"],
    ["admin/batch2-helpers.js", "batch2-helpers.js"],
    ["admin/batch3-helpers.js", "batch3-helpers.js"],
    ["admin/batch3-incidents.js", "batch3-incidents.js"],
    ["admin/batch3-visual.js", "batch3-visual.js"],
    ["admin/batch3-backups.js", "batch3-backups.js"],
    ["admin/batch3-plans.js", "batch3-plans.js"],
    ["admin/mission-graph.js", "mission-graph.js"],
    ["admin/mission-canvas.js", "mission-canvas.js"],
    ["admin/mission-wallboard.js", "mission-wallboard.js"],
    ["admin/mission-flow.js", "mission-flow.js"],
    ["admin/batch2-reports.js", "batch2-reports.js"],
    ["admin/batch2-checks.js", "batch2-checks.js"],
    ["admin/batch2-ticketing.js", "batch2-ticketing.js"],
    ["admin/dashboard.js", "dashboard.js"],
    ["assets/billing-entitlements.js", "/assets/billing-entitlements.js"],
    ["assets/sentry-config.js", "/assets/sentry-config.js"],
    ["assets/sentry-reporter.js", "/assets/sentry-reporter.js"]
  ];
  assets.forEach(([rel, href]) => {
    const token = hash10(rel);
    assert.match(html, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\?v=" + token));
  });
  assert.match(html, new RegExp('rel="preload" href="/assets/admin\\.css\\?v=' + hash10("assets/admin.css") + '" as="style"'));
  assert.match(html, new RegExp('rel="preload" href="/assets/vendor/supabase-js-2\\.120\\.1\\.min\\.js\\?v=' + hash10("assets/vendor/supabase-js-2.120.1.min.js") + '" as="script"'));
  assert.match(html, new RegExp('rel="preload" href="/assets/fonts/plus-jakarta-sans-latin-wght-normal\\.woff2\\?v=' + hash10("assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2") + '" as="font"'));
  assert.match(html, new RegExp('rel="preload" href="/assets/fonts/inter-latin-wght-normal\\.woff2\\?v=' + hash10("assets/fonts/inter-latin-wght-normal.woff2") + '" as="font"'));
});

test("admin restore drill query selects isolated restore and PITR columns", () => {
  const js = fs.readFileSync(path.join(root, "admin/dashboard.js"), "utf8");
  assert.equal(js.includes("backup_restore_drills"), true);
  assert.equal(js.includes("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at"), true);
  assert.equal(js.includes("innerHTML"), false);
  assert.equal(js.includes("outerHTML"), false);
  assert.equal(js.includes("insertAdjacentHTML"), false);
  assert.equal(js.includes("document.write"), false);
});

test("portal scripts and stylesheets use content-hash cache busting and a strict CSP", () => {
  const portalHtml = fs.readFileSync(path.join(root, "portal/index.html"), "utf8");
  assert.match(portalHtml, /script-src 'self';/);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(portalHtml), false);
  [
    ["portal/portal.css", "portal.css"],
    ["portal/portal-helpers.js", "portal-helpers.js"],
    ["portal/portal-tickets.js", "portal-tickets.js"],
    ["portal/portal-batch3.js", "portal-batch3.js"],
    ["portal/portal.js", "portal.js"],
    ["assets/vendor/supabase-js-2.120.1.min.js", "/assets/vendor/supabase-js-2.120.1.min.js"],
    ["assets/billing-entitlements.js", "/assets/billing-entitlements.js"]
  ].forEach(([rel, href]) => {
    const token = hash10(rel);
    assert.match(portalHtml, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\?v=" + token));
  });
});
