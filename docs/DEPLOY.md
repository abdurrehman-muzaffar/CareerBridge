# Production operations

Use a personal, noncommercial Vercel Hobby project with a Supabase Free database. Never enable paid usage to avoid a quota. Providers may pause or limit a free service. Free hosting has no uptime guarantee.

## First deployment

1. Use a dedicated Supabase project. Apply the SQL files in supabase/migrations once, in order. Keep the careerbridge schema outside Data API exposed schemas. All application tables have row security and no client grants. The public RPC accepts only named operations. Its private dispatcher requires a high-entropy server token.
2. Generate a random 32-byte hex string with a password manager. Store it in CAREERBRIDGE_DB_TOKEN. Insert only its lowercase SHA-256 hex digest into careerbridge.access_key(fingerprint) as the database administrator. Hash the UTF-8 text exactly, without a trailing newline. Never put the token in the SQL editor. For rotation, add the new digest first, change the Vercel secret, redeploy, verify the new release and remove the old digest.
3. Create a private-source Vercel project or use the existing careerbridge-amu project. Use Node 24, Vite and the main branch. Production variables are SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, CAREERBRIDGE_DB_TOKEN, GOOGLE_CLIENT_ID, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GEMINI_API_KEY, GEMINI_MODEL and GROQ_API_KEY. Use Vercel production secrets. Never prefix credentials with VITE_. Do not grant development or untrusted preview deployments access to production. For staging, configure independent credentials and migrate a separate database.
4. Add the exact HTTPS production origin without a path to the Google sign-in web client. The Gmail send-only client is separate. A Google OAuth project in external testing can expire the sender grant after seven days. Use the local connection helper to renew it and update the Vercel production secret before redeployment. Anyone receiving a verification code sees the Gmail sender address.
5. Keep the local test inbox disabled. The Supabase adapter disables it automatically. The private preview database is never uploaded. Production starts empty. Treat CVs, transcripts, account records, server logs and backups as private. Use restricted admin access and a retention and deletion process before any wider rollout.

## Gmail sender lifetime

Google issues seven-day refresh grants for external apps in Testing that request Gmail send access. Repeatedly refreshing the hourly access token cannot extend a fixed refresh deadline. Check Google Auth Platform → Audience for the CareerBridge project. The publisher must complete Branding, including the homepage and /privacy.html, and put the app in production before authorizing the administrator's mailbox.

1. Keep the existing credential in place while obtaining a new one. From a trusted local checkout, configure the Gmail client in a private .env and run `npm run connect:gmail -- --production`. Open `http://127.0.0.1:38944/popup` in the browser on the same machine and consent to sending mail only. The Gmail client must allow that exact origin without the path.
2. The helper validates the send-only scope and performs an immediate refresh. It rejects an explicit refresh expiry on either response before saving. A one-hour access token is expected. Absence of a scheduled expiry does not guarantee indefinite access. Check the Google project's publishing status independently.
3. Store the resulting GMAIL_REFRESH_TOKEN as a sensitive production-only variable on the existing Vercel project. Never paste it in chat, GitHub or a log. Deploy the release and run `node scripts/check-production.mjs`. This checks whether the sender can refresh without emailing anybody.
4. The owner can revoke the grant at any time. Credential changes, inactivity and Google policies can also invalidate it. If this happens, repeat the setup. No paid scheduler or automated consent flow is needed.

## Release checks

GitHub Actions checks main and pull requests. Vercel runs its own isolated test gate before it builds the frontend, then prepares the initial public job index. The test runner removes production credentials and uses memory-only SQLite. The production release at https://careerbridge-amu.vercel.app was deployed directly from a clean set of tracked source files. A direct deploy does not link GitHub. GitHub Actions automatically tests pushes to main and pull requests.

### Future releases

Choose one of the following options to avoid duplicate builds.

* For a direct release, use an authenticated Vercel CLI from a clean checkout. Run `npx vercel@69.4.0 link`, choose the existing careerbridge-amu project under arumza786-1749 and confirm the project ID against the workflow before running `npx vercel@69.4.0 deploy --prod`. Check the site with `node scripts/check-production.mjs`. This read-only test checks configuration and data without sending a message or creating a user.
* For push-to-deploy without storing a Vercel token in GitHub, connect the repository owner to the correct Vercel login. Grant the Vercel app access only to CareerBridge. In the existing Vercel project open Settings → Git, connect the repository and select main. Leave CAREERBRIDGE_AUTO_DEPLOY unset. Vercel runs its own build checks independently of GitHub. The git.deploymentEnabled rules in vercel.json allow automatic builds only for main. Pull requests still run GitHub tests without creating unconfigured preview deployments.
* For GitHub Actions deployment after CI without the Git integration, use a time-limited deployment token scoped as narrowly as Vercel allows. Under Settings → Secrets and variables → Actions add VERCEL_TOKEN as a repository **secret**. Add CAREERBRIDGE_AUTO_DEPLOY with value true as a repository **variable**. The deployment job is disabled until this variable is set. Run the Verify CareerBridge workflow on main to test. Never share the token in chat, source files, or plain variables. Only allow trusted maintainers to edit workflows or push to main. Revoke the token when switching to native integration.

Check free quotas before releasing. Do not enable paid overages. If the post-deployment check fails, inspect the deployment and promote the last known good version from Vercel. The script does not roll back automatically.

Test /api/health, /api/jobs, /api/access and /api/voice. Check signup with an authorized test mailbox. Confirm role separation and application visibility with separate profiles. Test microphone, camera framing, voice playback, transcriptions and PDF/Word round trips. Inspect logs for error codes without recording CV text, transcripts, passwords, codes or secrets. Revert a faulty commit or promote a previously verified deployment. Database changes are independent. Use additive migrations and test backward compatibility before promotion.

## How the hosted version works

The static UI uses a same-origin Node function in Mumbai. Vercel has no persistent writable application filesystem. PostgreSQL stores accounts, session and verification digests, workspace JSON, applications, invitations, private notes, hiring history, read receipts and quota counters. The app checks the authenticated role and ownership on the server. The database handles uniqueness, single-use verification, optimistic revisions and meeting conflict serialization. The server token is privileged and must stay private. The mailbox has per-IP and daily limits across instances. AI endpoints have per-IP limits. Limits protect capacity but cannot guarantee third-party availability.

Device speech is preferred where available. Other interviewer voices use Gemini TTS and an eSpeak fallback. Groq Whisper Turbo transcribes audio with Whisper large as backup. A transcription outage leaves transcript editing and typed practice available. Hosted retrieval uses term overlap, role-specific scenarios and answer criteria. Gemini and Groq provide generative coaching. The server falls back to retrieved guidance if needed. The large offline Kokoro, Whisper, MiniLM and Qwen weights are available in the separate desktop installation only. AI providers may process job and CV excerpts, audio and transcripts. Camera images stay in the browser.

The first index comes from public sources at build time. Active requests refresh job feeds in the background with per-source intervals. The cache is per running instance. Data can differ across instances, and provider downtime can temporarily omit jobs. Entries over 24 hours old are excluded. No paid scheduler is required. Keep uploads below 4 MB on Vercel to leave room for the platform request limit.
