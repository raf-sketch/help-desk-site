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

test("homepage uses the positioning headline and all-inclusive AUD price anchor", () => {
  assert.match(html, /<h1 id="hero-title">Your website\. Protected, maintained and working for you\.<\/h1>/);
  assert.match(html, /From A\$87 a month\./);
  assert.match(html, /Get Your Free Website Health Check/);
  assert.match(html, /View Plans &amp; Pricing/);
});

test("homepage lists Arke Help tiers and one Arke Complete package", () => {
  assert.match(html, /id="plan-essential"[\s\S]*A\$87/);
  assert.match(html, /id="plan-business"[\s\S]*A\$219/);
  assert.match(html, /Recommended \/ Most popular/);
  assert.match(html, /id="plan-growth"[\s\S]*A\$494/);
  assert.match(html, /id="plan-enterprise"[\s\S]*From A\$1,099/);
  assert.match(html, /id="bundle-complete"[\s\S]*A\$439/);
  assert.equal(html.includes("Complete Pro"), false);
  assert.equal(html.includes("Complete Premium"), false);
  assert.equal(html.includes("AEO Implementation"), false);
  const completeText = "Arke Complete: website care, AI visibility and reputation monitoring in one package. Includes Arke AEO Track, Arke Guardian business protection and Arke Help Business. A$439 a month. Save A$53 a month compared with buying them separately. 3-month minimum. Arke Help onboarding fee waived. Add named people to Guardian for A$39 a month each. Need a bigger plan? <a href=\"https://arke-industries.com/talk-to-us?service=arke-complete\">Talk to us</a>.";
  assert.equal(html.split(completeText).length - 1, 1);
  assert.match(html, /id="bundle-complete"[\s\S]*href="https:\/\/arke-industries.com\/talk-to-us\?service=arke-complete">Talk to us/);
  assert.match(html, /Need all three\? See Arke Complete, A\$439 a month\./);
  assert.match(html, /href="#complete">Need all three\? See Arke Complete, A\$439 a month\./);
  assert.match(html, /href="https:\/\/arke-industries.com\/signup\?service=help&amp;plan=essential">Sign up/);
  assert.match(html, /href="https:\/\/arke-industries.com\/signup\?service=help&amp;plan=business">Sign up/);
  assert.match(html, /href="https:\/\/arke-industries.com\/signup\?service=help&amp;plan=growth">Sign up/);
  assert.match(html, /href="https:\/\/arke-industries.com\/signup\?plan=arke-complete">Sign up/);
  assert.match(html, /href="https:\/\/arke-industries.com\/talk-to-us\?interest=Arke\+Help">Talk to us/);
  assert.match(html, /1 to 3 static pages weekly/);
  assert.match(html, /drawn from your included 30 minutes/);
  assert.match(html, /60 minutes monthly engineering, 1-month rollover, with your total balance capped at 90 minutes/);
  assert.match(html, /every 4 hours on up to 3 journeys/);
  assert.match(html, /Hourly journey testing available as an add-on for A\$109 a month/);
  assert.match(html, /Journey testing add-on: A\$54 a month/);
  assert.match(html, /A\$1,099 a month is the entry price for low-complexity Enterprise sites/);
  assert.match(html, /A\$1,649 to A\$2,749 a month/);
  assert.match(html, /from A\$1,099 a month, or A\$1,650 for several websites/);
  assert.match(html, /After-hours call-out: A\$275 an hour/);
  assert.match(html, /Engineering billed at A\$182 an hour/);
  assert.match(html, /Additional engineering A\$165 an hour/);
  assert.match(html, /Additional engineering A\$154 an hour/);
  assert.match(html, /Additional engineering A\$149 an hour/);
  assert.match(html, /Setup for websites we did not build: A\$274/);
  assert.match(html, /Setup for websites we did not build: A\$384/);
  assert.match(html, /Setup for websites we did not build: from A\$659/);
  assert.match(html, /Setup for websites we did not build: from A\$1,099/);
  assert.match(html, /Prices in Australian dollars, all-inclusive\./);
  assert.match(html, /No rollover on Essential or Business\. Growth allows 1-month rollover, with your total balance capped at 90 minutes\. Enterprise allows 1-month rollover capped at 2x the monthly allowance \(6 hours\)\./);
  assert.equal(html.includes("$79"), false);
  assert.equal(html.includes("$199"), false);
  assert.equal(html.includes("$449"), false);
});

test("homepage shows working features with no Live Now label and marks unfinished items Coming soon", () => {
  assert.equal(html.includes("Live Now"), false);
  assert.equal(html.includes("Parked"), false);
  assert.match(html, /<h3>Coming soon<\/h3>/);
  assert.match(html, /These items are not working today/);
  assert.match(html, /Automated customer journey testing/);
  assert.match(html, /Read-only Client Portal with health scores, journeys and monthly reports/);
  assert.match(html, /class="tag soon">Coming soon/);
  assert.match(html, /Daily backups, stored in Sydney/);
  assert.match(html, /1-minute uptime monitoring <span class="tag soon">Coming soon<\/span>/);
  assert.equal(/Phase [123]/.test(html), false);
  assert.equal(html.includes("Rolling Out"), false);
});

test("homepage no longer marks live monitoring features as Coming soon", () => {
  const liveRows = [
    "Dual-region monitoring",
    "Broken-link detection",
    "Performance score",
    "Customer journey testing",
    "Visual change detection",
    "Client Health Dashboard"
  ];
  liveRows.forEach((label) => {
    const row = html.match(new RegExp("<tr><th scope=\"row\">" + label + "<\\/th>[\\s\\S]*?<\\/tr>"));
    assert.ok(row, label);
    assert.equal(/Coming soon/.test(row[0]), false, label);
    assert.equal(/Live Now/.test(row[0]), false, label);
  });
  assert.match(html, /Automated broken-link detection/);
  assert.match(html, /Monthly performance score/);
  assert.match(html, /Automated contact form testing/);
  assert.match(html, /Automated visual change detection on 1 to 3 static pages weekly/);
  assert.match(html, /Automated customer journey testing every 4 hours on up to 3 journeys/);
  assert.match(html, /Daily backups, stored in Sydney, 25 GB included/);
  assert.equal(html.includes("Automated Playwright customer journey testing for contact forms, bookings, logins and checkouts</li>"), false);
});

test("faq page keeps Arke Help buyer questions and moves client-site FAQs off the main FAQ", () => {
  const faq = fs.readFileSync(path.join(root, "faq/index.html"), "utf8");
  const support = fs.readFileSync(path.join(root, "platform-support/index.html"), "utf8");
  assert.match(faq, /data-faq-group="arke"/);
  assert.match(faq, /<h2>Arke Help<\/h2>/);
  assert.match(faq, /What does Arke Help monitor\?/);
  assert.match(faq, /How do alerts and tickets work\?/);
  assert.match(faq, /Are customer journeys, visual diffs and monthly reports included\?/);
  assert.match(faq, /How does onboarding work\?/);
  assert.match(faq, /How quickly do you respond\?/);
  assert.match(faq, /How do you handle security and data\?/);
  assert.match(faq, /How do pricing and plans work\?/);
  assert.match(faq, /Plans start at A\$87 a month/);
  assert.equal(faq.includes("Aliquot"), false);
  assert.equal(faq.includes("Precisely Skin"), false);
  assert.equal(faq.includes("Bloodwork Studio"), false);
  assert.match(support, /<h2>Aliquot<\/h2>/);
  assert.match(support, /<h2>Precisely Skin<\/h2>/);
  assert.match(support, /<h2>Bloodwork Studio<\/h2>/);
  assert.match(support, /noindex/);
  assert.equal(html.includes("/platform-support"), false);
  assert.equal(faq.includes("/platform-support"), false);
  assert.equal(/[—–]/.test(faq), false);
  assert.equal(faq.includes("Optimal DX"), false);
});

test("homepage links Client login, status and the live health check scanner", () => {
  assert.match(html, /href="https:\/\/arke-industries.com\/portal">Client login/);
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
  assert.match(html, /<option>Business owner<\/option>/);
  assert.match(html, /<option>Website manager<\/option>/);
  assert.match(html, /<option>Agency<\/option>/);
  assert.match(html, /<option>Website down<\/option>/);
  assert.match(html, /<option>Change request<\/option>/);
  assert.match(html, /<option>Billing<\/option>/);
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
  assert.equal(fs.existsSync(path.join(root, "platform-support/index.html")), true);
  assert.equal(fs.existsSync(path.join(root, "admin/index.html")), true);
});

test("public pages keep Client login links and no Phase badges", () => {
  ["index.html", "faq/index.html", "privacy/index.html", "health-check/index.html", "status/index.html", "platform-support/index.html"].forEach((file) => {
    const page = fs.readFileSync(path.join(root, file), "utf8");
    assert.match(page, /href="https:\/\/arke-industries.com\/portal">Client login/);
    assert.match(page, /href="https:\/\/arke-industries.com\/signup\?plan=reseller">Become a reseller/);
    assert.equal(page.includes("mailto:hello@arke-industries.com"), false, file);
    assert.equal(/Phase [123]/.test(page), false, file);
    assert.equal(/[—–]/.test(page), false, file);
    assert.equal(page.includes("Optimal DX"), false, file);
    assert.equal(page.includes("Staff sign in"), false, file);
    assert.match(page, /Become a reseller/);
  });
});
