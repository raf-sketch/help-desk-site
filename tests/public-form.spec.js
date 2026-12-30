const { test, expect } = require("@playwright/test");

const turnstileStub = `
window.turnstile = {
  render: function (el) {
    var node = typeof el === "string" ? document.querySelector(el) : el;
    if (node && !node.querySelector('[name="cf-turnstile-response"]')) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "cf-turnstile-response";
      input.value = "test-token";
      node.appendChild(input);
    }
    return "stub";
  },
  reset: function () {}
};
`;

async function stubTurnstile(page) {
  await page.route("https://challenges.cloudflare.com/**", async (route) => {
    const type = route.request().resourceType();
    if (type === "script") {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: turnstileStub
      });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
}

async function openForm(page) {
  await stubTurnstile(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Contact us", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => typeof window.turnstile)).toBe("object");
}

test("healthcare sites hide attachments and show a PHI warning", async ({ page }) => {
  await openForm(page);
  await expect(page.locator("#attach-wrap")).toBeVisible();
  await expect(page.locator("#attachments")).toBeEnabled();
  await page.locator("#site").fill("Aliquot");
  await expect(page.locator("#attach-wrap")).toBeVisible();
  await expect(page.locator("#health-attach-note")).toBeHidden();

  await page.locator("#site").fill("Precisely Skin");
  await expect(page.locator("#attach-wrap")).toBeHidden();
  await expect(page.locator("#attachments")).toBeDisabled();
  await expect(page.locator("#health-attach-note")).toBeVisible();
  await expect(page.locator("#health-attach-note")).toHaveText("File attachments are disabled for healthcare platforms to protect patient privacy. Please do not include patient names, Medicare numbers, or clinical details.");

  await page.locator("#msg").fill("The patient name and Medicare number are on the report.");
  await expect(page.locator("#phi-warn")).toBeVisible();
  await expect(page.locator("#phi-warn")).toContainText("patient names, Medicare numbers");
  expect(await page.locator("#health-attach-note").evaluate((node) => node.innerHTML === node.textContent)).toBe(true);
});

test("public form shows the phi_blocked error on HTTP 422", async ({ page }) => {
  await openForm(page);
  await page.route("https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1/submit-ticket", async (route) => {
    await route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({
        error: "phi_blocked",
        message: "This request looks like it includes health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information, then send it again."
      })
    });
  });
  await page.locator("#site").fill("Bloodwork Studio");
  await page.locator("#role").selectOption("Other");
  await page.locator("#type").selectOption("Website down");
  await page.locator("#msg").fill("Need help signing in to the reports page.");
  await page.locator("#email").fill("alex@example.com");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator("#err")).toBeVisible();
  await expect(page.locator("#err")).toHaveText("This request looks like it includes health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information, then send it again.");
  expect(await page.locator("#err").evaluate((node) => node.innerHTML === node.textContent)).toBe(true);
  await expect(page.locator("#success")).toBeHidden();
});

test("non-healthcare sites keep the file attachment picker", async ({ page }) => {
  await openForm(page);
  await page.locator("#site").fill("Aliquot");
  await expect(page.locator("#attach-wrap")).toBeVisible();
  await expect(page.locator("#attachments")).toBeEnabled();
  await expect(page.locator("#dropzone")).toBeVisible();
});
