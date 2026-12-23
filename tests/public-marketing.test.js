const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const homeJs = fs.readFileSync(path.join(root, "assets/public-home.js"), "utf8");

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

test("homepage uses the v3 positioning headline and AUD price anchor", () => {
  assert.match(html, /<h1 id="hero-title">Your website\. Protected, maintained and working for you\.<\/h1>/);
  assert.match(html, /From \$79 per month \(AUD ex\. GST\)/);
  assert.match(html, /Get Your Free Website Health Check/);
  assert.match(html, /View Plans &amp; Pricing/);
});

test("homepage lists Arke Help tiers and Arke Complete bundles in AUD ex. GST", () => {
  assert.match(html, /id="plan-essential"[\s\S]*\$79/);
  assert.match(html, /id="plan-business"[\s\S]*\$199/);
  assert.match(html, /Recommended \/ Most popular/);
  assert.match(html, /id="plan-growth"[\s\S]*\$449/);
  assert.match(html, /id="plan-enterprise"[\s\S]*From \$999/);
  assert.match(html, /id="bundle-complete"[\s\S]*\$399/);
  assert.match(html, /id="bundle-pro"[\s\S]*\$649/);
  assert.match(html, /id="bundle-premium"[\s\S]*\$849/);
  assert.match(html, /starting at <strong>\$399\/month ex\. GST<\/strong> \(save \$58\/month, \$696\/year\)/);
  assert.match(html, /Save \$58\/month \(\$696\/year\)/);
  assert.match(html, /1 to 3 static pages weekly/);
  assert.match(html, /drawn from your included 30 minutes/);
  assert.match(html, /60 minutes monthly engineering, 1-month rollover, with your total balance capped at 90 minutes/);
  assert.match(html, /every 4 hours on up to 3 journeys/);
  assert.match(html, /Hourly journey testing available as an add-on for \+\$99\/month/);
  assert.match(html, /\$999\/month is the entry price for low-complexity Enterprise sites/);
  assert.match(html, /\$1,499 to \$2,499\/month/);
  assert.match(html, /Enterprise clients only, custom scoped, from \$999\/month per service \(or \$1,500\/month for multi-site retainers\)/);
  assert.match(html, /No rollover on Essential or Business\. Growth allows 1-month rollover, with your total balance capped at 90 minutes\. Enterprise allows 1-month rollover capped at 2x the monthly allowance \(6 hours\)\./);
  assert.equal(html.includes("$379"), false);
  assert.equal(html.includes("$499/month"), false);
  assert.equal(html.includes("$1,296"), false);
});

test("homepage distinguishes Live Now capabilities from coming soon items", () => {
  assert.match(html, /<h3>Live Now<\/h3>/);
  assert.match(html, /<h3>Coming soon<\/h3>/);
  assert.match(html, /These items are not live today/);
  assert.match(html, /Automated Playwright customer journey testing/);
  assert.match(html, /Read-only Client Health Dashboard/);
  assert.match(html, /class="tag live">Live Now/);
  assert.match(html, /class="tag soon">Coming soon/);
  assert.match(html, /Independent Sydney backups are excluded/);
  assert.equal(/Phase [123]/.test(html), false);
  assert.equal(html.includes("Rolling Out"), false);
});

test("homepage links Client Portal, status and the live health check scanner", () => {
  assert.match(html, /href="\/portal\/">Client Portal/);
  assert.match(html, /href="\/status\/">Status/);
  assert.match(html, /href="\/health-check\/">Get Your Free Website Health Check/);
  assert.match(html, /href="\/health-check\/">Health check/);
  assert.equal(html.includes('href="#health-check"'), false);
  assert.equal(html.includes('href="/#health-check"'), false);
});

test("homepage keeps the support form, chat widget and contact anchor", () => {
  assert.match(html, /id="contact">Contact us/);
  assert.match(html, /id="cform"/);
  assert.match(html, /id="chat-btn"/);
  assert.match(html, /id="hform"/);
  assert.match(html, /Request Free Health Check/);
});

test("homepage scripts stay external, cache-busted and free of unsafe HTML sinks", () => {
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
  assert.match(html, new RegExp("/assets/public-home\\.js\\?v=" + hash10("assets/public-home.js") + "\" defer"));
  assert.match(html, new RegExp("/assets/ticket-attachments\\.js\\?v=" + hash10("assets/ticket-attachments.js")));
  assert.match(html, new RegExp("/assets/healthcare-privacy\\.js\\?v=" + hash10("assets/healthcare-privacy.js")));
  ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval("].forEach((sink) => {
    assert.equal(homeJs.includes(sink), false, sink);
    assert.equal(html.includes(sink), false, sink);
  });
});

test("privacy and admin routes remain present", () => {
  assert.equal(fs.existsSync(path.join(root, "privacy/index.html")), true);
  assert.equal(fs.existsSync(path.join(root, "admin/index.html")), true);
  assert.equal(fs.existsSync(path.join(root, "faq/index.html")), true);
  assert.equal(fs.existsSync(path.join(root, "status/index.html")), true);
});

test("public pages keep Client Portal links and no Phase badges", () => {
  ["index.html", "faq/index.html", "privacy/index.html", "health-check/index.html", "status/index.html"].forEach((file) => {
    const page = fs.readFileSync(path.join(root, file), "utf8");
    assert.match(page, /href="\/portal\/"/);
    assert.equal(/Phase [123]/.test(page), false, file);
    assert.equal(/[—–]/.test(page), false, file);
    assert.equal(page.includes("Optimal DX"), false, file);
  });
});
