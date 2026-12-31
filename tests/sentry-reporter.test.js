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
      ip: "203.0.113.11",
      username: "alex",
      name: "Alex Example"
    }
  };

  const clean = sentry.beforeSend(event);
  const blob = JSON.stringify(clean);
  assert.equal(clean.user.email, undefined);
  assert.equal(clean.user.ip_address, undefined);
  assert.equal(clean.user.ip, undefined);
  assert.equal(clean.user.username, undefined);
  assert.equal(clean.user.name, undefined);
  assert.equal(clean.user.id, "staff-1");
  assert.equal(blob.includes("Alex Example"), false);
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

test("localhost, 127.0.0.1 and ::1 events are dropped in shouldDrop and beforeSend", () => {
  const localEvents = [
    { message: "TypeError: boom", request: { url: "http://localhost:4173/admin/" } },
    { message: "TypeError: boom", request: { url: "http://127.0.0.1:4173/portal/" } },
    { message: "TypeError: boom", request: { url: "http://[::1]:4173/status/" } },
    {
      message: "TypeError: boom",
      request: { url: "https://arkehelp.com/admin/" },
      exception: { values: [{ type: "TypeError", value: "boom", stacktrace: { frames: [{ filename: "http://localhost:4173/assets/public-home.js", lineno: 12 }] } }] }
    },
    {
      message: "TypeError: boom",
      request: { url: "https://arkehelp.com/" },
      exception: { values: [{ type: "TypeError", value: "boom", stacktrace: { frames: [{ abs_path: "http://127.0.0.1:4173/faq/faq.js", lineno: 4 }] } }] }
    },
    {
      message: "TypeError: boom",
      exception: { values: [{ type: "TypeError", value: "boom", stacktrace: { frames: [{ filename: "http://[::1]/assets/sentry-reporter.js", lineno: 8 }] } }] }
    }
  ];
  localEvents.forEach((event) => {
    assert.equal(sentry.shouldDrop(event), true);
    assert.equal(sentry.beforeSend(event), null);
  });
  const remote = {
    message: "TypeError: cannot read property of null",
    request: { url: "https://arkehelp.com/admin/" },
    exception: {
      values: [{
        type: "TypeError",
        value: "cannot read property of null",
        stacktrace: { frames: [{ filename: "https://arkehelp.com/admin/dashboard.js", lineno: 42, colno: 7 }] }
      }]
    }
  };
  assert.equal(sentry.shouldDrop(remote), false);
  assert.ok(sentry.beforeSend(remote));
});

test("stackless Script error noise is dropped while real stacked errors pass through", () => {
  const stackless = [
    { message: "Script error." },
    { message: "Script error" },
    { exception: { values: [{ type: "Error", value: "Script error." }] } },
    { exception: { values: [{ type: "Error", value: "script error", stacktrace: { frames: [] } }] } },
    {
      message: "Script error.",
      exception: { values: [{ type: "Error", value: "Script error.", stacktrace: { frames: [{ filename: "", lineno: 0 }] } }] }
    },
    {
      message: "Script error.",
      exception: { values: [{ type: "Error", value: "Script error.", stacktrace: { frames: [{ filename: "<anonymous>", lineno: 0 }] } }] }
    }
  ];
  stackless.forEach((event) => {
    assert.equal(sentry.shouldDrop(event), true);
    assert.equal(sentry.beforeSend(event), null);
  });

  const stacked = {
    message: "Script error.",
    request: { url: "https://arkehelp.com/" },
    exception: {
      values: [{
        type: "Error",
        value: "Script error.",
        stacktrace: { frames: [{ filename: "https://arkehelp.com/assets/public-home.js", lineno: 88, colno: 3 }] }
      }]
    }
  };
  assert.equal(sentry.shouldDrop(stacked), false);
  assert.ok(sentry.beforeSend(stacked));

  const realError = {
    message: "TypeError: Failed to fetch",
    request: { url: "https://arkehelp.com/portal/" },
    exception: {
      values: [{
        type: "TypeError",
        value: "Failed to fetch",
        stacktrace: { frames: [{ filename: "https://arkehelp.com/portal/portal.js", lineno: 19, colno: 1 }] }
      }]
    }
  };
  assert.equal(sentry.shouldDrop(realError), false);
  assert.ok(sentry.beforeSend(realError));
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

test("beforeSend scrubs hash fragments and extra secret parameter names", () => {
  const clean = sentry.beforeSend({
    message: "auth callback https://arkehelp.com/admin/#access_token=HASHSECRET&refresh_token=HASHREFRESH",
    request: {
      url: "https://arkehelp.com/admin/?api_key=APIKEYSECRET&auth=AUTHSECRET&sig=SIGSECRET&signature=SIGNATURESECRET&session=SESSIONSECRET"
    },
    user: { id: "staff-2", ip: "198.51.100.20", name: "Casey Example" }
  });
  const blob = JSON.stringify(clean);
  assert.equal(blob.includes("HASHSECRET"), false);
  assert.equal(blob.includes("HASHREFRESH"), false);
  assert.equal(blob.includes("APIKEYSECRET"), false);
  assert.equal(blob.includes("AUTHSECRET"), false);
  assert.equal(blob.includes("SIGSECRET"), false);
  assert.equal(blob.includes("SIGNATURESECRET"), false);
  assert.equal(blob.includes("SESSIONSECRET"), false);
  assert.match(clean.message, /access_token=\[Filtered\]/);
  assert.match(clean.message, /refresh_token=\[Filtered\]/);
  assert.match(clean.request.url, /api_key=\[Filtered\]/);
  assert.match(clean.request.url, /auth=\[Filtered\]/);
  assert.match(clean.request.url, /sig=\[Filtered\]/);
  assert.match(clean.request.url, /session=\[Filtered\]/);
  assert.equal(clean.user.ip, undefined);
  assert.equal(clean.user.name, undefined);
  assert.equal(clean.user.id, "staff-2");
});

test("fetch receives a scrubbed envelope payload", () => {
  const sent = [];
  sentry.resetForTests();
  assert.equal(sentry.init({
    dsn: VALID_DSN,
    allowLocal: true,
    hostname: "arkehelp.com",
    fetchImpl: fakeFetch(sent),
    skipListeners: true,
    window: {
      location: {
        hostname: "arkehelp.com",
        href: "https://arkehelp.com/admin/#access_token=ENVELOPEACCESS&refresh_token=ENVELOPEREFRESH"
      }
    }
  }), true);
  assert.equal(sentry.captureException(new Error("login failed ?api_key=ENVELOPEKEY&auth=ENVELOPEAUTH&sig=ENVELOPESIG&session=ENVELOPESESSION")), true);
  assert.equal(sent.length, 1);
  const body = sent[0].opts.body;
  assert.equal(body.includes("ENVELOPEACCESS"), false);
  assert.equal(body.includes("ENVELOPEREFRESH"), false);
  assert.equal(body.includes("ENVELOPEKEY"), false);
  assert.equal(body.includes("ENVELOPEAUTH"), false);
  assert.equal(body.includes("ENVELOPESIG"), false);
  assert.equal(body.includes("ENVELOPESESSION"), false);
  const event = JSON.parse(body.trim().split("\n")[2]);
  assert.match(event.request.url, /access_token=\[Filtered\]/);
  assert.match(event.request.url, /refresh_token=\[Filtered\]/);
  assert.match(event.exception.values[0].value, /api_key=\[Filtered\]/);
  assert.match(event.message, /session=\[Filtered\]/);
  sentry.resetForTests();
});

test("updated HTML and JS files keep matching content-hash cache busting", () => {
  const pages = [
    ["admin/index.html", "/assets/sentry-config.js"],
    ["admin/index.html", "/assets/sentry-reporter.js"],
    ["index.html", "/assets/sentry-config.js"],
    ["index.html", "/assets/sentry-reporter.js"],
    ["faq/index.html", "/assets/sentry-config.js"],
    ["faq/index.html", "/assets/sentry-reporter.js"],
    ["platform-support/index.html", "/assets/sentry-config.js"],
    ["platform-support/index.html", "/assets/sentry-reporter.js"]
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

test("HTML pages keep matching sentry-reporter hashes, crossorigin scripts and a strict CSP", () => {
  const pages = [
    "index.html",
    "admin/index.html",
    "portal/index.html",
    "status/index.html",
    "health-check/index.html",
    "faq/index.html",
    "privacy/index.html",
    "platform-support/index.html"
  ];
  pages.forEach((page) => {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.match(html, /<meta\s+http-equiv="Content-Security-Policy"/i);
    assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false, page + " has an inline script");
    assert.equal(/\son[a-z]+\s*=/i.test(html), false, page + " has an inline handler");
    const scripts = html.match(/<script\b[^>]*\bsrc="[^"]+"[^>]*>/gi) || [];
    scripts.forEach((tag) => {
      assert.match(tag, /\bcrossorigin="anonymous"/, page + " script is missing crossorigin");
    });
    if (html.includes("sentry-reporter.js")) {
      assert.match(html, new RegExp("/assets/sentry-reporter\\.js\\?v=" + hash10("assets/sentry-reporter.js")));
      assert.match(html, /https:\/\/\*\.ingest\.us\.sentry\.io/);
    }
    const csp = (html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i) || [])[1] || "";
    assert.equal(/\bunsafe-inline\b/.test((csp.match(/script-src[^;]*/i) || [""])[0]), false, page);
    assert.equal(csp.includes("frame-ancestors"), false, page);
  });
  const privacy = fs.readFileSync(path.join(root, "privacy/index.html"), "utf8");
  assert.equal(privacy.includes("sentry-reporter.js"), false);
  assert.match(privacy, /script-src 'none'/);
});
