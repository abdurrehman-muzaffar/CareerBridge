# Engineering and verification

See [Production operations](DEPLOY.md) for the hosted architecture. The following details describe the desktop runtime and shared application logic.

## Request flow

The React client uses the same origin as the Express API. Vite builds the browser assets. The API serves files from dist, keeps the external job cache in memory, and uses Node's SQLite driver for account and hiring records. The application starts from `server/index.mjs`.

| Area | Implementation | Behavior |
| --- | --- | --- |
| Search | server/jobs.mjs and src/Jobs.tsx | Reads up to 55 feeds through Greenhouse, Ashby, Lever, Workable, SmartRecruiters, Jobicy, Working Nomads, JobUstad, Arbeitnow and Remotive. Adds jobs published on CareerBridge. |
| Hiring | server/store.mjs, src/Hiring.tsx and src/Updates.tsx | Permanent student or employer role, ownership checks, CV snapshots and stage updates with a student inbox. |
| Identity | server/store.mjs, server/mail.mjs and src/Access.tsx | Google or email and password, signup verification and password reset. |
| CV | src/Studio.tsx, src/Readiness.tsx, src/CVTools.tsx, src/Roadmap.tsx, src/resume.js, src/domain.js and server/cv.mjs | Import, structured sections, rule-based review, target match, automatic AI feedback, eight shared PDF and DOCX layouts, three typefaces, PDF page counting and skill plans. |
| Conversation | server/panel.mjs, server/adaptive.mjs, server/interview.mjs and src/Interview.tsx | Plans a role-specific sequence and evaluates completed responses at the end. |
| Audio | src/Host.tsx, src/audio.ts, public/microphone.js and server/inference.mjs | Animated SVG host, amplitude-driven mouth movement, AudioWorklet capture, speech synthesis and transcription. |
| Retrieval and generation | server/coach.mjs, server/intelligence.mjs, server/llm.mjs and src/Coach.tsx | Ranks job passages and coaching or help guides, drafts advice and shows the sources. |

## Search behavior

The current feeds include Creative Chaos, Inbox Business Technologies, CEQUENS, Educative, Motive and Careem, along with international employers including Stripe, Airbnb, MongoDB and Cloudflare. Review [Greenhouse](https://developers.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) for posting formats. Workable uses the public account widget. No LinkedIn login or private scraping is used.

The scheduler starts every ten minutes with four board workers. Arbeitnow, Working Nomads, JobUstad and Jobicy have one-hour cache intervals. Remotive has a six-hour interval. SmartRecruiters is filtered to public Pakistan listings and uses two detail workers per board. Listings without descriptions link to their source. Manual refresh is limited to one attempt per 30 seconds. If a board fails, its last successful records may remain for up to 24 hours. Job counts and availability vary. Titles, locations and descriptions can imply seniority or work mode. Verify eligibility, dates and application status with the source. A direct CareerBridge job must be published and within any UTC deadline to accept applications.

The match percentage divides the number of detected requested skills found in the CV by the number of detected skills in the posting. The dictionary handles aliases and has limited coverage. A missing score means insufficient information. Match and CV scores are coaching signals, not predictions of hiring outcomes.

## CV scoring and file checks

The deterministic analysis in src/domain.js recalculates a general or targeted rubric whenever the draft or selected target changes. Each check earns an integer number of points. Saved versions are rescored with the same job as the open draft. The target title and contact fields are excluded from skill matching. Canonical aliases and unique requirements limit duplicate credit. The separate career readiness calculation uses general CV quality to avoid double-counting job fit. See the README for category weights and limitations.

The export endpoint accepts inspect=true to extract a generated PDF or DOCX using the same worker as the importer. It checks each filled field against normalized text, ignoring case, spacing and bullet marks, and returns the recovered text for review. This tests text recovery, not the behavior of any third-party ATS. Very long documents can hit the importer's 15-page PDF or 45,000-character text limits.

The server tries the next provider for invalid CV suggestions, unsupported numeric claims and detected new tools in bullet rewrites. A failed model chain produces evidence-based editing guidance. These checks cannot verify every claim. The writer still reviews each proposed change before applying it.

## Interview and retrieval design

The server retrieves three job passages and up to three CV excerpts to plan the interview during the introduction. It supplies the role, level, focus, selected evidence, question categories and recent question excerpts to configured text providers. It checks the generated JSON, criteria, overlap with recent sessions and sensitive terms. If generation fails or returns too few valid questions, it tries the backup provider. Local-only planning uses a library with CV and duty prompts. Introductory and closing turns stay scripted. A follow-up draws on the previous answer. The library is finite and novelty is best effort.

The session keeps the validated question, answer outline and concept groups together for reporting and rehearsal. These data are client-held practice materials. Employers cannot use the resulting scores as verified assessments. The employer briefing independently retrieves evidence from the submitted CV on the server. It does not send the candidate CV to a cloud model.

Kokoro produces WAV speech. The browser prepares the next known question while playing the current one. Answer-dependent prompts wait for the transcript. The microphone opens after playback. The client trims silence and sends 16 kHz PCM to the server for English Whisper inference. Errors can be corrected before submission. CPU latency, accents, device permissions and room noise affect results. Separate child processes serialize synthesis and transcription or retrieval. This isolates native model failures and lets the next question render during recognition. Shared greeting and closing clips were created using Kokoro and can be regenerated with `node scripts/render-voices.mjs` if ffmpeg is installed.

At completion the server reconstructs each question from its context. Semantic similarity and concept matching contribute 40 points for relevance, 35 for coverage and 25 for structure. The closing question has its own rubric. Repetition, very short answers and irrelevant content can reduce credit. The total is the mean across submitted answers. The app does not infer emotions, judge accents or prove technical correctness. The generated debrief is separate from the score.

Retrieval-augmented generation uses normalized MiniLM embeddings and lexical overlap to rank snippets in memory. The small corpus uses exact comparisons and needs no external vector database. CV and interview prompts use selected excerpts and evidence, while help uses product documentation. Common email, phone and URL patterns are filtered, but text can still contain personal information. Review generated content for accuracy. CV rewrites with detected unsupported tools or measurements can be rejected. The student confirms edits.

Cloud requests use configured providers automatically unless the server sets AI_LOCAL_ONLY=1 or an older workspace has a saved privacy preference. Text clients can send remote=false and voice clients can use ?fast=0. The default order is Gemini 3.5 Flash-Lite, GPT-OSS 120B on Groq, server-local Qwen, then source guidance. A failed, truncated or empty request advances to the next available provider. HTTP 429 triggers a cooldown of at least one minute for that provider. Quotas and free tiers are controlled by each vendor. Secrets stay in server environment variables. The AI debrief uses selected examples and condensed session evidence. Questions and practice scores are computed separately from generated feedback. Rehearsals reuse the question and previous turns.

### Model sources

The archive includes the [BlazeFace short-range face detector](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) used by MediaPipe locally. npm installs the WebAssembly files. Other model weights download at setup. The setup script verifies SHA-256 checksums. Check each model card and licensing terms before redistribution.

- [Kokoro 82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)
- [Whisper Tiny English](https://huggingface.co/Xenova/whisper-tiny.en)
- [MiniLM L6 v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2)
- [Qwen 2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), Q4_K_M

## Accounts and storage

The users table stores email, immutable role, company name, verification status, password hash and a versioned workspace. Passwords use salted scrypt. Opaque sessions use HTTP-only SameSite cookies with a 30-day lifetime and the Secure flag on HTTPS. The server stores digests of session tokens and salted verification codes. Six-digit codes expire in ten minutes, have five attempts and are bound to one email, role and purpose. Resending requires one minute. A successful password reset invalidates prior sessions.

SQLite stores job ownership and application records independently from student workspace JSON. Changing a client-side role field grants no permissions. Each application is unique to a candidate and job. The employer can only retrieve candidates for its own job. Students retain up to 12 CV versions and 40 interview reports. Guest storage is browser-specific. A stale account revision returns HTTP 409. Copy unsaved changes before reloading that tab.

## Verification

Use a disposable database for browser tests. After setup, run the following in a POSIX shell. For Windows set equivalent environment variables with PowerShell. If Chromium is already installed, set CHROMIUM_PATH to its executable instead of downloading Playwright's browser.

```sh
npm test
npm run test:voice
npx playwright install chromium
PORT=3311 DB_FILE=:memory: LOCAL_AI=off GOOGLE_CLIENT_ID=test.apps.googleusercontent.com node --use-env-proxy server/index.mjs
```

In a second terminal, run these commands with both Gmail API and SMTP settings absent and the local inbox enabled.

```sh
export BASE_URL=http://localhost:3311
TEST_ACCOUNT=1 npm run test:browser
node scripts/access-test.mjs
node scripts/score-test.mjs
npm run test:marketplace
npm run test:microphone
```

The browser suite needs live job feeds. The marketplace test creates two isolated browser profiles and a disposable test vacancy. The microphone test uses generated English audio through Chromium's virtual device for a six-answer session. Allow several minutes on CPU. It cannot establish how well a particular headset, accent or network will perform. The provider fallback test simulates rate limits. Mail tests use an injected delivery function and simulated HTTPS responses. The Gmail sender setup runs separately on loopback, with a one-time OAuth state, PKCE, and a send-only scope. The app uses the Gmail API whenever configured and otherwise can use SMTP. Delivery failures never expose real codes to the browser. The popup alternative uses Google Identity Services with a per-run request header and checks the origin before exchanging a code. Use `node --env-file=.env --use-env-proxy scripts/provider-test.mjs` to test both cloud providers with fictional CV and transcript excerpts. This uses four requests from your quotas. Run `node scripts/camera-test.mjs` with BASE_URL set to the isolated localhost test origin. Use a test GOOGLE_CLIENT_ID on the isolated server for scripts/access-test.mjs so that Google scripts are allowed by the content security policy. This widget test uses a mocked Google response. The browser test checks the score breakdown, field navigation, file readback and report download.

SQLite migrations add the private notes, meeting and history columns without replacing existing candidates. Scheduling validates HTTPS links and UTC timestamps. A database trigger rejects overlapping active slots for a company account or a candidate. Each invitation has a distinct ID to reject responses to older invitations. Withdrawal removes the application snapshot, private notes and invitation. The student endpoint omits hiring notes. A single version-checked update stores status, invitation and up to 60 timeline entries. Legacy applications show the original filing date and last recorded status. Withdrawal clears this history.

## Hosting boundary

This version targets one long-running server with a persistent filesystem. The default database is data/careerbridge.sqlite. Do not copy a development database, test credentials or .env into a public repository. The local server and in-memory rate limits are intended for private use.

