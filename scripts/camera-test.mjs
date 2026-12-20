import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage();
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 250));
  });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(process.env.BASE_URL || "http://localhost:3311");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("AI Interview");
  await click("Turn camera on");
  await p.waitForFunction(
    () =>
      /Move into view|unavailable/i.test(
        document.querySelector(".selfView b").textContent,
      ),
    null,
    { timeout: 25000 },
  );
  console.log(await p.locator(".selfView b").innerText());
  assert.equal(await p.locator(".selfView b").innerText(), "Move into view");
  const track = await p.evaluateHandle(
    () => document.querySelector("video").srcObject.getTracks()[0],
  );
  await click("Turn camera off");
  await p.waitForFunction((t) => t.readyState === "ended", track);
  console.log(
    "Camera detector loaded, empty frame identified and video track stopped.",
  );
} finally {
  await browser.close();
}
