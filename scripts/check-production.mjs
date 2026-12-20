// Public, read-only probes. Do not create accounts, spend AI quota or send mail.
import assert from "node:assert/strict";
const origin = "https://careerbridge-amu.vercel.app";
async function check(path, asJson = true) {
  const response = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200, path + " HTTP " + response.status);
  return asJson ? response.json() : response.text();
}
assert.match(await check("/", false), /CareerBridge/);
const health = await check("/api/health");
assert.ok(health.ok && health.storage === "postgres");
const access = await check("/api/access");
assert.ok(
  access.email && !access.sandbox,
  "Check production mail authorization",
);
assert.ok((await check("/api/voice")).fast, "No hosted transcription");
assert.equal((await check("/api/coach")).providers.length, 2);
assert.ok(Array.isArray(await check("/api/community")), "Database read failed");
const { jobs } = await check("/api/jobs");
assert.ok(jobs.length > 0, "No public job data");
console.log(
  "Public UI, database, mail configuration, AI configuration and job feed passed.",
);
