/* Local PDF 1.4 snapshot generator for the Free Website Health Check.
   No third-party libraries, no eval, no HTML sinks. Browser download uses Blob. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeHealthCheckPdf = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var PAGE_WIDTH = 595;
  var PAGE_HEIGHT = 842;
  var MARGIN_X = 40;
  var CATEGORY_ORDER = ["availability", "speed", "ssl", "dns_email", "broken_links", "mobile"];
  var CATEGORY_TITLES = {
    availability: "Availability and HTTP status",
    speed: "Load speed",
    ssl: "SSL expiry",
    dns_email: "DNS and email authentication",
    broken_links: "Homepage broken links",
    mobile: "Mobile usability"
  };
  var WINANSI = {
    160: " ",
    169: "(c)",
    174: "(r)",
    176: " deg",
    183: "*",
    8211: "-",
    8212: "-",
    8216: "'",
    8217: "'",
    8220: "\"",
    8221: "\"",
    8226: "*",
    8230: "...",
    8364: "EUR"
  };

  function asString(value) {
    return value == null ? "" : String(value);
  }

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function mapWinAnsi(code) {
    if (WINANSI[code]) return WINANSI[code];
    return "?";
  }

  function escapePdfText(value) {
    var text = asString(value);
    var out = "";
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      var ch = text.charAt(i);
      if (ch === "\\" || ch === "(" || ch === ")") out += "\\" + ch;
      else if (code === 9 || code === 10 || code === 13) out += " ";
      else if (code < 32) out += "";
      else if (code > 126) out += mapWinAnsi(code);
      else out += ch;
    }
    return out;
  }

  function domainFromUrl(value) {
    var raw = asString(value).trim();
    if (!raw) return "";
    try {
      var parsed = new URL(raw.indexOf("://") >= 0 ? raw : "https://" + raw);
      return parsed.hostname || "";
    } catch (err) {
      return raw.replace(/^https?:\/\//i, "").split("/")[0].split("?")[0].split("#")[0];
    }
  }

  function safeFileToken(value) {
    var token = asString(value).toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
    return token.slice(0, 80);
  }

  function fileName(view) {
    var src = asObject(view);
    var domain = domainFromUrl(src.url) || asString(src.domain);
    var token = safeFileToken(domain) || "website";
    return "arke-help-health-check-" + token + ".pdf";
  }

  function wrapText(value, maxChars) {
    var text = asString(value).replace(/\s+/g, " ").trim();
    var limit = maxChars > 8 ? maxChars : 8;
    if (!text) return [];
    var words = text.split(" ");
    var lines = [];
    var current = "";
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      if (word.length > limit) {
        if (current) {
          lines.push(current);
          current = "";
        }
        while (word.length > limit) {
          lines.push(word.slice(0, limit));
          word = word.slice(limit);
        }
        current = word;
        continue;
      }
      var next = current ? current + " " + word : word;
      if (next.length > limit) {
        if (current) lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function formatTimestamp(value) {
    var raw = asString(value).trim();
    if (!raw) return "Timestamp unavailable";
    var date = new Date(raw);
    if (isNaN(date.getTime())) return raw;
    return date.toISOString().replace("T", " ").replace(".000Z", " UTC").replace("Z", " UTC");
  }

  function coverageLabel(categories) {
    var measured = 0;
    CATEGORY_ORDER.forEach(function (key) {
      var row = asObject(asObject(categories)[key]);
      if (asString(row.status) && asString(row.status) !== "unknown") measured += 1;
    });
    return String(measured) + " of " + String(CATEGORY_ORDER.length) + " pillars measured";
  }

  function keyFindings(view) {
    var src = asObject(view);
    var categories = asObject(src.categories);
    var findings = [];
    CATEGORY_ORDER.forEach(function (key) {
      var row = asObject(categories[key]);
      var status = asString(row.status);
      if (status === "fail" || status === "warn" || status === "unknown") {
        var title = asString(row.title) || CATEGORY_TITLES[key];
        var summary = asString(row.summary);
        findings.push(title + ": " + (summary || asString(row.statusLabel) || status));
      }
    });
    if (!findings.length) {
      var overall = asObject(src.overall);
      findings.push(asString(overall.summary) || "No failing pillars were reported in this public snapshot.");
    }
    return findings.slice(0, 6);
  }

  function snapshotFromView(view) {
    var src = asObject(view);
    var overall = asObject(src.overall);
    var recommendation = asObject(src.recommendation);
    var url = asString(src.url);
    var domain = domainFromUrl(url);
    var pillars = CATEGORY_ORDER.map(function (key) {
      var row = asObject(asObject(src.categories)[key]);
      return {
        key: key,
        title: asString(row.title) || CATEGORY_TITLES[key],
        scoreLabel: asString(row.scoreLabel) || "Score unavailable",
        statusLabel: asString(row.statusLabel) || "Not measured",
        summary: asString(row.summary)
      };
    });
    return {
      url: url,
      domain: domain,
      checkedAt: formatTimestamp(src.checkedAt),
      scoreLabel: asString(overall.scoreLabel) || "Score unavailable",
      band: asString(overall.band) || "Action Required",
      summary: asString(overall.summary),
      coverage: coverageLabel(src.categories),
      pillars: pillars,
      findings: keyFindings(src),
      packageName: asString(recommendation.name) || "Business",
      packagePrice: asString(recommendation.priceLabel),
      packageReason: asString(recommendation.reason),
      disclaimer: asString(src.disclaimer) || "This is a lightweight public snapshot, not a full Website Health Score."
    };
  }

  function rgb(r, g, b) {
    return (r / 255).toFixed(3) + " " + (g / 255).toFixed(3) + " " + (b / 255).toFixed(3);
  }

  function drawText(ops, font, size, x, y, text, color) {
    ops.push(color + " rg");
    ops.push("BT");
    ops.push("/" + font + " " + size + " Tf");
    ops.push(x.toFixed(2) + " " + y.toFixed(2) + " Td");
    ops.push("(" + escapePdfText(text) + ") Tj");
    ops.push("ET");
  }

  function drawRect(ops, x, y, w, h, color) {
    ops.push("q");
    ops.push(color + " rg");
    ops.push(x.toFixed(2) + " " + y.toFixed(2) + " " + w.toFixed(2) + " " + h.toFixed(2) + " re f");
    ops.push("Q");
  }

  function contentStream(snapshot) {
    var ops = [];
    var ink = rgb(17, 24, 39);
    var mute = rgb(75, 85, 99);
    var coral = rgb(242, 106, 27);
    var navy = rgb(10, 15, 30);
    var white = rgb(255, 255, 255);
    var y = PAGE_HEIGHT - 36;

    drawRect(ops, 0, PAGE_HEIGHT - 64, PAGE_WIDTH, 64, navy);
    drawRect(ops, 0, PAGE_HEIGHT - 68, PAGE_WIDTH, 4, coral);
    drawText(ops, "F2", 16, MARGIN_X, PAGE_HEIGHT - 32, "Arke Help", white);
    drawText(ops, "F1", 10, MARGIN_X, PAGE_HEIGHT - 50, "Free Website Health Check  |  1-page snapshot", white);

    y = PAGE_HEIGHT - 96;
    drawText(ops, "F2", 18, MARGIN_X, y, "Website Health Check Report", ink);
    y -= 22;
    wrapText(snapshot.url || snapshot.domain || "Checked website unavailable", 78).forEach(function (line) {
      drawText(ops, "F1", 10, MARGIN_X, y, line, mute);
      y -= 13;
    });
    drawText(ops, "F1", 10, MARGIN_X, y, "Domain: " + (snapshot.domain || "unavailable"), mute);
    y -= 13;
    drawText(ops, "F1", 10, MARGIN_X, y, "Checked at: " + snapshot.checkedAt, mute);
    y -= 22;

    drawRect(ops, MARGIN_X, y - 38, PAGE_WIDTH - MARGIN_X * 2, 52, rgb(247, 248, 250));
    drawText(ops, "F1", 9, MARGIN_X + 12, y + 2, "OVERALL SCORE", mute);
    drawText(ops, "F2", 20, MARGIN_X + 12, y - 22, snapshot.scoreLabel, ink);
    drawText(ops, "F2", 12, MARGIN_X + 180, y - 18, snapshot.band, coral);
    drawText(ops, "F1", 10, MARGIN_X + 340, y - 18, snapshot.coverage, mute);
    y -= 58;

    wrapText(snapshot.summary, 88).slice(0, 3).forEach(function (line) {
      drawText(ops, "F1", 10, MARGIN_X, y, line, ink);
      y -= 13;
    });
    y -= 8;

    drawText(ops, "F2", 12, MARGIN_X, y, "Pillar scores and coverage", ink);
    y -= 16;
    snapshot.pillars.forEach(function (pillar) {
      drawText(ops, "F2", 9, MARGIN_X, y, pillar.title, ink);
      drawText(ops, "F1", 9, MARGIN_X + 250, y, pillar.scoreLabel, ink);
      drawText(ops, "F1", 9, MARGIN_X + 330, y, pillar.statusLabel, mute);
      y -= 12;
      wrapText(pillar.summary, 92).slice(0, 1).forEach(function (line) {
        drawText(ops, "F1", 8, MARGIN_X, y, line, mute);
        y -= 11;
      });
      y -= 3;
    });

    y -= 6;
    drawText(ops, "F2", 12, MARGIN_X, y, "Key findings", ink);
    y -= 16;
    snapshot.findings.forEach(function (finding) {
      wrapText("- " + finding, 92).slice(0, 2).forEach(function (line) {
        drawText(ops, "F1", 9, MARGIN_X, y, line, ink);
        y -= 12;
      });
    });

    y -= 8;
    drawText(ops, "F2", 12, MARGIN_X, y, "Recommended package", ink);
    y -= 16;
    drawText(ops, "F2", 11, MARGIN_X, y, snapshot.packageName + (snapshot.packagePrice ? "  |  " + snapshot.packagePrice : ""), ink);
    y -= 14;
    wrapText(snapshot.packageReason, 92).slice(0, 3).forEach(function (line) {
      drawText(ops, "F1", 9, MARGIN_X, y, line, mute);
      y -= 12;
    });

    drawRect(ops, 0, 0, PAGE_WIDTH, 42, navy);
    wrapText(snapshot.disclaimer, 96).slice(0, 2).forEach(function (line, index) {
      drawText(ops, "F1", 8, MARGIN_X, 24 - index * 11, line, white);
    });

    return ops.join("\n") + "\n";
  }

  function padOffset(value) {
    var raw = String(value);
    while (raw.length < 10) raw = "0" + raw;
    return raw;
  }

  function assemblePdf(objects) {
    var parts = ["%PDF-1.4\n"];
    var offsets = [0];
    var cursor = parts[0].length;
    for (var i = 0; i < objects.length; i++) {
      var body = (i + 1) + " 0 obj\n" + objects[i] + "\nendobj\n";
      offsets.push(cursor);
      parts.push(body);
      cursor += body.length;
    }
    var xrefStart = cursor;
    var xref = "xref\n0 " + String(objects.length + 1) + "\n0000000000 65535 f \n";
    for (var j = 1; j < offsets.length; j++) {
      xref += padOffset(offsets[j]) + " 00000 n \n";
    }
    var trailer = "trailer\n<< /Size " + String(objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + String(xrefStart) + "\n%%EOF\n";
    return parts.join("") + xref + trailer;
  }

  function buildPdf(view) {
    var snapshot = snapshotFromView(view);
    var stream = contentStream(snapshot);
    var objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_WIDTH + " " + PAGE_HEIGHT + "] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
      "<< /Length " + String(stream.length) + " >>\nstream\n" + stream + "endstream",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
    ];
    return assemblePdf(objects);
  }

  function buildPdfBytes(view) {
    var pdf = buildPdf(view);
    if (typeof TextEncoder === "function") {
      var encoded = new Uint8Array(pdf.length);
      for (var i = 0; i < pdf.length; i++) encoded[i] = pdf.charCodeAt(i) & 255;
      return encoded;
    }
    return pdf;
  }

  function downloadPdf(view, doc) {
    var documentRef = doc || (typeof document !== "undefined" ? document : null);
    if (!documentRef || !view) return false;
    var pdf = buildPdf(view);
    var blob = new Blob([pdf], { type: "application/pdf" });
    var href = URL.createObjectURL(blob);
    var link = documentRef.createElement("a");
    link.href = href;
    link.download = fileName(view);
    link.rel = "noopener";
    documentRef.body.appendChild(link);
    link.click();
    documentRef.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(href);
    }, 1000);
    return true;
  }

  return {
    PAGE_WIDTH: PAGE_WIDTH,
    PAGE_HEIGHT: PAGE_HEIGHT,
    escapePdfText: escapePdfText,
    wrapText: wrapText,
    domainFromUrl: domainFromUrl,
    fileName: fileName,
    snapshotFromView: snapshotFromView,
    buildPdf: buildPdf,
    buildPdfBytes: buildPdfBytes,
    downloadPdf: downloadPdf
  };
});
