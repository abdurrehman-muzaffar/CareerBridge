import nodemailer from "nodemailer";

export const gmailScope = "https://www.googleapis.com/auth/gmail.send";
const endpoint = "https://oauth2.googleapis.com/token";
export function mailMode(env = process.env) {
  if (env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN)
    return "gmail";
  if (env.SMTP_USER && env.SMTP_PASS) return "smtp";
  return "off";
}
export async function exchangeToken(
  fields,
  env = process.env,
  request = fetch,
) {
  const response = await request(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID,
      client_secret: env.GMAIL_CLIENT_SECRET,
      ...fields,
    }),
  });
  if (!response.ok)
    throw Error("Gmail authorization failed. Reconnect the sender.");
  const tokens = await response.json();
  if (
    !tokens.access_token ||
    (tokens.scope && !tokens.scope.split(" ").includes(gmailScope))
  )
    throw Error("Gmail send permission missing.");
  return tokens;
}

// A normal access token expires hourly. A time-limited *refresh* grant
// requires a human to reconnect, even when the app refreshes it regularly.
export function checkProductionGrant(...responses) {
  for (const grant of responses) {
    if (grant.scope !== gmailScope)
      throw Error("Gmail send-only scope required.");
    if (grant.refresh_token_expires_in != null)
      throw Error(
        "Gmail returned a time-limited refresh grant. Keep the existing sender and check the Google OAuth audience.",
      );
  }
}

export async function sendCode(
  { email, code, purpose },
  env = process.env,
  request = fetch,
) {
  if (!/^[^\s@<>:,;]+@[^\s@<>:,;]+$/.test(email) || !/^\d{6}$/.test(code))
    throw Error("Invalid recipient or code");
  const subject = "Your CareerBridge verification code";
  const text =
    "Your CareerBridge " +
    (purpose === "register" ? "registration" : "password reset") +
    " code is " +
    code +
    ". It expires in 10 minutes. Never share it. If you did not request this, ignore this message.";
  switch (mailMode(env)) {
    case "gmail": {
      const { access_token } = await exchangeToken(
        { grant_type: "refresh_token", refresh_token: env.GMAIL_REFRESH_TOKEN },
        env,
        request,
      );
      const raw = Buffer.from(
        [
          "To: " + email,
          "Subject: " + subject,
          "MIME-Version: 1.0",
          "Content-Type: text/plain; charset=UTF-8",
          "",
          text,
        ].join("\r\n"),
      ).toString("base64url");
      const r = await request(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
          headers: {
            Authorization: "Bearer " + access_token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ raw }),
        },
      );
      if (!r.ok || !(await r.json()).id)
        throw Error("Gmail did not confirm delivery.");
      return;
    }
    case "smtp": {
      const smtp = nodemailer.createTransport({
        host: env.SMTP_HOST || "smtp.gmail.com",
        port: Number(env.SMTP_PORT || 465),
        secure: Number(env.SMTP_PORT || 465) === 465,
        requireTLS: true,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 12000,
        socketTimeout: 20000,
      });
      await smtp.sendMail({ from: env.SMTP_USER, to: email, subject, text });
      return;
    }
    default:
      throw Error("Email is not configured");
  }
}

// The local OAuth helper writes the sender grant atomically. Accept a new
// grant only from the same configured client, never from an HTTP request.
import { readFileSync, statSync } from "node:fs";
import { parseEnv } from "node:util";
let modified,
  check,
  expires = 0;
export function refreshSender() {
  const env = process.env;
  if (!env.GMAIL_CLIENT_ID || !env.GMAIL_CLIENT_SECRET) return;
  try {
    const stamp = statSync(".env").mtimeMs;
    if (stamp === modified) return;
    const saved = parseEnv(readFileSync(".env", "utf8"));
    if (
      saved.GMAIL_CLIENT_ID === env.GMAIL_CLIENT_ID &&
      saved.GMAIL_CLIENT_SECRET === env.GMAIL_CLIENT_SECRET &&
      saved.GMAIL_REFRESH_TOKEN
    ) {
      env.GMAIL_REFRESH_TOKEN = saved.GMAIL_REFRESH_TOKEN;
      expires = 0;
    }
    modified = stamp;
  } catch {}
}
export function senderReady() {
  refreshSender();
  if (mailMode() !== "gmail") return mailMode() === "smtp";
  if (Date.now() >= expires) {
    expires = Date.now() + 120000;
    check = exchangeToken({
      grant_type: "refresh_token",
      refresh_token: process.env.GMAIL_REFRESH_TOKEN,
    }).then(
      () => true,
      () => {
        expires = Date.now() + 30000;
        return false;
      },
    );
  }
  return check;
}
