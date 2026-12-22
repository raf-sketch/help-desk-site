const test = require("node:test");
const assert = require("node:assert/strict");
const health = require("../assets/healthcare-privacy.js");

test("isHealthcareSite matches healthcare codes and selector metadata", () => {
  [
    "PRECISELY",
    "precisely",
    "Precisely Skin",
    "BLOODWORK",
    "Bloodwork Studio",
    "THIRDSPRING",
    "Third Spring",
    "LOWT",
    "Low T",
    "PEPTIDE",
    "Peptide Doctor",
    "AMPHA",
    "HEALTHPATH",
    "Health Path",
    "MYHEALTHWALLET",
    "My Health Wallet",
    "Health Wallet"
  ].forEach((value) => {
    assert.equal(health.isHealthcareSite(value), true, value);
  });
  assert.equal(health.isHealthcareSite("ALIQUOT"), false);
  assert.equal(health.isHealthcareSite("Aliquot"), false);
  assert.equal(health.isHealthcareSite("Arke Online Support"), false);
  assert.equal(health.isHealthcareSite(""), false);
  assert.equal(health.isHealthcareSite(null), false);
  assert.equal(health.isHealthcareSite("CUSTOMCARE", [{ code: "CUSTOMCARE", name: "Custom Care", is_healthcare: true }]), true);
  assert.equal(health.isHealthcareSite("Custom Care", { CUSTOMCARE: ["Custom Care"] }), true);
});

test("containsPhiTerms flags obvious health and patient details", () => {
  assert.equal(health.containsPhiTerms("Please reset the login page"), false);
  assert.equal(health.containsPhiTerms("The patient name is on the report"), true);
  assert.equal(health.containsPhiTerms("Medicare number 2123 45670 1"), true);
  assert.equal(health.containsPhiTerms("date of birth 01/02/1990"), true);
  assert.equal(health.containsPhiTerms("clinical notes from yesterday"), true);
});

test("phi_blocked and attachments_disabled map to plain Australian English", () => {
  assert.equal(
    health.submitTicketErrorMessage(422, { error: "phi_blocked", message: "Health details cannot be accepted." }),
    "Health details cannot be accepted."
  );
  assert.equal(
    health.submitTicketErrorMessage(422, { error: "phi_blocked" }),
    health.PHI_BLOCKED_MESSAGE
  );
  assert.equal(
    health.submitTicketErrorMessage(400, { error: "attachments_disabled" }),
    health.ATTACHMENTS_DISABLED_MESSAGE
  );
  assert.equal(health.submitTicketErrorMessage(500, { error: "server" }), "");
  assert.equal(health.HEALTHCARE_ATTACH_NOTE.includes("File attachments are disabled for healthcare platforms"), true);
  const copy = [
    health.HEALTHCARE_ATTACH_NOTE,
    health.PHI_WARNING,
    health.PHI_BLOCKED_MESSAGE,
    health.ATTACHMENTS_DISABLED_MESSAGE
  ].join(" ");
  assert.equal(copy.includes("\u2014"), false);
  assert.equal(copy.includes("\u2013"), false);
});
