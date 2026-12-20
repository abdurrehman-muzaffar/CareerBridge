import { chromium } from "playwright";
import assert from "node:assert/strict";
// Isolated test profile. No account sign-in or external credential submission.
const base = process.env.BASE_URL || "http://localhost:3000";
if (new URL(base).hostname !== "localhost") throw Error("Use a local server");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const page = await browser.newPage();
  await page.route("**/api/access", (route) =>
    route.fulfill({
      json: {
        google: "test.apps.googleusercontent.com",
        sandbox: false,
        email: true,
      },
    }),
  );
  let available = false;
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    available
      ? route.fulfill({
          contentType: "application/javascript",
          body: `window.google={accounts:{id:{initialize(config){if(!config.client_id)throw Error()},renderButton(div){div.textContent='Mock Google widget'}}}}`,
        })
      : route.abort(),
  );
  await page.goto(base);
  const click = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 8000 });
  await click("Student login");
  await page
    .getByText(/Google Sign-In couldn’t load/)
    .waitFor({ timeout: 8000 });
  assert.ok(await page.getByLabel("Email", { exact: true }).isEnabled());
  assert.equal(
    await page
      .getByText(/Use a passkey|Email me a sign-in code|Continue with Apple/i)
      .count(),
    0,
  );
  await click("Forgot password?");
  await page.getByText("Send verification code").waitFor();
  await click("Back to sign in");
  available = true;
  await click("Create a student account");
  await page.getByText("Mock Google widget").waitFor({ timeout: 8000 });
  await page.keyboard.press("Escape");
  await click("Employers");
  await click("Create an employer account");
  await page.getByText("Mock Google widget").waitFor({ timeout: 8000 });
  assert.ok(await page.getByLabel("Company name").isVisible());
  console.log(
    "Email fallback and restored Google widget for both registration types passed using an isolated test provider.",
  );
} finally {
  await browser.close();
}
