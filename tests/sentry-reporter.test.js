const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sentry = require("../assets/sentry-reporter.js");
const config = require("../assets/sentry-config.js");

const root = path.join(__dirname, "..");
const VALID_DSN = "https://publickey@o0.ingest.us.sentry.io/123456";

function hash10(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex").slice(0, 10);
}

function fakeFetch(store) {
  return function (url, opts) {
    store.push({ url: url, opts: opts });
    return Promise.resolve({ ok: true });
  };
}

test("public config exposes a parseable browser DSN and stays errors-only", () => {
  const parsed = sentry.parseDsn(config.dsn);
  assert.ok(parsed);
  assert.equal(parsed.projectId, "4512631700258816");
  assert.match(parsed.envelopeUrl, /^https:\/\/o4512269809025024\.ingest\.us\.sentry\.io\/api\/4512631700258816\/envelope\//);
  assert.equal(sentry.sendDefaultPii, false);
  assert.equal(sentry.tracesSampleRate, 0);
  assert.equal(sentry.replaysSessionSampleRate, 0);
  assert.equal(sentry.replaysOnErrorSampleRate, 0);
});

test("beforeSend scrubs secrets and user PII across message, exception, breadcrumbs, and request URL", () => {
  const event = {
    message: "Login failed for alex@example.com with Bearer abc.def-123 and token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.aaa.bbb",
    exception: {
      values: [{
        type: "Error",
        value: "key sb_publishable_abc123XYZ and sk_live_secret99 used ghp_abcdEFGH1234",
        stacktrace: {
          frames: [{
            filename: "https://arkehelp.com/admin/?token=super-secret&email=alex@example.com",
            abs_path: "https://arkehelp.com/reset?access_token=aaa&refresh_token=bbb&code=ccc"
          }]
        }
      }]
    },
    request: {
      url: "https://arkehelp.com/admin/?apikey=k1&secret=s1&password=p1&key=k2"
    },
    breadcrumbs: [{
      message: "Authorization Bearer tok_live_zzz sntrys_abc123",
      data: { url: "https://arkehelp.com/cb?token=leak&password=hunter2" }
    }],
    user: {
      id: "staff-1",
      email: "alex@example.com",
      ip_address: "203.0.113.10",
      username: "alex"
    }
  };

  const clean = sentry.beforeSend(event);
  const blob = JSON.stringify(clean);
  assert.equal(clean.user.email, undefined);
  assert.equal(clean.user.ip_address, undefined);
  assert.equal(clean.user.username, undefined);
  assert.equal(clean.user.id, "staff-1");
  assert.equal(blob.includes("alex@example.com"), false);
  assert.equal(blob.includes("abc.def-123"), false);
  assert.equal(blob.includes("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"), false);
  assert.equal(blob.includes("sb_publishable_abc123XYZ"), false);
  assert.equal(blob.includes("sk_live_secret99"), false);
  assert.equal(blob.includes("ghp_abcdEFGH1234"), false);
  assert.equal(blob.includes("sntrys_abc123"), false);
  assert.equal(blob.includes("super-secret"), false);
  assert.equal(blob.includes("hunter2"), false);
  assert.match(clean.message, /\[Filtered\]/);
  assert.match(clean.exception.values[0].value, /\[Filtered\]/);
  assert.match(clean.exception.values[0].stacktrace.frames[0].filename, /token=\[Filtered\]/);
  assert.match(clean.request.url, /password=\[Filtered\]/);
  assert.match(clean.breadcrumbs[0].message, /\[Filtered\]/);
});

test("empty or invalid DSN is a safe no-op", () => {
  const sent = [];
  sentry.resetForTests();
  assert.equal(sentry.init({ dsn: "", allowLocal: true, hostname: "arkehelp.com", fetchImpl: fakeFetch(sent), skipListeners: true }), false);
  assert.equal(sentry.captureException(new Error("boom")), false);
  sentry.resetForTests();
  assert.equal(sentry.init({ dsn: "not-a-dsn", allowLocal: true, hostname: "arkehelp.com", fetchImpl: fakeFetch(sent), skipListeners: true }), false);
  assert.equal(sentry.captureException(new Error("boom")), false);
  sentry.resetForTests();
  assert.equal(sentry.init({ dsn: VALID_DSN, hostname: "127.0.0.1", fetchImpl: fakeFetch(sent), skipListeners: true }), false);
  assert.equal(sentry.captureException(new Error("boom")), false);
  assert.equal(sent.length, 0);
  assert.equal(sentry.isReady(), false);
});

test("noisy browser extension and abort errors are dropped", () => {
  assert.equal(sentry.beforeSend({ message: "ResizeObserver loop limit exceeded" }), null);
  assert.equal(sentry.beforeSend({ exception: { values: [{ type: "AbortError", value: "The operation was aborted" }] } }), null);
  assert.equal(sentry.beforeSend({
    exception: { values: [{ type: "Error", value: "boom", stacktrace: { frames: [{ filename: "chrome-extension://abcd/script.js" }] } }] }
  }), null);
  assert.equal(sentry.beforeSend({
    exception: { values: [{ type: "Error", value: "boom", stacktrace: { frames: [{ filename: "moz-extension://abcd/script.js" }] } }] }
  }), null);
  assert.ok(sentry.beforeSend({ message: "TypeError: cannot read property of null" }));
});

test("rate-limit cap stops sending after the session limit", () => {
  const sent = [];
  sentry.resetForTests();
  assert.equal(sentry.init({
    dsn: VALID_DSN,
    allowLocal: true,
    hostname: "127.0.0.1",
    fetchImpl: fakeFetch(sent),
    skipListeners: true
  }), true);
  for (let i = 0; i < sentry.MAX_EVENTS + 3; i++) {
    sentry.captureException(new Error("loop " + i));
  }
  assert.equal(sent.length, sentry.MAX_EVENTS);
  assert.equal(sentry.sentCount(), sentry.MAX_EVENTS);
  assert.equal(sent[0].opts.keepalive, true);
  assert.equal(sent[0].opts.credentials, "omit");
  sentry.resetForTests();
});

test("updated HTML and JS files keep matching content-hash cache busting", () => {
  const pages = [
    ["admin/index.html", "/assets/sentry-config.js"],
    ["admin/index.html", "/assets/sentry-reporter.js"],
    ["index.html", "/assets/sentry-config.js"],
    ["index.html", "/assets/sentry-reporter.js"],
    ["faq/index.html", "/assets/sentry-config.js"],
    ["faq/index.html", "/assets/sentry-reporter.js"]
  ];
  pages.forEach(([page, href]) => {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const rel = href.replace(/^\//, "");
    assert.match(html, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\?v=" + hash10(rel)));
  });
  const admin = fs.readFileSync(path.join(root, "admin/index.html"), "utf8");
  assert.match(admin, /script-src 'self';/);
  assert.match(admin, /connect-src 'self' https:\/\/otzizwvltiiaaimjnwzd\.supabase\.co wss:\/\/otzizwvltiiaaimjnwzd\.supabase\.co https:\/\/\*\.ingest\.us\.sentry\.io/);
  assert.equal(admin.includes("cdn.jsdelivr.net"), false);
  assert.equal(/browser\.sentry-cdn|js\.sentry-cdn|@sentry\/browser/.test(admin), false);
});
