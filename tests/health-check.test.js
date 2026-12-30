const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const hc = require("../health-check/health-check.js");
const pdf = require("../health-check/health-check-pdf.js");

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

function category(status, score, maxScore, summary, details) {
  return { status, score, max_score: maxScore, summary, details };
}

const healthyPayload = {
  ok: true,
  url: "healthy.example",
  normalized_url: "https://healthy.example/",
  final_url: "https://healthy.example/",
  checked_at: "2026-12-22T22:00:00.000Z",
  duration_ms: 840,
  cached: false,
  overall: {
    score: 95,
    max_score: 100,
    band: "Excellent",
    status: "pass",
    summary: "Provisional health check score 95/100 (Excellent). This is a public snapshot, not the monthly Website Health Score."
  },
  categories: {
    availability: category("pass", 25, 25, "The homepage responded with HTTP 200.", { reachable: true, http_status: 200, redirect_hops: 0 }),
    speed: category("pass", 15, 15, "Homepage response completed in 380 ms.", { ttfb_ms: 120, total_ms: 380 }),
    ssl: category("pass", 20, 20, "HTTPS is reachable and the certificate has 92 days remaining.", { https_reachable: true, days_remaining: 92 }),
    dns_email: category("pass", 15, 15, "DNS and email authentication records look healthy.", {
      a: ["1.1.1.1"],
      aaaa: [],
      mx: ["10 mail.healthy.example"],
      spf: { present: true, policy: "pass", record: "v=spf1 -all" },
      dmarc: { present: true, policy: "reject", record: "v=DMARC1; p=reject" }
    }),
    broken_links: category("warn", 10, 15, "Sampled 10 homepage links and found 1 broken.", { sampled: 10, broken: 1 }),
    mobile: category("pass", 10, 10, "The homepage includes a mobile viewport tag with width=device-width.", { viewport_present: true, device_width: true })
  },
  recommendation: {
    plan: "Essential",
    plan_id: "essential",
    price_aud_ex_gst: 79,
    price_label: "Essential $79 AUD ex. GST",
    reason: "This looks like a brochure or marketing website that mainly needs uptime, SSL, DNS, and email authentication cover."
  },
  cta: {
    consultation_minutes: 15,
    complimentary: true,
    heading: "Book a complimentary 15-minute consultation",
    booking_path: "/#health-check"
  },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

const degradedPayload = {
  ok: true,
  url: "https://issues.example/",
  normalized_url: "https://issues.example/",
  final_url: "https://issues.example/",
  checked_at: "2026-12-22T22:05:00.000Z",
  duration_ms: 2100,
  cached: false,
  overall: {
    score: 64,
    max_score: 100,
    band: "Action Required",
    status: "fail",
    summary: "Provisional health check score 64/100 (Action Required). This is a public snapshot, not the monthly Website Health Score."
  },
  categories: {
    availability: category("pass", 25, 25, "The homepage responded with HTTP 200.", { reachable: true, http_status: 200, redirect_hops: 1 }),
    speed: category("warn", 8, 15, "Homepage response completed in 2400 ms.", { ttfb_ms: 900, total_ms: 2400 }),
    ssl: category("fail", 8, 20, "The TLS certificate expires in 9 days.", { https_reachable: true, days_remaining: 9 }),
    dns_email: category("fail", 5, 15, "DNS and email authentication need attention: SPF missing, DMARC missing.", {
      a: ["1.1.1.1"],
      aaaa: [],
      mx: [],
      spf: { present: false, policy: "missing", record: null },
      dmarc: { present: false, policy: "missing", record: null }
    }),
    broken_links: category("warn", 10, 15, "Sampled 12 homepage links and found 1 broken.", { sampled: 12, broken: 1 }),
    mobile: category("warn", 8, 10, "A viewport tag is present, but it does not set width=device-width.", { viewport_present: true, device_width: false })
  },
  recommendation: {
    plan: "Business",
    plan_id: "business",
    price_aud_ex_gst: 199,
    price_label: "Business $199 AUD ex. GST",
    reason: "This looks like a lead-generation or service website where downtime, email authentication, or broken pages would cost enquiries."
  },
  cta: {
    consultation_minutes: 15,
    complimentary: true,
    heading: "Book a complimentary 15-minute consultation",
    booking_path: "/#health-check"
  },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

const downPayload = {
  ok: true,
  url: "https://down.example/",
  normalized_url: "https://down.example/",
  final_url: "https://down.example/",
  checked_at: "2026-12-22T22:10:00.000Z",
  duration_ms: 4000,
  cached: false,
  overall: {
    score: 25,
    max_score: 100,
    band: "Action Required",
    status: "fail",
    summary: "Provisional health check score 25/100 (Action Required). A critical availability or certificate issue capped the score."
  },
  categories: {
    availability: category("fail", 0, 25, "The website did not respond over HTTPS within the check window.", { reachable: false, http_status: null, redirect_hops: 0 }),
    speed: category("unknown", 0, 15, "Load speed could not be measured.", { ttfb_ms: null, total_ms: null }),
    ssl: category("fail", 0, 20, "HTTPS was not reachable for this host.", { https_reachable: false, days_remaining: null }),
    dns_email: category("pass", 15, 15, "DNS and email authentication records look healthy.", {
      a: ["1.1.1.1"],
      aaaa: [],
      mx: ["10 mail.down.example"],
      spf: { present: true, policy: "pass", record: "v=spf1 -all" },
      dmarc: { present: true, policy: "quarantine", record: "v=DMARC1; p=quarantine" }
    }),
    broken_links: category("unknown", 0, 15, "Broken-link sampling needs a readable homepage.", { sampled: 0, broken: 0 }),
    mobile: category("unknown", 0, 10, "Mobile usability could not be checked without homepage HTML.", { viewport_present: false, device_width: false })
  },
  recommendation: {
    plan: "Business",
    plan_id: "business",
    price_aud_ex_gst: 199,
    price_label: "Business $199 AUD ex. GST",
    reason: "This looks like a lead-generation or service website where downtime, email authentication, or broken pages would cost enquiries."
  },
  cta: {
    consultation_minutes: 15,
    complimentary: true,
    heading: "Book a complimentary 15-minute consultation",
    booking_path: "/#health-check"
  },
  disclaimer: "This is a lightweight public snapshot, not a full Website Health Score. Deeper authenticated checks run only with written domain-owner authorisation."
};

test("validateUrl accepts HTTPS addresses and adds https when the scheme is missing", () => {
  assert.equal(hc.validateUrl("https://example.com/path").ok, true);
  assert.equal(hc.validateUrl("example.com").url, "https://example.com/");
  assert.equal(hc.validateUrl("https://example.com").url, "https://example.com/");
});

test("validateUrl rejects http, empty, javascript, data and credentialed addresses", () => {
  assert.equal(hc.validateUrl("").ok, false);
  assert.equal(hc.validateUrl("http://example.com").ok, false);
  assert.equal(hc.validateUrl("javascript:alert(1)").ok, false);
  assert.equal(hc.validateUrl("data:text/html,hi").ok, false);
  assert.equal(hc.validateUrl("https://user:pass@example.com").ok, false);
  assert.match(hc.validateUrl("http://example.com").error, /HTTPS/);
});

test("normalizeResult reads the Backend PR #22 healthy nested payload", () => {
  const view = hc.normalizeResult(healthyPayload);
  assert.equal(view.overall.score, 95);
  assert.equal(view.overall.band, "Excellent");
  assert.equal(view.overall.status, "pass");
  assert.match(view.overall.summary, /95\/100/);
  assert.equal(view.categories.availability.details.http_status, 200);
  assert.equal(view.categories.speed.details.total_ms, 380);
  assert.equal(view.categories.ssl.details.days_remaining, 92);
  assert.equal(view.categories.dns_email.details.spf.present, true);
  assert.equal(view.categories.dns_email.details.dmarc.present, true);
  assert.equal(view.categories.broken_links.details.broken, 1);
  assert.equal(view.categories.mobile.status, "pass");
  assert.equal(view.recommendation.key, "essential");
  assert.equal(view.cta.bookingPath, "/#health-check");
  assert.equal(view.cta.bookingHref, "/?domain=healthy.example&package=essential#health-check");
  assert.equal(view.cta.context, "Checked domain: healthy.example. Recommended package: Essential.");
  assert.equal(hc.checkCards(view).length, 6);
  assert.notEqual(view.overall.summary, "This public snapshot looks healthy.");
});

test("normalizeResult reads the degraded Action Required payload with SSL and DNS failures", () => {
  const view = hc.normalizeResult(degradedPayload);
  assert.equal(view.overall.score, 64);
  assert.equal(view.overall.band, "Action Required");
  assert.equal(view.categories.ssl.status, "fail");
  assert.equal(view.categories.dns_email.status, "fail");
  assert.equal(view.categories.dns_email.details.spf.present, false);
  assert.equal(view.recommendation.key, "business");
  assert.match(view.recommendation.priceLabel, /all-inclusive/);
});

test("normalizeResult reads the down payload capped at 25", () => {
  const view = hc.normalizeResult(downPayload);
  assert.equal(view.overall.score, 25);
  assert.equal(view.overall.band, "Action Required");
  assert.equal(view.categories.availability.status, "fail");
  assert.equal(view.categories.ssl.status, "fail");
  assert.match(view.overall.summary, /capped the score/);
});

test("plan prices stay on the published all-inclusive AUD table", () => {
  assert.equal(hc.planInfo("essential").price, "A$87");
  assert.equal(hc.planInfo("business").price, "A$219");
  assert.equal(hc.planInfo("growth").price, "A$494");
  assert.equal(hc.planInfo("enterprise").price, "from A$1,099");
  assert.equal(hc.planKey("Enterprise from A$1,099"), "enterprise");
});

test("classifyFailure maps 429, blocked_url, invalid URLs, timeouts and network errors", () => {
  assert.equal(hc.classifyFailure(429, { error: "rate_limited" }).kind, "rate_limited");
  assert.match(hc.classifyFailure(429, {}).message, /Too many checks/);
  assert.equal(hc.classifyFailure(400, { error: "blocked_url" }).kind, "blocked_host");
  assert.equal(hc.classifyFailure(400, { error: "invalid_url" }).kind, "invalid_url");
  assert.equal(hc.classifyFailure(400, { message: "private host blocked" }).kind, "blocked_host");
  const timeout = new Error("The operation was aborted");
  timeout.name = "AbortError";
  assert.equal(hc.classifyFailure(0, null, timeout).kind, "timeout");
  assert.equal(hc.classifyFailure(0, null, new Error("Failed to fetch")).kind, "network");
});

test("classifyFailure maps 403 turnstile failures and missing tokens stay local", () => {
  assert.equal(hc.classifyFailure(403, { error: "turnstile" }).kind, "turnstile");
  assert.match(hc.classifyFailure(403, { error: "turnstile" }).message, /verification check failed/);
  assert.equal(hc.classifyFailure(403, {}).kind, "turnstile");
  assert.match(hc.ERRORS.missing_turnstile, /complete the verification check/);
  assert.equal(hc.TURNSTILE_SITEKEY, "0x4AAAAAAFZpcIJ9aiQbkdvD");
  assert.equal(hc.TURNSTILE_SLOT, "ts-health-check");
  assert.equal(hc.readTurnstileToken(null), "");
});

test("health check page uses strict CSP, Turnstile origins, no inline scripts, HTTPS help text and matching cache-bust hashes", () => {
  const html = read("health-check/index.html");
  const home = read("index.html");
  const homeJs = read("assets/public-home.js");
  const csp = cspContent(html);
  const scriptSrc = (csp.match(/script-src[^;]*/i) || [""])[0];
  assert.match(csp, /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-src https:\/\/challenges\.cloudflare\.com/);
  assert.equal(scriptSrc.includes("'unsafe-inline'"), false);
  assert.equal(scriptSrc.includes("'unsafe-eval'"), false);
  assert.equal(csp.includes("unsafe-inline"), false);
  assert.equal(csp.includes("unsafe-eval"), false);
  assert.match(csp, /connect-src 'self' https:\/\/challenges\.cloudflare\.com https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co/);
  assert.match(csp, /style-src 'self'/);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
  assert.equal(/\sstyle\s*=/.test(html), false);
  assert.match(html, /https:\/\//);
  assert.match(html, /Bare domains are checked as https/);
  assert.match(html, /id="ts-health-check"/);
  assert.match(html, /class="ts-slot"/);
  assert.match(html, /https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit/);
  assert.match(home, /https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?render=explicit/);
  assert.match(homeJs, /0x4AAAAAAFZpcIJ9aiQbkdvD/);
  assert.match(html, new RegExp("health-check\\.css\\?v=" + hash10("health-check/health-check.css")));
  assert.match(html, new RegExp("health-check-pdf\\.js\\?v=" + hash10("health-check/health-check-pdf.js")));
  assert.match(html, new RegExp("health-check-lead\\.js\\?v=" + hash10("health-check/health-check-lead.js")));
  assert.match(html, new RegExp("health-check\\.js\\?v=" + hash10("health-check/health-check.js")));
  assert.match(html, new RegExp("/assets/arke\\.css\\?v=" + hash10("assets/arke.css")));
  assert.match(html, /id="hc-booking"/);
  assert.match(html, /Book a 15-minute consultation/);
  assert.match(html, /Check your website health in 15 seconds/);
});

test("health check sources avoid unsafe HTML sinks and keep the consultation intake path", () => {
  const files = ["health-check/index.html", "health-check/health-check.js", "health-check/health-check-pdf.js", "health-check/health-check-lead.js", "health-check/health-check.css"];
  files.forEach((rel) => {
    const text = read(rel);
    assert.equal(/\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write|\beval\(|javascript:/i.test(text), false, rel);
  });
  const js = read("health-check/health-check.js");
  const pdfJs = read("health-check/health-check-pdf.js");
  assert.match(js, /function el\(/);
  assert.match(js, /textContent/);
  assert.match(js, /categories/);
  assert.match(js, /https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co\/functions\/v1\/public-website-health-check/);
  assert.match(js, /turnstile_token/);
  assert.match(js, /0x4AAAAAAFZpcIJ9aiQbkdvD/);
  assert.match(js, /turnstile\.reset/);
  assert.match(js, /Download 1-Page PDF Report/);
  assert.match(pdfJs, /%PDF-1.4/);
  assert.match(pdfJs, /Blob/);
  assert.equal(js.includes("secret"), false);
  assert.equal(/cdn\.|calendly|cal\.com|unpkg|jsdelivr/i.test(js + pdfJs), false);
  assert.equal(/[—–]/.test(js), false);
  assert.equal(/[—–]/.test(pdfJs), false);
  assert.equal(/[—–]/.test(read("health-check/health-check-lead.js")), false);
  assert.equal(/[—–]/.test(read("health-check/index.html")), false);
  assert.equal(hc.CONSULT_HREF, "/#contact");
  assert.equal(hc.API_URL, "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/public-website-health-check");
});

test("bookingHref carries a sanitised domain and recommended package without unsafe characters", () => {
  const view = hc.normalizeResult(healthyPayload);
  assert.equal(hc.bookingHref(view), "/?domain=healthy.example&package=essential#health-check");
  assert.equal(hc.bookingContext(view), "Checked domain: healthy.example. Recommended package: Essential.");
  const unsafe = hc.normalizeResult({
    ...healthyPayload,
    normalized_url: "https://healthy.example/<script>",
    recommendation: { plan: "Essential", plan_id: "essential<script>" },
    cta: { booking_path: "https://evil.example/#contact" }
  });
  assert.equal(unsafe.cta.bookingPath, "/#contact");
  assert.match(unsafe.cta.bookingHref, /^\/\?domain=healthy\.example&package=essential#contact$/);
  assert.equal(unsafe.cta.bookingHref.includes("<"), false);
  assert.equal(unsafe.cta.bookingHref.includes("javascript:"), false);
  const degraded = hc.normalizeResult(degradedPayload);
  assert.equal(degraded.cta.bookingHref, "/?domain=issues.example&package=business#health-check");
});

test("PDF snapshot uses a PDF 1.4 header, EOF trailer and sanitised text escaping", () => {
  const view = hc.normalizeResult(healthyPayload);
  const out = pdf.buildPdf(view);
  assert.equal(out.startsWith("%PDF-1.4"), true);
  assert.equal(out.trim().endsWith("%%EOF"), true);
  assert.match(out, /\/Type \/Catalog/);
  assert.match(out, /\/Count 1/);
  assert.equal(/[^\x00-\x7F]/.test(out), false);
  assert.equal(pdf.fileName(view), "arke-help-health-check-healthy.example.pdf");
  assert.equal(pdf.escapePdfText("a(b)c\\d"), "a\\(b\\)c\\\\d");
  assert.equal(pdf.escapePdfText("line\nbreak"), "line break");
  assert.equal(pdf.escapePdfText("score 95/100"), "score 95/100");
  const nasty = pdf.buildPdf({
    ...view,
    url: "https://healthy.example/path(with)\\parens",
    overall: { ...view.overall, summary: "Score (95) \\ review" }
  });
  assert.equal(nasty.includes("(Score \\(95\\) \\\\ review)"), true);
  assert.equal(nasty.includes("%PDF-1.4"), true);
  const snapshot = pdf.snapshotFromView(view);
  assert.equal(snapshot.domain, "healthy.example");
  assert.equal(snapshot.scoreLabel, "95 / 100");
  assert.equal(snapshot.packageName, "Essential");
  assert.equal(snapshot.pillars.length, 6);
  assert.match(out, /healthy\.example/);
  assert.match(out, /Essential/);
  const start = Number((out.match(/startxref\n(\d+)/) || [])[1]);
  assert.equal(out.slice(start, start + 4), "xref");
});

test("package scripts keep portal tests and include the health check files", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.match(pkg.scripts.test, /tests\/portal-helpers\.test\.js/);
  assert.match(pkg.scripts.test, /tests\/portal-assets\.test\.js/);
  assert.match(pkg.scripts.test, /tests\/health-check\.test\.js/);
  assert.match(pkg.scripts.test, /tests\/batch2-helpers\.test\.js/);
  const config = read("playwright.config.js");
  assert.match(config, /portal\.spec\.js/);
  assert.match(config, /health-check\.spec\.js/);
});
