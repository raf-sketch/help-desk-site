const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const root = path.join(__dirname, "..");

const pages = [
  { route: "/", file: "index.html" },
  { route: "/admin/", file: "admin/index.html" },
  { route: "/portal/", file: "portal/index.html" },
  { route: "/status/", file: "status/index.html" },
  { route: "/health-check/", file: "health-check/index.html" },
  { route: "/faq/", file: "faq/index.html" },
  { route: "/privacy/", file: "privacy/index.html" },
  { route: "/platform-support/", file: "platform-support/index.html" }
];

const requiredHeadTags = [
  /<link\s+rel="icon"\s+href="\/favicon\.svg"\s+type="image\/svg\+xml">/,
  /<link\s+rel="icon"\s+href="\/favicon\.ico"\s+sizes="any">/,
  /<link\s+rel="apple-touch-icon"\s+sizes="180x180"\s+href="\/apple-touch-icon\.png">/,
  /<link\s+rel="manifest"\s+href="\/site\.webmanifest">/,
  /<meta\s+name="theme-color"\s+content="#0A0F1E">/,
  /<meta\s+name="apple-mobile-web-app-title"\s+content="Arke Help">/,
  /<meta\s+name="apple-mobile-web-app-capable"\s+content="yes">/
];

const referencedRootFiles = [
  "favicon.svg",
  "favicon.ico",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "site.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png"
];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function readBuf(rel) {
  return fs.readFileSync(path.join(root, rel));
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

function pngIhdr(buf) {
  assert.equal(buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), true, "not a PNG");
  assert.equal(buf.toString("ascii", 12, 16), "IHDR");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25]
  };
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngRgba(buf) {
  const ihdr = pngIhdr(buf);
  assert.equal(ihdr.bitDepth, 8, "expected 8-bit PNG");
  const channels = ihdr.colorType === 6 ? 4 : ihdr.colorType === 2 ? 3 : ihdr.colorType === 4 ? 2 : ihdr.colorType === 0 ? 1 : 0;
  assert.ok(channels > 0, "unsupported PNG color type " + ihdr.colorType);

  const idat = [];
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IDAT") idat.push(data);
    if (type === "IEND") break;
    offset += 12 + length;
  }

  const inflated = zlib.inflateSync(Buffer.concat(idat));
  const stride = ihdr.width * channels;
  const rgba = Buffer.alloc(ihdr.width * ihdr.height * 4);
  let src = 0;
  let prev = Buffer.alloc(stride);

  for (let y = 0; y < ihdr.height; y += 1) {
    const filter = inflated[src];
    src += 1;
    const row = Buffer.from(inflated.subarray(src, src + stride));
    src += stride;
    for (let i = 0; i < stride; i += 1) {
      const left = i >= channels ? row[i - channels] : 0;
      const up = prev[i];
      const upLeft = i >= channels ? prev[i - channels] : 0;
      if (filter === 1) row[i] = (row[i] + left) & 255;
      else if (filter === 2) row[i] = (row[i] + up) & 255;
      else if (filter === 3) row[i] = (row[i] + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) row[i] = (row[i] + paeth(left, up, upLeft)) & 255;
      else assert.equal(filter, 0, "unsupported PNG filter " + filter);
    }
    for (let x = 0; x < ihdr.width; x += 1) {
      const di = (y * ihdr.width + x) * 4;
      if (channels === 4) {
        row.copy(rgba, di, x * 4, x * 4 + 4);
      } else if (channels === 3) {
        rgba[di] = row[x * 3];
        rgba[di + 1] = row[x * 3 + 1];
        rgba[di + 2] = row[x * 3 + 2];
        rgba[di + 3] = 255;
      } else if (channels === 2) {
        rgba[di] = row[x * 2];
        rgba[di + 1] = row[x * 2];
        rgba[di + 2] = row[x * 2];
        rgba[di + 3] = row[x * 2 + 1];
      } else {
        rgba[di] = row[x];
        rgba[di + 1] = row[x];
        rgba[di + 2] = row[x];
        rgba[di + 3] = 255;
      }
    }
    prev = row;
  }

  return { width: ihdr.width, height: ihdr.height, rgba };
}

function assertIco(buf) {
  assert.equal(buf.readUInt16LE(0), 0);
  assert.equal(buf.readUInt16LE(2), 1);
  const count = buf.readUInt16LE(4);
  assert.ok(count >= 1, "ICO must contain at least one image");
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16;
    const size = buf.readUInt32LE(entry + 8);
    const imageOffset = buf.readUInt32LE(entry + 12);
    assert.ok(size > 0);
    assert.ok(imageOffset + size <= buf.length);
  }
}

pages.forEach(({ route, file }) => {
  test(route + " includes home-screen icons, manifest, and mobile web app meta tags", () => {
    const html = read(file);
    requiredHeadTags.forEach((pattern) => {
      assert.match(html, pattern);
    });
    assert.match(html, /<meta\s+name="apple-mobile-web-app-status-bar-style"\s+content="(black-translucent|default)">/);
  });

  test(route + " keeps a strict CSP that allows same-origin icons and the web manifest", () => {
    const html = read(file);
    const dirs = directiveMap(cspContent(html));
    assert.deepEqual(dirs.get("default-src"), ["'self'"]);
    assert.equal((dirs.get("img-src") || []).includes("'self'"), true);
    const manifestSrc = dirs.get("manifest-src");
    if (manifestSrc) {
      assert.equal(manifestSrc.includes("'self'"), true);
    }
    const scriptSrc = dirs.get("script-src") || [];
    assert.equal(scriptSrc.includes("'unsafe-inline'"), false);
    assert.equal(/<script(?![^>]*\bsrc\s*=)/i.test(html), false);
    assert.equal(/\son[a-z]+\s*=/i.test(html), false);
  });
});

test("referenced icon and manifest files exist at the site root", () => {
  referencedRootFiles.forEach((rel) => {
    assert.equal(fs.existsSync(path.join(root, rel)), true, rel + " is missing");
  });
});

test("PNG icons match declared sizes and apple-touch-icon has a solid opaque background", () => {
  const expected = [
    ["apple-touch-icon.png", 180, 180],
    ["icon-192.png", 192, 192],
    ["icon-512.png", 512, 512],
    ["icon-maskable-512.png", 512, 512],
    ["favicon-32x32.png", 32, 32]
  ];
  expected.forEach(([rel, width, height]) => {
    const decoded = decodePngRgba(readBuf(rel));
    assert.equal(decoded.width, width, rel + " width");
    assert.equal(decoded.height, height, rel + " height");
  });

  const apple = decodePngRgba(readBuf("apple-touch-icon.png"));
  for (let i = 3; i < apple.rgba.length; i += 4) {
    assert.equal(apple.rgba[i], 255, "apple-touch-icon.png has a transparent pixel");
  }
  const corner = [apple.rgba[0], apple.rgba[1], apple.rgba[2]];
  assert.deepEqual(corner, [10, 15, 30]);
});

test("favicon.ico is a valid ICO and favicon.svg is a branded SVG mark", () => {
  assertIco(readBuf("favicon.ico"));
  const svg = read("favicon.svg");
  assert.match(svg, /<svg[\s\S]*viewBox="0 0 180 180"/);
  assert.match(svg, /#0A0F1E/);
  assert.match(svg, /#F26A1B/);
  assert.match(svg, /M6\.2 32 18 4\.2 29\.8 32/);
});

test("site.webmanifest is valid JSON with required fields and existing icon files", () => {
  const manifest = JSON.parse(read("site.webmanifest"));
  assert.equal(manifest.name, "Arke Help");
  assert.equal(manifest.short_name, "Arke Help");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#0A0F1E");
  assert.equal(manifest.background_color, "#0A0F1E");
  assert.equal(Array.isArray(manifest.icons), true);
  assert.ok(manifest.icons.length >= 2);

  const bySize = new Map();
  manifest.icons.forEach((icon) => {
    assert.equal(typeof icon.src, "string");
    assert.equal(icon.type, "image/png");
    assert.match(icon.sizes, /^\d+x\d+$/);
    assert.equal(typeof icon.purpose, "string");
    const rel = icon.src.replace(/^\//, "");
    assert.equal(fs.existsSync(path.join(root, rel)), true, icon.src + " is missing");
    const decoded = decodePngRgba(readBuf(rel));
    assert.equal(icon.sizes, decoded.width + "x" + decoded.height);
    bySize.set(icon.sizes + ":" + icon.purpose, icon);
  });

  assert.equal(bySize.has("192x192:any") || [...bySize.keys()].some((key) => key.startsWith("192x192:")), true);
  assert.equal([...bySize.keys()].some((key) => key.startsWith("512x512:")), true);
  const purposes = manifest.icons.map((icon) => icon.purpose).join(" ");
  assert.match(purposes, /\bany\b/);
  assert.match(purposes, /\bmaskable\b/);
});
