const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");

const pages = [
  { route: "/", file: "index.html" },
  { route: "/faq/", file: "faq/index.html" },
  { route: "/privacy/", file: "privacy/index.html" },
  { route: "/platform-support/", file: "platform-support/index.html" }
];

function readPage(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function cspContent(html) {
  const match = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
  assert.ok(match, "missing Content-Security-Policy meta tag");
  return match[1];
}

function directiveMap(csp) {
  const map = new Map();
  csp.split(";").forEach((part) => {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return;
    map.set(tokens[0], tokens.slice(1));
  });
  return map;
}

function inlineScripts(html) {
  const scripts = [];
  const re = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) scripts.push(match[1]);
  return scripts;
}

function sha256Csp(text) {
  return "'sha256-" + crypto.createHash("sha256").update(text, "utf8").digest("base64") + "'";
}

pages.forEach(({ route, file }) => {
  test(route + " includes a Content-Security-Policy meta tag", () => {
    const html = readPage(file);
    assert.match(html, /<meta\s+http-equiv="Content-Security-Policy"/i);
  });

  test(route + " CSP includes required lockdown directives and omits unsafe script inline and frame-ancestors", () => {
    const html = readPage(file);
    const csp = cspContent(html);
    const dirs = directiveMap(csp);
    assert.deepEqual(dirs.get("default-src"), ["'self'"]);
    assert.deepEqual(dirs.get("object-src"), ["'none'"]);
    assert.deepEqual(dirs.get("base-uri"), ["'none'"]);
    assert.deepEqual(dirs.get("form-action"), ["'self'"]);
    assert.deepEqual(dirs.get("img-src"), ["'self'", "data:"]);
    assert.deepEqual(dirs.get("font-src"), ["'self'", "data:"]);
    assert.ok(dirs.has("style-src"));
    assert.equal(dirs.get("style-src").includes("'self'"), true);
    const scriptSrc = dirs.get("script-src") || [];
    assert.equal(scriptSrc.includes("'unsafe-inline'"), false);
    assert.equal(/\bunsafe-inline\b/.test((csp.match(/script-src[^;]*/i) || [""])[0]), false);
    assert.equal(csp.includes("frame-ancestors"), false);
    assert.equal(dirs.has("frame-ancestors"), false);
  });

  test(route + " lists the exact SHA-256 hash of every inline script in script-src", () => {
    const html = readPage(file);
    const dirs = directiveMap(cspContent(html));
    const scriptSrc = dirs.get("script-src") || [];
    const scripts = inlineScripts(html);
    scripts.forEach((body) => {
      assert.equal(scriptSrc.includes(sha256Csp(body)), true, "missing hash for inline script on " + route);
    });
    if (scripts.length === 0) {
      assert.equal(scriptSrc.some((token) => token.startsWith("'sha256-")), false);
    }
  });
});

test("/ allows Turnstile and the Supabase Edge Functions origin", () => {
  const dirs = directiveMap(cspContent(readPage("index.html")));
  assert.equal((dirs.get("script-src") || []).includes("https://challenges.cloudflare.com"), true);
  assert.equal((dirs.get("frame-src") || []).includes("https://challenges.cloudflare.com"), true);
  assert.equal((dirs.get("connect-src") || []).includes("https://challenges.cloudflare.com"), true);
  assert.equal((dirs.get("connect-src") || []).includes("https://otzizwvltiiaaimjnwzd.supabase.co"), true);
});

test("/ and /faq/ allow same-origin Sentry scripts and the Sentry ingest origin", () => {
  const home = directiveMap(cspContent(readPage("index.html")));
  assert.equal((home.get("script-src") || []).includes("'self'"), true);
  assert.equal((home.get("script-src") || []).includes("https://challenges.cloudflare.com"), true);
  assert.equal((home.get("script-src") || []).some((token) => token.startsWith("'sha256-")), false);
  assert.equal((home.get("connect-src") || []).includes("https://*.ingest.us.sentry.io"), true);

  const faq = directiveMap(cspContent(readPage("faq/index.html")));
  assert.equal((faq.get("script-src") || []).includes("'self'"), true);
  assert.equal((faq.get("script-src") || []).some((token) => token.startsWith("'sha256-")), false);
  assert.deepEqual(faq.get("connect-src"), ["'self'", "https://*.ingest.us.sentry.io"]);
  assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(readPage("faq/index.html")), false);
});

test("/status/ uses script-src self, no inline scripts, and the public status origin", () => {
  const html = readPage("status/index.html");
  const dirs = directiveMap(cspContent(html));
  assert.deepEqual(dirs.get("script-src"), ["'self'"]);
  assert.equal(inlineScripts(html).length, 0);
  assert.equal((dirs.get("connect-src") || []).includes("https://otzizwvltiiaaimjnwzd.supabase.co"), true);
});

test("/faq/ and /privacy/ omit Turnstile and Supabase origins", () => {
  ["faq/index.html", "privacy/index.html"].forEach((file) => {
    const csp = cspContent(readPage(file));
    assert.equal(csp.includes("challenges.cloudflare.com"), false);
    assert.equal(csp.includes("otzizwvltiiaaimjnwzd.supabase.co"), false);
  });
});

test("/privacy/ stays locked down without Sentry", () => {
  const html = readPage("privacy/index.html");
  const dirs = directiveMap(cspContent(html));
  assert.deepEqual(dirs.get("script-src"), ["'none'"]);
  assert.deepEqual(dirs.get("connect-src"), ["'self'"]);
  assert.equal(html.includes("sentry-reporter.js"), false);
  assert.equal(cspContent(html).includes("ingest.us.sentry.io"), false);
});

test("/privacy/ uses style-src 'self' because the page has no inline styles", () => {
  const html = readPage("privacy/index.html");
  assert.equal(/\sstyle\s*=/.test(html), false);
  assert.deepEqual(directiveMap(cspContent(html)).get("style-src"), ["'self'"]);
});

test("/portal/ uses script-src self, no inline scripts, and the spec CSP directives", () => {
  const html = readPage("portal/index.html");
  const dirs = directiveMap(cspContent(html));
  assert.deepEqual(dirs.get("default-src"), ["'self'"]);
  assert.deepEqual(dirs.get("script-src"), ["'self'"]);
  assert.deepEqual(dirs.get("object-src"), ["'none'"]);
  assert.deepEqual(dirs.get("base-uri"), ["'none'"]);
  assert.deepEqual(dirs.get("form-action"), ["'self'"]);
  assert.deepEqual(dirs.get("connect-src"), ["'self'", "https://otzizwvltiiaaimjnwzd.supabase.co"]);
  assert.deepEqual(dirs.get("img-src"), ["'self'", "data:", "https://otzizwvltiiaaimjnwzd.supabase.co"]);
  assert.equal(inlineScripts(html).length, 0);
  assert.equal((dirs.get("script-src") || []).includes("'unsafe-inline'"), false);
});
