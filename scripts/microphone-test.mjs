// Test Chrome's actual media capture path without a physical microphone.
import { chromium } from "playwright";
import { writeFile, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const url = process.env.BASE_URL || "http://localhost:3000";
const data = await fetch(url + "/api/voice/speak", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-CareerBridge": "1" },
  body: JSON.stringify({
    voice: "am_michael",
    text: "I built a search feature using React. I compared render times before and after my changes. Our tests showed a thirty percent improvement.",
  }),
});
assert.ok(data.ok);
// Hosted voices emit PCM16 at 24 or 22.05 kHz, desktop voices emit float32.
const raw = Buffer.from(await data.arrayBuffer());
assert.equal(raw.toString("ascii", 0, 4), "RIFF");
assert.equal(raw.readUInt16LE(22), 1);
const rate = raw.readUInt32LE(24);
const offset = raw.indexOf("data", 36) + 8;
assert.ok(offset >= 44 && rate > 0);
const bits = raw.readUInt16LE(34);
assert.ok(bits === 16 || bits === 32);
const count = (raw.length - offset) / (bits / 8);
const samples = Math.floor((count * 48000) / rate);
const output = Buffer.alloc(44 + samples * 2 + 48000 * 2 * 7);
output.write("RIFF");
output.writeUInt32LE(output.length - 8, 4);
output.write("WAVEfmt ", 8);
output.writeUInt32LE(16, 16);
output.writeUInt16LE(1, 20);
output.writeUInt16LE(1, 22);
output.writeUInt32LE(48000, 24);
output.writeUInt32LE(96000, 28);
output.writeUInt16LE(2, 32);
output.writeUInt16LE(16, 34);
output.write("data", 36);
output.writeUInt32LE(output.length - 44, 40);
for (let i = 0; i < samples; i++) {
  const j = Math.floor((i * rate) / 48000);
  const v =
    bits === 32
      ? raw.readFloatLE(offset + j * 4) * 32767
      : raw.readInt16LE(offset + j * 2);
  output.writeInt16LE(Math.min(32767, Math.max(-32767, v)), 44 + i * 2);
}
await mkdir("data", { recursive: true });
const file = path.resolve("data", "voice-test-" + process.pid + ".wav");
await writeFile(file, output);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" + file,
  ],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/voice/")) console.log(r.status(), r.url());
  });
  await page.goto(url);
  await page.getByRole("button", { name: "AI Interview", exact: true }).click();
  await page
    .getByPlaceholder("e.g. Frontend engineer")
    .fill("Frontend Engineer");
  await page.getByRole("combobox", { name: "Length" }).selectOption("6");
  await page.getByRole("button", { name: "Start interview" }).click();
  await page
    .getByText("Interview report", { exact: true })
    .waitFor({ timeout: 580000 });
  const answers = await page.locator("blockquote").allTextContents();
  assert.equal(answers.length, 6);
  for (const answer of answers) assert.match(answer, /search feature/i);
  assert.deepEqual(errors, []);
  console.log(
    "Six turns of speech, microphone capture, automatic submission and feedback passed.",
  );
} finally {
  await browser.close();
  await unlink(file);
}
