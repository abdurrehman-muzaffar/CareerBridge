// Administrator-only setup. The public app never exposes a sender configuration endpoint.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { OAuth2Client } from "google-auth-library";
import {
  exchangeToken,
  gmailScope,
  checkProductionGrant,
} from "../server/mail.mjs";
const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET } = process.env;
if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET)
  throw Error("Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env first");
const redirect = "http://127.0.0.1:38944/oauth2callback";
const state = randomBytes(32).toString("hex");
const client = new OAuth2Client(GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, redirect);
const { codeVerifier, codeChallenge } =
  await client.generateCodeVerifierAsync();
const authorization = client.generateAuthUrl({
  scope: gmailScope,
  access_type: "offline",
  prompt: "select_account consent",
  state,
  code_challenge: codeChallenge,
  code_challenge_method: "S256",
  include_granted_scopes: false,
});
let used = false;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("X-Frame-Options", "DENY");
  if (req.headers.host !== "127.0.0.1:38944" || used)
    return res.writeHead(403).end("Invalid request");
  const url = new URL(req.url, redirect);
  const origin = new URL(redirect).origin;
  if (req.method === "GET" && url.pathname === "/start")
    return res.writeHead(302, { Location: authorization }).end();
  if (req.method === "GET" && url.pathname === "/popup") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'nonce-" +
        state +
        "' https://accounts.google.com; style-src 'unsafe-inline' https://accounts.google.com; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com; frame-ancestors 'none'",
    );
    return res.end(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>CareerBridge · Gmail setup</title>
    <style>body{background:#f4f6fa;color:#1b2844;font:17px/1.6 system-ui}main{max-width:500px;margin:12vh auto;padding:42px;border-radius:24px;background:white;box-shadow:0 10px 40px #18315a12}button{background:#163364;color:white;border:0;border-radius:12px;font:600 16px system-ui;padding:14px 20px;cursor:pointer}button:disabled{opacity:.6}b{color:#be4823}</style>
    <main><b>CareerBridge · Administrator</b><h1>Connect Gmail</h1>
    <p>Use your Gmail address to send verification and password reset codes. This asks for permission to send mail only. Recipients will see your email address.</p>
    <button disabled id="connect">Continue with Google</button><p id="result" role="status">Loading Google…</p></main>
    <script src="https://accounts.google.com/gsi/client"></script><script nonce="${state}">
    const result=document.getElementById("result"), button=document.getElementById("connect");
    function error(){button.disabled=false;result.textContent="Connection incomplete. Allow the popup and try again."}
    async function send(r){
      if(!r.code)return error();
      result.textContent="Checking the send-only permission…";
      try{const response=await fetch('/grant',{method:'POST',headers:{'X-CareerBridge-Setup':'${state}','Content-Type':'text/plain'},body:r.code});
      result.textContent=await response.text();button.hidden=response.ok;button.disabled=response.ok;}catch{error()}
    }
    if(window.google?.accounts?.oauth2){
    const auth=google.accounts.oauth2.initCodeClient({client_id:${JSON.stringify(GMAIL_CLIENT_ID)},scope:${JSON.stringify(gmailScope)},ux_mode:"popup",include_granted_scopes:false,select_account:true,callback:send,error_callback:error});
    button.onclick=()=>{button.disabled=true;result.textContent="Review permission in the Google window.";auth.requestCode()};
    button.disabled=false;result.textContent="Ready to connect."}else{result.textContent="Google could not load. Reload to try again."}
    </script></html>`);
  }
  const popup =
    req.method === "POST" &&
    url.pathname === "/grant" &&
    req.headers.origin === origin &&
    req.headers["x-careerbridge-setup"] === state;
  if (
    !popup &&
    (req.method !== "GET" ||
      url.pathname !== "/oauth2callback" ||
      url.searchParams.get("state") !== state)
  )
    return res.writeHead(403).end("Invalid session");
  used = true;
  try {
    let code = popup ? "" : url.searchParams.get("code");
    if (popup)
      for await (const chunk of req) {
        code += chunk;
        if (code.length > 4096) throw Error();
      }
    if (!code) throw Error();
    const token = await exchangeToken({
      grant_type: "authorization_code",
      code,
      ...(popup
        ? { redirect_uri: origin }
        : { code_verifier: codeVerifier, redirect_uri: redirect }),
    });
    if (!token.refresh_token)
      throw Error("Gmail offline permission was unavailable.");
    if (token.scope !== gmailScope)
      throw Error("Gmail send-only scope required.");
    const refreshed = await exchangeToken({
      grant_type: "refresh_token",
      refresh_token: token.refresh_token,
    });
    if (process.argv.includes("--production"))
      checkProductionGrant(token, refreshed);
    const saved = readFileSync(".env", "utf8")
      .replace(/^GMAIL_REFRESH_TOKEN=.*$/gm, "")
      .trimEnd();
    const temp = ".env." + randomBytes(14).toString("hex");
    writeFileSync(
      temp,
      saved +
        "\nGMAIL_REFRESH_TOKEN=" +
        JSON.stringify(token.refresh_token) +
        "\n",
      { mode: 0o600, flag: "wx" },
    );
    renameSync(temp, ".env");
    res.end(
      "CareerBridge Gmail sender connected. You may close this tab. No message was sent.",
    );
    console.log(
      "Send-only credential verified and saved. Restart CareerBridge.",
    );
  } catch (error) {
    console.error(
      "Sender connection stopped.",
      error.name,
      error.message.startsWith("Gmail")
        ? error.message
        : "Grant unavailable or cancelled.",
    );
    res
      .writeHead(400)
      .end(
        "Gmail sender was not connected. Only grant permission to send email. Run setup again if needed.",
      );
    used = false;
  } finally {
    if (used) {
      server.close();
      clearTimeout(timer);
    }
  }
});
const timer = setTimeout(() => server.close(), 2700000);
server.listen(38944, "127.0.0.1", () =>
  console.log(
    "Open http://127.0.0.1:38944/popup with an authorized origin or http://127.0.0.1:38944/start on this computer within 45 minutes. Select the Gmail account that should send verification codes.",
  ),
);
