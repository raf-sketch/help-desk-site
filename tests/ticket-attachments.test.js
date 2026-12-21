const test = require("node:test");
const assert = require("node:assert/strict");
const attach = require("../assets/ticket-attachments.js");
const hd = require("../admin/dashboard-helpers.js");

function file(over) {
  return Object.assign({ name: "shot.png", type: "image/png", size: 1200, lastModified: 1 }, over);
}

test("public attachments allow PNG JPEG WebP and PDF", () => {
  assert.equal(attach.validateOne(file()).ok, true);
  assert.equal(attach.validateOne(file({ name: "photo.jpg", type: "image/jpeg" })).ok, true);
  assert.equal(attach.validateOne(file({ name: "photo.jpeg", type: "image/jpeg" })).ok, true);
  assert.equal(attach.validateOne(file({ name: "scan.webp", type: "image/webp" })).ok, true);
  assert.equal(attach.validateOne(file({ name: "notes.pdf", type: "application/pdf" })).ok, true);
  assert.equal(attach.typeBadge("image/png"), "PNG");
  assert.equal(attach.typeBadge("image/jpeg"), "JPEG");
  assert.equal(attach.typeBadge("image/webp"), "WebP");
  assert.equal(attach.typeBadge("application/pdf"), "PDF");
});

test("public attachments reject SVG HTML and mismatched types", () => {
  assert.equal(attach.validateOne(file({ name: "icon.svg", type: "image/svg+xml" })).error, "Only PNG, JPEG, WebP and PDF files are allowed.");
  assert.equal(attach.validateOne(file({ name: "page.html", type: "text/html" })).ok, false);
  assert.equal(attach.validateOne(file({ name: "shot.png", type: "image/svg+xml" })).ok, false);
  assert.equal(attach.validateOne(file({ name: "notes.pdf", type: "text/html" })).ok, false);
  assert.equal(attach.validateOne(file({ name: "shot.svg", type: "image/png" })).ok, false);
});

test("public attachments enforce the 5 MB cap empty files and 3 file cap", () => {
  assert.equal(attach.MAX_BYTES, 5 * 1024 * 1024);
  assert.equal(attach.validateOne(file({ size: attach.MAX_BYTES })).ok, true);
  assert.equal(attach.validateOne(file({ size: attach.MAX_BYTES + 1 })).error, "Each file must be 5 MB or smaller.");
  assert.equal(attach.validateOne(file({ size: 0 })).error, "Empty files cannot be attached.");
  const three = [file({ name: "a.png", lastModified: 1 }), file({ name: "b.png", lastModified: 2 }), file({ name: "c.png", lastModified: 3 })];
  assert.equal(attach.validatePublicFiles(three, []).ok, true);
  assert.equal(attach.validatePublicFiles([file({ name: "d.png", lastModified: 4 })], three).error, "You can attach up to 3 files.");
  assert.equal(attach.validatePublicFiles([file({ name: "a.png", lastModified: 1 })], [file({ name: "a.png", lastModified: 1 })]).error, "That file is already attached.");
});

test("attachment size formatting is human readable", () => {
  assert.equal(attach.formatFileSize(0), "0 B");
  assert.equal(attach.formatFileSize(512), "512 B");
  assert.equal(attach.formatFileSize(1536), "1.5 KB");
  assert.equal(attach.formatFileSize(5 * 1024 * 1024), "5 MB");
  assert.equal(hd.formatFileSize(2048), "2 KB");
  assert.equal(hd.formatFileSize(5 * 1024 * 1024), "5 MB");
});

test("filename rendering stays plain text", () => {
  const raw = "<img src=x onerror=alert(1)>shot.png";
  assert.equal(attach.displayFileName(raw), raw);
  assert.equal(hd.displayAttachmentName(raw), raw);
  assert.equal(hd.displayAttachmentName(raw).includes("<img"), true);
  const rows = hd.ticketAttachmentRows([{
    id: "att-1",
    ticket_id: "t1",
    original_filename: raw,
    mime_type: "image/png",
    size_bytes: 2048,
    created_at: "2026-12-16T01:00:00.000Z"
  }]);
  assert.equal(rows[0].name, raw);
  assert.equal(rows[0].badge, "PNG");
  assert.equal(rows[0].sizeLabel, "2 KB");
  assert.equal(hd.TICKET_ATTACHMENT_SELECT, "id, ticket_id, original_filename, mime_type, size_bytes, created_at");
  assert.equal(hd.staffAttachmentUrl("https://otzizwvltiiaaimjnwzd.supabase.co"), "https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/staff-attachment-url");
});

test("backend attachment error codes map to plain user messages", () => {
  assert.equal(attach.attachmentErrorMessage("too_large"), "Each file must be 5 MB or smaller.");
  assert.equal(attach.attachmentErrorMessage("too_many"), "You can attach up to 3 files.");
  assert.equal(attach.attachmentErrorMessage("empty"), "Empty files cannot be attached.");
  assert.equal(attach.attachmentErrorMessage("unsupported_type"), "Only PNG, JPEG, WebP and PDF files are allowed.");
  assert.equal(attach.attachmentErrorMessage("mime_mismatch"), "Only PNG, JPEG, WebP and PDF files are allowed.");
  assert.equal(attach.attachmentErrorMessage("request_too_large"), "Total upload size is too large. Please attach smaller files.");
  assert.equal(attach.attachmentErrorMessage("nope"), "Please check your attached files and try again.");
  assert.equal(attach.attachmentErrorMessage(""), "Please check your attached files and try again.");
});

test("staff signed download URLs stay on the Supabase storage origin", () => {
  const base = "https://otzizwvltiiaaimjnwzd.supabase.co";
  assert.equal(
    hd.staffSignedDownloadUrl(base, base + "/storage/v1/object/sign/ticket-attachments/shot.png?token=test"),
    base + "/storage/v1/object/sign/ticket-attachments/shot.png?token=test"
  );
  assert.equal(hd.staffSignedDownloadUrl(base, "https://evil.example/storage/v1/object/sign/file"), "");
  assert.equal(hd.staffSignedDownloadUrl(base, "https://otzizwvltiiaaimjnwzd.supabase.co.evil.example/storage/v1/file"), "");
  assert.equal(hd.staffSignedDownloadUrl(base, "http://otzizwvltiiaaimjnwzd.supabase.co/storage/v1/file"), "");
});
