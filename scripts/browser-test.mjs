import { chromium } from "playwright";
import assert from "node:assert/strict";
import { exportCV } from "../server/cv.mjs";
import { blank } from "../src/domain.js";
import { randomUUID } from "node:crypto";
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const p = await browser.newPage({ viewport: { width: 1366, height: 890 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const click = async (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const fill = (name, value) => p.getByLabel(name, { exact: true }).fill(value);
const snap = async (name) => {
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: process.env.SCREENSHOTS + "/" + name + ".png" });
};
const noOverflow = async () =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
p.setDefaultTimeout(60000);
try {
  await p.goto(base);
  await p.locator(".listing").first().waitFor({ timeout: 60000 });
  await snap("explore");
  await fill("Location", "Pakistan");
  await click("Search jobs");
  await p.locator(".listing").first().waitFor();
  assert.match(await p.locator(".listing").first().innerText(), /pakistan/i);
  await click("Reset");
  await click("Save job");
  await click("Track");
  await click("My jobs");
  await p.getByText("Applications (1)").click();
  await p.locator(".tracker select").selectOption("Applied");
  await p.locator(".tracker textarea").fill("Test note");
  await click("Add job");
  await fill("Job title", "Frontend Engineer");
  await fill("Company", "Career test");
  await fill(
    "Job description",
    "Build interfaces using React, TypeScript and JavaScript. Integrate REST APIs.",
  );
  await click("Save job");
  await p.getByText("Saved (2)").click();
  await click("Frontend Engineer");
  await p.locator("dialog").getByText("CV match", { exact: true }).click();
  await click("Tailor my CV");
  await click("Import CV");
  const source = {
    ...blank,
    name: "Jaime Scott",
    role: "Developer",
    education: "CS graduate",
    email: "jamie@example.com",
    skills: "React, JavaScript, SQL",
    projects: "Web tools | 2026\n- Built a tool for 50 users.",
  };
  await p.locator("input[type=file]").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: await exportCV(source, "Classic", "pdf"),
  });
  await click("Import into editor");
  assert.equal(await p.getByLabel("Full name").inputValue(), source.name);
  await click("Create tailored version");
  await click("Apply edits");
  await click("Contact");
  assert.equal(
    await p.getByLabel("Target role").inputValue(),
    "Frontend Engineer",
  );
  await click("Use job title");
  await p.getByLabel("CV template").selectOption("Graduate");
  await p.getByLabel("Typeface").selectOption("Source Serif 4");
  await click("Check PDF pages");
  await p.getByText(/One PDF page/).waitFor();
  await p.getByLabel("Page size").selectOption("Letter");
  await p.getByLabel("Text spacing").selectOption("Compact");
  await p.locator(".paper.Graduate").waitFor();
  for (const width of [360, 768, 1024, 1366]) {
    await p.setViewportSize({ width, height: 890 });
    await noOverflow();
  }
  await click("Save version");
  await snap("studio");
  await click("Content");
  await click("Draft from my skills and projects");
  await click("Use summary");
  await click("Analyze my CV");
  await p.getByText("Missing keywords").waitFor();
  await snap("ats");
  assert.ok(await p.locator(".atsNumber").isVisible());
  assert.equal(await p.locator(".atsBars details").count(), 5);
  assert.equal(
    await p.getByText(/Use local processing|Use automatic AI/).count(),
    0,
  );
  await click("Check exported files");
  await p
    .getByText("DOCX · All filled fields detected")
    .waitFor({ timeout: 30000 });
  assert.ok(await p.getByText("PDF · All filled fields detected").isVisible());
  await p.locator(".atsBars summary").first().click();
  await click("Edit phone");
  assert.ok(
    await p
      .locator("#cv-phone")
      .evaluate((el) => document.activeElement === el),
  );
  await fill("Phone", "+92 300 1112222");
  await click("Analysis");
  const scoreDownload = p.waitForEvent("download");
  await click("Download score report");
  assert.equal((await scoreDownload).suggestedFilename(), "CV-readiness.txt");
  console.log(
    "Live ATS breakdown, edit shortcut, PDF and Word readback and score report passed.",
  );
  await p.getByText("Skill roadmap", { exact: true }).waitFor();
  await p.getByLabel("Personal skill").fill("Docker");
  await click("Add goal");
  await p.getByLabel("Build a work sample").check();
  await p.getByText("1 of 5 complete").waitFor();
  for (const width of [360, 768, 1024, 1366]) {
    await p.setViewportSize({ width, height: 890 });
    await noOverflow();
  }
  await click("Export");
  const dl = p.waitForEvent("download");
  await click("Download DOCX");
  assert.match((await dl).suggestedFilename(), /docx$/);
  await click("AI Interview");
  await p.getByRole("combobox", { name: "Format" }).selectOption("Text");
  await p.getByLabel("How confident do you feel?").selectOption("2");
  await click("Start interview");
  await p.locator(".thinkGuide summary").click();
  for (const width of [360, 768, 1024, 1366]) {
    await p.setViewportSize({ width, height: 890 });
    await noOverflow();
  }
  for (let n = 0; n < 10; n++) {
    await fill(
      "Your answer",
      "I built a React search tool. First I profiled render times, then I implemented a debounce and canceled stale requests because they caused inconsistent results. I tested the change with 100 users and measured latency.",
    );
    await click("Submit answer");
  }
  await p.getByText("Interview report", { exact: true }).waitFor();
  await p.getByLabel(/Confidence after practice/).selectOption("4");
  await p.locator("details:has(.retry4) summary").first().click();
  await p
    .locator(".retry4 textarea")
    .first()
    .fill(
      "At university I built a React search form because students needed accessible results. I tested with three students and fixed keyboard errors after their feedback.",
    );
  await click("Retry this question");
  await p.getByText(/Original .*Rehearsal/).waitFor();
  console.log(
    "Role tailoring, layout, roadmap, confidence and answer retry passed.",
  );
  await click("See progress");
  await snap("progress");
  await p.reload();
  await click("Progress");
  await p.locator(".history button").first().click();
  await p.getByText("Interview report", { exact: true }).waitFor();
  await click("Close");
  console.log(
    "Jobs, application, CV, text interview, reload and history passed",
  );
  if (process.env.TEST_ACCOUNT === "1") {
    const email = randomUUID() + "@example.test",
      password = randomUUID();
    await click("Student login");
    await click("Create a student account");
    await fill("Email", email);
    await fill("Password", password);
    await click("Send verification code");
    const code = await p.locator(".accountIntro h2").innerText();
    await fill("Verification code", code);
    await click("Verify and create account");
    await p.waitForTimeout(1000);
    await p.locator(".profile").click();
    await click("Sign out");
    await click("Student login");
    await fill("Email", email);
    await fill("Password", password);
    await click("Sign in");
    await p.waitForTimeout(700);
    await click("My jobs");
    await p.getByText("Saved (2)").waitFor();
    console.log("Account restoration passed");
  }
  for (const width of [390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const name of ["Find jobs", "CV Studio", "AI Interview", "Progress"]) {
      if (width <= 820) await click("Menu");
      await click(name);
      await noOverflow();
    }
  }
  assert.deepEqual(errors, []);
  console.log("Viewport checks passed");
} catch (e) {
  console.error(
    await p
      .locator("body")
      .innerText()
      .then((t) => t.slice(-900)),
  );
  await snap("failed");
  throw e;
} finally {
  await browser.close();
}
