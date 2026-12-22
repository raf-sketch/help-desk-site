const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const hc = require("../health-check/health-check.js");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

function cspContent(html) {
  const match = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
  assert.ok(match, "missing Content-Security-Policy meta tag");
  return match[1];
}

const healthyPayload = {
  url: "https://healthy.example/",
  availability: { ok: true, http_status: 200 },
  speed: { ok: true, load_ms: 420 },
  ssl: { ok: true, status: "valid", days_remaining: 80, expires_at: "2027-03-12" },
  dns: { ok: true, spf: true, dmarc: true },
  broken_links: { ok: true, checked: 16, broken: 0 },
  mobile: { ok: true, usable: true },
  summary: { status: "healthy", headline: "This public snapshot looks healthy." },
  recommendation: { plan: "essential", reason: "Ongoing monitoring is a practical next step." }
};

const issuesPayload = {
  url: "https://issues.example/",
  availability: { ok: true, http_status: 200 },
  speed: { ok: false, load_ms: 4800 },
  ssl: { ok: false, status: "expiring", days_remaining: 9 },
  dns: { ok: false, spf: true, dmarc: false },
  broken_links: { ok: false, checked: 18, broken: 3 },
  mobile: { ok: false, usable: false, detail: "The homepage is missing a mobile viewport." },
  recommendation: { plan: "growth", reason: "Several public checks need follow-up." }
};

test("validateUrl accepts public http and https addresses and adds https when the scheme is missing", () => {
  assert.equal(hc.validateUrl("https://example.com/path").ok, true);
  assert.equal(hc.validateUrl("http://example.com").url, "http://example.com/");
  assert.equal(hc.validateUrl("example.com").url, "https://example.com/");
});

test("validateUrl rejects empty, javascript, data and credentialed addresses", () => {
  assert.equal(hc.validateUrl("").ok, false);
  assert.equal(hc.validateUrl("javascript:alert(1)").ok, false);
  assert.equal(hc.validateUrl("data:text/html,hi").ok, false);
  assert.equal(hc.validateUrl("https://user:pass@example.com").ok, false);
  assert.match(hc.validateUrl("not a url").error, /public website address/);
});

test("normalizeResult maps a healthy payload onto the six public checks and Essential", () => {
  const view = hc.normalizeResult(healthyPayload);
  assert.equal(view.status, "healthy");
  assert.equal(view.availability.httpStatus, 200);
  assert.equal(view.speed.loadMs, 420);
  assert.equal(view.ssl.daysRemaining, 80);
  assert.equal(view.dns.spf, true);
  assert.equal(view.dns.dmarc, true);
  assert.equal(view.brokenLinks.broken, 0);
  assert.equal(view.mobile.ok, true);
  assert.equal(view.recommendation.key, "essential");
  assert.equal(view.recommendation.price, "$79");
  assert.equal(hc.checkCards(view).length, 6);
});

test("normalizeResult maps issues and the recommended Growth plan", () => {
  const view = hc.normalizeResult(issuesPayload);
  assert.equal(view.status, "action");
  assert.equal(view.issueCount, 5);
  assert.equal(view.recommendation.key, "growth");
  assert.equal(view.recommendation.price, "$449");
  assert.match(view.recommendation.priceLabel, /AUD ex\. GST/);
});

test("plan prices stay on the published AUD ex. GST table", () => {
  assert.equal(hc.planInfo("essential").price, "$79");
  assert.equal(hc.planInfo("business").price, "$199");
  assert.equal(hc.planInfo("growth").price, "$449");
  assert.equal(hc.planInfo("enterprise").price, "from $999");
  assert.equal(hc.planKey("Enterprise from $999"), "enterprise");
});

test("classifyFailure maps 429, blocked hosts, invalid URLs, timeouts and network errors", () => {
  assert.equal(hc.classifyFailure(429, { error: "rate_limited" }).kind, "rate_limited");
  assert.match(hc.classifyFailure(429, {}).message, /Too many checks/);
  assert.equal(hc.classifyFailure(400, { error: "blocked_host" }).kind, "blocked_host");
  assert.equal(hc.classifyFailure(400, { error: "invalid_url" }).kind, "invalid_url");
  assert.equal(hc.classifyFailure(400, { message: "private host blocked" }).kind, "blocked_host");
  const timeout = new Error("The operation was aborted");
  timeout.name = "AbortError";
  assert.equal(hc.classifyFailure(0, null, timeout).kind, "timeout");
  assert.equal(hc.classifyFailure(0, null, new Error("Failed to fetch")).kind, "network");
});

test("health check page uses strict CSP, no inline scripts, and matching cache-bust hashes", () => {
  const html = read("health-check/index.html");
  const csp = cspContent(html);
  assert.match(csp, /script-src 'self'/);
  assert.equal(csp.includes("unsafe-inline"), false);
  assert.equal(csp.includes("unsafe-eval"), false);
  assert.match(csp, /connect-src 'self' https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co/);
  assert.match(csp, /style-src 'self'/);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
  assert.equal(/\sstyle\s*=/.test(html), false);
  assert.match(html, new RegExp("health-check\\.css\\?v=" + hash10("health-check/health-check.css")));
  assert.match(html, new RegExp("health-check\\.js\\?v=" + hash10("health-check/health-check.js")));
  assert.match(html, new RegExp("/assets/arke\\.css\\?v=" + hash10("assets/arke.css")));
  assert.match(html, /Check your website health in 15 seconds/);
});

test("health check sources avoid unsafe HTML sinks and keep the consultation intake path", () => {
  const files = ["health-check/index.html", "health-check/health-check.js", "health-check/health-check.css"];
  files.forEach((rel) => {
    const text = read(rel);
    assert.equal(/\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write|\beval\(|javascript:/i.test(text), false, rel);
  });
  const js = read("health-check/health-check.js");
  assert.match(js, /function el\(/);
  assert.match(js, /textContent/);
  assert.match(js, /https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co\/functions\/v1\/public-website-health-check/);
  assert.equal(hc.CONSULT_HREF, "/#contact");
  assert.equal(hc.API_URL, "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check");
});

test("package scripts include the health check unit and Playwright files", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.match(pkg.scripts.test, /tests\/health-check\.test\.js/);
  const config = read("playwright.config.js");
  assert.match(config, /health-check\.spec\.js/);
});
