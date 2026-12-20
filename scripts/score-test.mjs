import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://localhost:3311";
if (
  new URL(base).hostname !== "localhost" ||
  !(await (await fetch(base + "/api/access")).json()).sandbox
)
  throw Error("Run with an isolated local server");
for (const [name, status] of [
  ["api/login-code", 404],
  ["api/passkeys/options", 404],
  ["api/apple/options", 404],
  ["api/code", 400],
]) {
  const res = await fetch(base + "/" + name, {
    method: "POST",
    headers: { "X-CareerBridge": "1", "content-type": "application/json" },
    body: JSON.stringify({
      role: "student",
      purpose: "login",
      email: "demo@example.test",
    }),
  });
  assert.equal(res.status, status);
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await browser.newPage();
  await p.goto(base);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("CV Studio");
  await click("Paste job description");
  await p.getByLabel("Job title", { exact: true }).fill("Frontend Developer");
  await p.getByLabel("Company", { exact: true }).fill("Practice team");
  await p
    .getByLabel("Job description", { exact: true })
    .fill("Build interfaces using React and TypeScript.");
  await click("Save job");
  await p.locator(".atsOverview").waitFor();
  await click("Import CV");
  await p
    .getByLabel("CV text")
    .fill(
      "Sample Applicant\nFrontend Developer\nexample@example.test\nEducation\nBS Computer Science 2027\nSkills\nReact, TypeScript, SQL\nProjects\nBuilt React forms for 23 students.",
    );
  await click("Import into editor");
  await click("Review");
  assert.equal(await p.locator(".atsBars details").count(), 5);
  const before = Number(await p.locator(".atsNumber strong").innerText());
  await click("Content");
  await p
    .locator("#cv-projects")
    .fill(
      "Built React forms for 23 students.\nTested TypeScript validation with missing form values.",
    );
  await click("Analyze my CV");
  const after = Number(await p.locator(".atsNumber strong").innerText());
  assert.ok(after > before);
  await p.setViewportSize({ width: 360, height: 750 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(
    "Simplified auth routes, pasted target, mobile score and evidence update passed",
    before,
    after,
  );
} finally {
  await browser.close();
}
