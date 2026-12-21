/* Client-side checks for public ticket attachments.
   Shared by the contact form and Node unit tests. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeAttachments = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var MAX_FILES = 3;
  var MAX_BYTES = 5 * 1024 * 1024;
  var ALLOWED_EXT = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", pdf: "application/pdf" };
  var ALLOWED_MIME = {
    "image/png": true,
    "image/jpeg": true,
    "image/webp": true,
    "application/pdf": true
  };
  var TYPE_LABEL = {
    "image/png": "PNG",
    "image/jpeg": "JPEG",
    "image/webp": "WebP",
    "application/pdf": "PDF"
  };

  function fileExt(name) {
    var base = String(name || "").split(/[/\\]/).pop() || "";
    var dot = base.lastIndexOf(".");
    if (dot < 1 || dot === base.length - 1) return "";
    return base.slice(dot + 1).toLowerCase();
  }

  function displayFileName(name) {
    return String(name == null ? "" : name);
  }

  function formatFileSize(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n < 0) return "0 B";
    if (n < 1024) return Math.round(n) + " B";
    if (n < 1024 * 1024) {
      var kb = n / 1024;
      return (kb >= 10 ? Math.round(kb) : Math.round(kb * 10) / 10) + " KB";
    }
    var mb = n / (1024 * 1024);
    return (mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10) + " MB";
  }

  function typeBadge(mime) {
    return TYPE_LABEL[String(mime || "")] || "";
  }

  function isImageMime(mime) {
    var v = String(mime || "");
    return v === "image/png" || v === "image/jpeg" || v === "image/webp";
  }

  function fileKey(file) {
    var src = file || {};
    return [String(src.name || ""), String(src.size || 0), String(src.lastModified || 0)].join(":");
  }

  function validateOne(file) {
    var src = file || {};
    var name = String(src.name || "");
    var mime = String(src.type || src.mime || "").toLowerCase();
    var size = Number(src.size);
    var ext = fileExt(name);
    if (!name) return { ok: false, error: "File name is not valid." };
    if (!size || size < 1) return { ok: false, error: "Empty files cannot be attached." };
    if (size > MAX_BYTES) return { ok: false, error: "Each file must be 5 MB or smaller." };
    if (!ALLOWED_EXT[ext]) return { ok: false, error: "Only PNG, JPEG, WebP and PDF files are allowed." };
    if (mime && !ALLOWED_MIME[mime]) return { ok: false, error: "Only PNG, JPEG, WebP and PDF files are allowed." };
    if (mime && ALLOWED_EXT[ext] !== mime) return { ok: false, error: "Only PNG, JPEG, WebP and PDF files are allowed." };
    return { ok: true, error: "", mime: mime || ALLOWED_EXT[ext], ext: ext, size: size, name: name };
  }

  function validatePublicFiles(files, existing) {
    var incoming = Array.isArray(files) ? files : [];
    var current = Array.isArray(existing) ? existing.slice() : [];
    var accepted = [];
    var seen = {};
    current.forEach(function (file) { seen[fileKey(file)] = true; });
    var i;
    for (i = 0; i < incoming.length; i++) {
      var file = incoming[i];
      var one = validateOne(file);
      if (!one.ok) return { ok: false, error: one.error, files: current.concat(accepted) };
      if (seen[fileKey(file)]) return { ok: false, error: "That file is already attached.", files: current.concat(accepted) };
      if (current.length + accepted.length >= MAX_FILES) {
        return { ok: false, error: "You can attach up to 3 files.", files: current.concat(accepted) };
      }
      seen[fileKey(file)] = true;
      accepted.push(file);
    }
    return { ok: true, error: "", files: current.concat(accepted) };
  }

  var ATTACHMENT_ERROR_FALLBACK = "Please check your attached files and try again.";
  var ATTACHMENT_ERRORS = {
    too_large: "Each file must be 5 MB or smaller.",
    too_many: "You can attach up to 3 files.",
    empty: "Empty files cannot be attached.",
    unsupported_type: "Only PNG, JPEG, WebP and PDF files are allowed.",
    mime_mismatch: "Only PNG, JPEG, WebP and PDF files are allowed.",
    request_too_large: "Total upload size is too large. Please attach smaller files."
  };

  function attachmentErrorMessage(code) {
    var key = String(code == null ? "" : code).trim();
    return ATTACHMENT_ERRORS[key] || ATTACHMENT_ERROR_FALLBACK;
  }

  return {
    MAX_FILES: MAX_FILES,
    MAX_BYTES: MAX_BYTES,
    ALLOWED_MIME: ALLOWED_MIME,
    fileExt: fileExt,
    displayFileName: displayFileName,
    formatFileSize: formatFileSize,
    typeBadge: typeBadge,
    isImageMime: isImageMime,
    fileKey: fileKey,
    validateOne: validateOne,
    validatePublicFiles: validatePublicFiles,
    attachmentErrorMessage: attachmentErrorMessage
  };
});
