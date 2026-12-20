import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://localhost:3311";
if (
  !["localhost", "127.0.0.1"].includes(new URL(base).hostname) ||
  !(await (await fetch(base + "/api/access")).json()).sandbox
)
  throw Error("Use a local test database and the test inbox");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const company = await browser.newPage(),
  student = await browser.newPage(),
  id = randomUUID().slice(0, 8);
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function create(p, employer) {
  p.setDefaultTimeout(30000);
  await p.goto(base);
  await click(p, employer ? "Employers" : "Student login");
  await click(
    p,
    employer ? "Create an employer account" : "Create a student account",
  );
  if (employer) await p.getByLabel("Company name").fill("Test Company");
  await p
    .getByLabel("Email", { exact: true })
    .fill((employer ? "hr" : "student") + id + "@example.test");
  await p.getByLabel("Password", { exact: true }).fill(randomUUID());
  await click(p, "Send verification code");
  await p
    .getByLabel("Verification code")
    .fill(await p.locator(".accountIntro h2").innerText());
  await click(p, "Verify and create account");
  await p.locator("dialog").waitFor({ state: "hidden" });
}
try {
  await create(company, true);
  await click(company, "Post a job");
  const title = "Junior Web Developer " + id;
  for (const [name, v] of Object.entries({
    title,
    location: "Lahore, Pakistan",
    requirements: "React, JavaScript",
    description:
      "Build and test accessible React user interfaces for student applications.",
  }))
    await company.locator("[name=" + name + "]").fill(v);
  await click(company, "Publish job");
  await company.getByText("Published", { exact: true }).waitFor();
  await create(student, false);
  await click(student, "CV Studio");
  await student.getByLabel("Full name").fill("Sam Student");
  await click(student, "Content");
  await student.getByLabel("Skills", { exact: true }).fill("React, CSS");
  await click(student, "Find jobs");
  await student.getByRole("button", { name: /On CareerBridge/ }).click();
  await student.getByLabel("Job title, skill or company").fill(title);
  await click(student, "Search jobs");
  await click(student, "Apply here");
  await click(student, "Submit application");
  await student.locator("dialog").waitFor({ state: "hidden" });
  await company.reload();
  await click(company, "Candidates");
  await company.getByText("Sam Student", { exact: true }).waitFor();
  await click(company, "Review CV");
  await company.locator("dialog").getByText("React, CSS").waitFor();
  await click(company, "Analysis");
  await company.getByText("Evidence for this role").waitFor();
  await company.getByText("Candidate briefing").waitFor();
  await click(company, "Notes");
  await company.getByLabel("Hiring notes").fill("Private project review");
  await click(company, "Save notes");
  await company.locator("dialog").getByText("Notes saved").waitFor();
  await click(company, "Close");
  const moved = company.waitForResponse(
    (r) =>
      r.url().includes("api/applications/") && r.request().method() === "PUT",
  );
  await company.getByLabel("Candidate status").selectOption("Shortlisted");
  assert.ok((await moved).ok());
  await student.locator(".inboxBell b").waitFor({ timeout: 40000 });
  await click(student, "Application updates");
  await student.locator("dialog .notification5.unread").waitFor();
  await click(student, "Mark all read");
  await student.locator(".inboxBell b").waitFor({ state: "hidden" });
  await click(student, "Close");
  await student.reload();
  await student.locator(".inboxBell").waitFor();
  assert.equal(await student.locator(".inboxBell b").count(), 0);
  await click(student, "My jobs");
  await student.getByText("Applications (1)").click();
  await student
    .locator("span.score")
    .filter({ hasText: "Shortlisted" })
    .waitFor();
  await click(company, "Schedule interview");
  await company
    .locator("[name=start]")
    .fill(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16));
  await company.getByLabel("Meeting link").fill("https://example.org/room");
  await click(company, "Share invitation");
  await company
    .locator("dialog")
    .getByText("Invitation shared in My jobs")
    .waitFor();
  await click(company, "Close");
  await student.reload();
  await student.locator(".alert5").click();
  await student.locator("dialog .meeting").waitFor();
  for (const width of [390, 768, 1280]) {
    await student.setViewportSize({ width, height: 880 });
    assert.ok(
      await student
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    if (process.env.SNAPSHOTS)
      await student.screenshot({ path: "../invite5-" + width + ".png" });
  }
  await click(student, "Accept interview");
  await student.getByText("Accepted", { exact: true }).waitFor();
  assert.ok(
    !(await student.locator("body").innerText()).includes(
      "Private project review",
    ),
  );
  await company.reload();
  await click(company, "Interviews");
  await company.getByText("Accepted", { exact: true }).waitFor();
  for (const width of [1280, 390]) {
    await company.setViewportSize({ width, height: 880 });
    if (process.env.SNAPSHOTS)
      await company.screenshot({
        path: "../employer-" + width + ".png",
        fullPage: true,
      });
    assert.ok(
      await company.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    );
  }
  console.log(
    "Private notes, interview invitation and candidate RSVP synced across two accounts.",
  );
  company.on("dialog", (dialog) => dialog.accept());
  await click(company, "Manage interview");
  await company
    .locator("[name=start]")
    .fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16));
  await click(company, "Update invitation");
  await company
    .locator("dialog")
    .getByText("Invitation shared in My jobs")
    .waitFor();
  await company.locator("dialog .trail summary").click();
  await company
    .locator("dialog .trail")
    .getByText("Interview rescheduled")
    .waitFor();
  await click(company, "Close");
  await student.reload();
  await click(student, "My jobs");
  await student.getByText("Applications (1)").click();
  await click(student, "Accept interview");
  await student.getByText("Accepted", { exact: true }).waitFor();
  await company.reload();
  await click(company, "Candidates");
  await click(company, "Review CV");
  await click(company, "Make offer");
  await company.getByRole("button", { name: "Mark hired" }).waitFor();
  await click(company, "Mark hired");
  await company
    .locator("dialog .score")
    .filter({ hasText: "Hired" })
    .first()
    .waitFor();
  await student.reload();
  await click(student, "My jobs");
  await student.getByText("Applications (1)").click();
  await student.getByText("Hired", { exact: true }).first().waitFor();
  await student.locator(".trail summary").click();
  await student.locator(".trail").getByText("Offer", { exact: true }).waitFor();
  assert.ok(
    !(await student.locator("body").innerText()).includes(
      "Private project review",
    ),
  );
  console.log(
    "Reschedule, reacceptance, offer, hire and private timeline isolation passed.",
  );
  await click(student, "Help center");
  await click(student, "My microphone isn’t working");
  await student.locator("dialog .reply summary").waitFor();
  console.log(
    "Two independent accounts, publication, search, application, CV review, shortlist, status sync and help passed.",
  );
} catch (e) {
  for (const p of [student, company])
    console.log((await p.locator("body").innerText()).slice(-650));
  throw e;
} finally {
  await browser.close();
}
