const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "portal/index.html"), "utf8");
const shipped = [
  "portal/index.html",
  "portal/portal.js",
  "portal/portal-helpers.js",
  "portal/portal-tickets.js",
  "portal/portal-batch3.js",
  "portal/portal.css",
  "assets/billing-entitlements.js"
];

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("portal page uses a strict CSP with script-src self and no inline scripts", () => {
  assert.match(html, /script-src 'self';/);
  assert.equal(html.includes("unsafe-inline") && /script-src[^;]*unsafe-inline/.test(html), false);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
  assert.match(html, /connect-src 'self' https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co/);
  assert.match(html, /img-src 'self' data: https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co/);
  assert.match(html, /form-action 'self'/);
  assert.match(html, /\/assets\/vendor\/supabase-js-2\.120\.1\.min\.js\?v=[a-f0-9]{10}/);
});

test("portal scripts and stylesheets use content-hash cache busting", () => {
  const assets = [
    ["portal/portal.css", "portal.css"],
    ["portal/portal-helpers.js", "portal-helpers.js"],
    ["portal/portal-tickets.js", "portal-tickets.js"],
    ["portal/portal-batch3.js", "portal-batch3.js"],
    ["portal/portal.js", "portal.js"],
    ["assets/vendor/supabase-js-2.120.1.min.js", "/assets/vendor/supabase-js-2.120.1.min.js"],
    ["assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2", "/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2"],
    ["assets/fonts/inter-latin-wght-normal.woff2", "/assets/fonts/inter-latin-wght-normal.woff2"],
    ["assets/billing-entitlements.js", "/assets/billing-entitlements.js"]
  ];
  assets.forEach(([rel, href]) => {
    const token = hash10(rel);
    assert.match(html, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\?v=" + token));
  });
});

test("shipped portal files contain no unsafe HTML sinks or javascript URLs", () => {
  shipped.forEach((rel) => {
    const text = read(rel);
    assert.equal(text.includes("innerHTML"), false, rel);
    assert.equal(text.includes("outerHTML"), false, rel);
    assert.equal(text.includes("insertAdjacentHTML"), false, rel);
    assert.equal(text.includes("document.write"), false, rel);
    assert.equal(/javascript:/i.test(text), false, rel);
  });
});

test("portal rendering builds DOM with textContent and a separate auth storage key", () => {
  const js = read("portal/portal.js");
  assert.match(js, /function el\(tag, text, cls\)/);
  assert.match(js, /textContent/);
  assert.match(js, /storageKey: portal\.STORAGE_KEY/);
  assert.match(js, /shouldCreateUser: false/);
  assert.match(js, /createElementNS/);
  assert.equal(js.includes("client_list_monthly_reports"), true);
  assert.equal(js.includes("backup_restore_drills"), true);
  assert.equal(js.includes("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at"), true);
  assert.equal(js.includes("restoreDrillView"), true);
  assert.equal(js.includes("billing.entitlementsUrl"), true);
  assert.equal(js.includes("client_billing_entitlements"), false);
  assert.equal(js.includes("stripe.com"), false);
  assert.equal(js.includes("staff_"), false);
  assert.equal(js.includes("sb.auth.signOut()"), false);
  assert.equal((js.match(/sb\.auth\.signOut\(\{ scope: "local" \}\)/g) || []).length, 3);
});
