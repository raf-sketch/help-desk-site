/* Public-form healthcare privacy helpers.
   Shared by the contact form and Node unit tests. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArkeHealthcare = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var HEALTHCARE_SITE_CODES = [
    "PRECISELY",
    "BLOODWORK",
    "THIRDSPRING",
    "LOWT",
    "PEPTIDE",
    "AMPHA",
    "HEALTHPATH",
    "MYHEALTHWALLET"
  ];
  var SITE_SELECTOR_METADATA = {
    PRECISELY: ["precisely", "precisely skin", "preciselyskin", "preciselyskin.com"],
    BLOODWORK: ["bloodwork", "bloodwork studio", "bloodworkstudio", "bloodworkstudio.com"],
    THIRDSPRING: ["thirdspring", "third spring", "third spring desk"],
    LOWT: ["lowt", "low t", "low-t"],
    PEPTIDE: ["peptide", "peptide doctor", "peptidedoctor", "peptidedoc", "peptide doc"],
    AMPHA: ["ampha"],
    HEALTHPATH: ["healthpath", "health path"],
    MYHEALTHWALLET: ["myhealthwallet", "my health wallet", "healthwallet", "health wallet"]
  };
  var PHI_TERMS = [
    "medicare",
    "patient name",
    "patient names",
    "date of birth",
    "dates of birth",
    "clinical",
    "diagnosis",
    "diagnosed",
    "prescription",
    "medication",
    "pathology",
    "blood test",
    "blood result",
    "health information",
    "medical record"
  ];
  var HEALTHCARE_ATTACH_NOTE = "File attachments are disabled for healthcare platforms to protect patient privacy. Please do not include patient names, Medicare numbers, or clinical details.";
  var PHI_WARNING = "This message may include health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information before you send it.";
  var PHI_BLOCKED_MESSAGE = "This request looks like it includes health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information, then send it again.";
  var ATTACHMENTS_DISABLED_MESSAGE = "File attachments are disabled for this healthcare platform. Please send the request without files.";

  function normaliseSite(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/https?:\/\//g, " ")
      .replace(/\bwww\./g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function compactSite(value) {
    return normaliseSite(value).replace(/\s+/g, "");
  }

  function metadataList(extra) {
    var bag = {};
    var codes = HEALTHCARE_SITE_CODES.slice();
    var key;
    Object.keys(SITE_SELECTOR_METADATA).forEach(function (code) {
      bag[code] = SITE_SELECTOR_METADATA[code].slice();
    });
    if (extra && typeof extra === "object") {
      if (Array.isArray(extra)) {
        extra.forEach(function (row) {
          var code = row && (row.code || row.site_code || row.siteCode);
          var name = row && (row.name || row.site_name || row.siteName);
          if (!code) return;
          code = String(code).toUpperCase();
          if (codes.indexOf(code) < 0 && row && row.is_healthcare === true) codes.push(code);
          if (!bag[code]) bag[code] = [];
          if (name) bag[code].push(String(name));
        });
      } else {
        Object.keys(extra).forEach(function (code) {
          var upper = String(code).toUpperCase();
          var names = extra[code];
          if (codes.indexOf(upper) < 0) codes.push(upper);
          bag[upper] = (bag[upper] || []).concat(Array.isArray(names) ? names : [names]);
        });
      }
    }
    return { codes: codes, names: bag };
  }

  function isHealthcareSite(siteCode, metadata) {
    var raw = String(siteCode == null ? "" : siteCode).trim();
    var packed, compact, listed, i, names, n, token, code;
    if (!raw) return false;
    listed = metadataList(metadata);
    packed = raw.toUpperCase().replace(/[^A-Z0-9]+/g, "");
    compact = compactSite(raw);
    if (listed.codes.indexOf(raw.toUpperCase()) >= 0) return true;
    for (i = 0; i < listed.codes.length; i++) {
      code = listed.codes[i];
      if (packed === String(code).replace(/[^A-Z0-9]+/g, "")) return true;
      names = listed.names[code] || [];
      for (n = 0; n < names.length; n++) {
        token = compactSite(names[n]);
        if (token && (compact === token || compact.indexOf(token) >= 0)) return true;
      }
    }
    return false;
  }

  function containsPhiTerms(text) {
    var lower = String(text == null ? "" : text).toLowerCase();
    var i, term;
    if (!lower.trim()) return false;
    if (/\bmedicare\b/.test(lower)) return true;
    if (/\b(?:dob|d\.o\.b)\b/.test(lower)) return true;
    if (/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-](?:19|20)?\d{2}\b/.test(lower)) return true;
    if (/(?<![\w])\d(?:[ \-]?\d){8,10}(?![\w])/.test(lower)) return true;
    for (i = 0; i < PHI_TERMS.length; i++) {
      term = PHI_TERMS[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
      if (new RegExp("(^|[^a-z])" + term + "([^a-z]|$)").test(lower)) return true;
    }
    return false;
  }

  function submitTicketErrorMessage(status, body) {
    var src = body && typeof body === "object" ? body : {};
    var code = String(src.error == null ? "" : src.error).trim();
    var message = String(src.message == null ? "" : src.message).trim();
    if (status === 422 && code === "phi_blocked") return message || PHI_BLOCKED_MESSAGE;
    if (status === 400 && code === "attachments_disabled") return message || ATTACHMENTS_DISABLED_MESSAGE;
    if (code === "phi_blocked") return message || PHI_BLOCKED_MESSAGE;
    if (code === "attachments_disabled") return message || ATTACHMENTS_DISABLED_MESSAGE;
    return "";
  }

  return {
    HEALTHCARE_SITE_CODES: HEALTHCARE_SITE_CODES,
    SITE_SELECTOR_METADATA: SITE_SELECTOR_METADATA,
    PHI_TERMS: PHI_TERMS,
    HEALTHCARE_ATTACH_NOTE: HEALTHCARE_ATTACH_NOTE,
    PHI_WARNING: PHI_WARNING,
    PHI_BLOCKED_MESSAGE: PHI_BLOCKED_MESSAGE,
    ATTACHMENTS_DISABLED_MESSAGE: ATTACHMENTS_DISABLED_MESSAGE,
    normaliseSite: normaliseSite,
    isHealthcareSite: isHealthcareSite,
    containsPhiTerms: containsPhiTerms,
    submitTicketErrorMessage: submitTicketErrorMessage
  };
});
