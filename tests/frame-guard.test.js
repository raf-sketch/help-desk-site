const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../admin/frame-guard.js"), "utf8");

function runGuard(framed, assign) {
  const self = { location: { href: "http://127.0.0.1:4173/admin/" } };
  const top = framed ? {} : self;
  if (framed) {
    Object.defineProperty(top, "location", {
      configurable: true,
      enumerable: true,
      get() {
        return { href: "http://127.0.0.1:9999/" };
      },
      set(value) {
        assign(value);
      }
    });
  }
  const documentElement = { style: { display: "" } };
  const context = vm.createContext({
    window: { top: top, self: self },
    document: { documentElement: documentElement }
  });
  vm.runInContext(source, context);
  return documentElement.style.display;
}

test("a top-level page is revealed", () => {
  assert.equal(runGuard(false), "block");
});

test("a framed page stays hidden when assigning top.location is a no-op", () => {
  let assigned = null;
  const display = runGuard(true, (value) => {
    assigned = value;
  });
  assert.equal(assigned.href, "http://127.0.0.1:4173/admin/");
  assert.notEqual(display, "block");
});

test("a framed page stays hidden when assigning top.location throws", () => {
  const display = runGuard(true, () => {
    throw new Error("blocked");
  });
  assert.notEqual(display, "block");
});
