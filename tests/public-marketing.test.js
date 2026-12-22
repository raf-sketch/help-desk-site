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
  assert.match(html, /id="bundle-complete"[\s\S]*\$379/);
  assert.match(html, /id="bundle-pro"[\s\S]*\$599/);
  assert.match(html, /id="bundle-premium"[\s\S]*\$799/);
  assert.match(html, /Save \$78\/month \(\$936\/year\)/);
  assert.match(html, /Save \$108\/month \(\$1,296\/year\)/);
});

test("homepage distinguishes Live Now capabilities from Phase 2 rollout", () => {
  assert.match(html, /<h3>Live Now<\/h3>/);
  assert.match(html, /<h3>Rolling Out in Phase 2<\/h3>/);
  assert.match(html, /These items are not live today/);
  assert.match(html, /Automated Playwright customer journey testing/);
  assert.match(html, /Read-only Client Health Dashboard/);
  assert.match(html, /class="tag live">Live Now/);
  assert.match(html, /class="tag soon">Phase 2/);
  assert.match(html, /Independent Sydney backups are excluded/);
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
});
