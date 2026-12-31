const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

const publicPages = [
  "index.html",
  "faq/index.html",
  "privacy/index.html",
  "health-check/index.html",
  "status/index.html",
  "platform-support/index.html",
  "portal/index.html"
];

const staffPages = [
  "admin/index.html"
];

const leakPatterns = [
  { name: "GST", re: /\bGST\b/i },
  { name: "tax", re: /\btax\b/i },
  { name: "Parked", re: /\bParked\b/ },
  { name: "parked", re: /\bparked\b/ },
  { name: "Live Now", re: /Live Now/ },
  { name: "AWS", re: /\bAWS\b/ },
  { name: "S3", re: /\bS3\b/ },
  { name: "Stripe", re: /\bStripe\b/ },
  { name: "Website Health Score", re: /Website Health Score/ },
  { name: "Staff sign in", re: /Staff sign in/ }
];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function visibleHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

test("public pages do not leak old prices, GST, Parked, Live Now, AWS, S3, Stripe, Staff sign in or Website Health Score", () => {
  publicPages.forEach((file) => {
    const text = visibleHtml(read(file));
    leakPatterns.forEach((item) => {
      assert.equal(item.re.test(text), false, file + " leaks " + item.name);
    });
    assert.equal(text.includes("$79"), false, file);
    assert.equal(text.includes("$199"), false, file);
    assert.equal(text.includes("Complete Pro"), false, file);
    assert.equal(text.includes("Complete Premium"), false, file);
  });
});

test("staff pages keep the admin route and drop public leak wording", () => {
  staffPages.forEach((file) => {
    const text = visibleHtml(read(file));
    leakPatterns.filter((item) => item.name !== "Staff sign in").forEach((item) => {
      assert.equal(item.re.test(text), false, file + " leaks " + item.name);
    });
    assert.match(read(file), /Staff sign in/);
    assert.equal(read(file).includes("Mission Control"), false, file);
    assert.match(read(file), /Site Monitor/);
    assert.equal(fs.existsSync(path.join(root, "admin/index.html")), true);
  });
});

test("homepage, FAQ and health check show the new all-inclusive prices", () => {
  const home = read("index.html");
  const faq = read("faq/index.html");
  const health = read("health-check/index.html");
  assert.match(home, /From A\$87 a month/);
  assert.match(home, /A\$219/);
  assert.match(home, /A\$494/);
  assert.match(home, /A\$1,099/);
  assert.match(home, /A\$439 a month/);
  assert.match(home, /Prices in Australian dollars, all-inclusive\./);
  assert.match(faq, /A\$87 a month/);
  assert.match(health, /Prices in Australian dollars, all-inclusive\./);
});

test("platform support stays unlinked from main marketing pages", () => {
  ["index.html", "faq/index.html", "privacy/index.html", "health-check/index.html", "status/index.html"].forEach((file) => {
    assert.equal(read(file).includes("/platform-support"), false, file);
  });
  assert.match(read("platform-support/index.html"), /noindex/);
});
