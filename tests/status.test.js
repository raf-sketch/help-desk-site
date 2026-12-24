const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const statusPage = require("../status/status-helpers.js");

const root = path.join(__dirname, "..");

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("public status helpers parse overall status, uptime, components and incidents", () => {
  const view = statusPage.parsePublicStatus({
    status: "degraded",
    summary: { uptime_24h_pct: 99.91 },
    components: [{ name: "Help desk", status: "operational" }, { name: "<img src=x>", status: "down" }],
    incidents: [{ title: "API latency", status: "investigating", started_at: "2026-12-23T01:00:00.000Z" }]
  });
  assert.equal(view.overallLabel, "Degraded");
  assert.equal(view.uptime24h, "99.91%");
  assert.equal(statusPage.parsePublicStatus({ status: "operational", uptime_24h_pct: 98.5 }).uptime24h, "98.50%");
  assert.equal(view.components[1].name, "<img src=x>");
  assert.equal(view.incidents[0].title, "API latency");
  assert.equal(statusPage.parsePublicStatus({
    status: "degraded",
    incidents: [{ title: "API latency", severity: "major", status: "investigating" }],
    maintenance_windows: { count: 1, windows: [{ title: "Database upgrade", starts_at: "2026-12-24T01:00:00.000Z" }] }
  }).maintenanceWindows[0].title, "Database upgrade");
  assert.equal(statusPage.parsePublicStatus({
    status: "operational",
    maintenance_windows: [{ title: "Legacy window", starts_at: "2026-12-24T01:00:00.000Z" }]
  }).maintenanceWindows[0].title, "Legacy window");
  assert.equal(statusPage.parsePublicStatus({ status: "operational", incidents: [] }).incidents.length, 0);
  assert.equal(statusPage.publicStatusUrl(statusPage.SB_URL), "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-status");
  assert.equal(statusPage.fallbackState("missing").title.includes("not available"), true);
  assert.deepEqual(statusPage.summaryCounts(statusPage.parsePublicStatus({
    status: "degraded",
    components: [{ name: "Help desk", status: "operational" }, { name: "API", status: "down" }],
    incidents: [{ title: "API latency", status: "investigating" }],
    maintenance_windows: [{ title: "Database upgrade" }]
  })), {
    overall: "degraded",
    overallLabel: "Degraded",
    components: 2,
    operational: 1,
    degraded: 0,
    outage: 1,
    incidents: 1,
    maintenance: 1
  });
});

test("status page uses strict CSP, cache-bust hashes and no unsafe HTML sinks", () => {
  const html = read("status/index.html");
  const js = read("status/status.js");
  const helpers = read("status/status-helpers.js");
  assert.match(html, /script-src 'self'/);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
  assert.equal(/\sonclick=|\sonchange=/i.test(html), false);
  assert.match(html, new RegExp("status\\.css\\?v=" + hash10("status/status.css")));
  assert.match(html, new RegExp("status-helpers\\.js\\?v=" + hash10("status/status-helpers.js")));
  assert.match(html, new RegExp("status\\.js\\?v=" + hash10("status/status.js")));
  ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval("].forEach((sink) => {
    assert.equal(js.includes(sink), false, sink);
    assert.equal(helpers.includes(sink), false, sink);
    assert.equal(html.includes(sink), false, sink);
  });
  assert.equal(/[—–]/.test(html + js + helpers), false);
  assert.match(js, /apikey: SB_ANON/);
  assert.match(js, /No active incidents/);
});
