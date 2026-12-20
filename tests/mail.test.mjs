import assert from "node:assert/strict";
import test from "node:test";
import {
  mailMode,
  sendCode,
  gmailScope,
  checkProductionGrant,
} from "../server/mail.mjs";
const env = {
  GMAIL_CLIENT_ID: "client",
  GMAIL_CLIENT_SECRET: "secret",
  GMAIL_REFRESH_TOKEN: "refresh",
};
const info = { email: "test@example.org", code: "191867", purpose: "register" };
test("Gmail mode is available only with complete configuration", () => {
  assert.equal(mailMode({}), "off");
  assert.equal(mailMode({ ...env, GMAIL_REFRESH_TOKEN: "" }), "off");
  assert.equal(mailMode(env), "gmail");
  assert.equal(mailMode({ SMTP_USER: "test", SMTP_PASS: "password" }), "smtp");
});
test("Gmail uses a scoped token and sends one fixed verification message", async () => {
  const calls = [];
  await sendCode(info, env, async (url, options) => {
    calls.push(url);
    if (calls.length === 1) {
      assert.equal(options.body.get("grant_type"), "refresh_token");
      return Response.json({ access_token: "token", scope: gmailScope });
    }
    assert.equal(options.headers.Authorization, "Bearer token");
    const text = Buffer.from(
      JSON.parse(options.body).raw,
      "base64url",
    ).toString();
    assert.ok(
      text.startsWith(
        "To: test@example.org\r\nSubject: Your CareerBridge verification code",
      ),
    );
    assert.ok(text.includes("registration code is 191867"));
    return Response.json({ id: "sent" });
  });
  assert.deepEqual(calls, [
    "https://oauth2.googleapis.com/token",
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
  ]);
});
test("Invalid grant, recipient injection and Gmail rejection fail closed", async () => {
  await assert.rejects(
    sendCode(info, env, async () => new Response("", { status: 401 })),
    /authorization failed/,
  );
  await assert.rejects(
    sendCode(
      { ...info, email: "test@example.org\r\nCc: other@example.org" },
      env,
      async () => {
        throw Error();
      },
    ),
    /Invalid recipient/,
  );
  await assert.rejects(
    sendCode(info, env, async (url) =>
      url.includes("oauth2")
        ? Response.json({ access_token: "test", scope: gmailScope })
        : new Response("", { status: 403 }),
    ),
    /did not confirm/,
  );
});

test("production Gmail setup checks refresh lifetime on grant and refresh", () => {
  const normal = { scope: gmailScope, expires_in: 3599 };
  const testing = { ...normal, refresh_token_expires_in: 604800 };
  assert.doesNotThrow(() => checkProductionGrant(normal, normal));
  assert.throws(() => checkProductionGrant(testing, normal), /time-limited/);
  assert.throws(() => checkProductionGrant(normal, testing), /time-limited/);
  assert.throws(
    () => checkProductionGrant(normal, { scope: gmailScope + " profile" }),
    /send-only/,
  );
});
