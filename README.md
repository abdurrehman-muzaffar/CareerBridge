# CareerBridge 7

CareerBridge connects job discovery, CV writing, spoken interview practice and recruiting. Students and employers have separate workspaces. The hosted edition uses Vercel and Supabase PostgreSQL. The desktop edition runs on a persistent Node.js server with SQLite and optional offline AI models. No API key is needed for the local interview and coaching features.

## Hosted edition

[Open CareerBridge](https://careerbridge-amu.vercel.app) · [Automated checks](https://github.com/abdurrehman-muzaffar/CareerBridge/actions)

Use Chrome or Edge over HTTPS for voice practice. Allow microphone access when prompted. The camera is optional. Choose a role or a job listing, start an interview and pause after each answer to review the transcript. You can switch to typing if transcription is unavailable.

Read [Production operations](docs/DEPLOY.md) for the deployment, configuration, free usage limits, tests and rollback procedure. The hosted release uses browser speech or Gemini with a server speech fallback, Groq transcription and automatic coaching fallback. Use a trusted device. The job and CV excerpts you provide may be sent to AI providers. Camera processing stays in the browser.

## Start the desktop app

1. Install 64-bit **Node.js 24 LTS** version 24.5 or newer. Extract the entire ZIP into a writable folder. Allow at least 5 GB of disk space for packages, cache and models. A modern CPU and at least 8 GB of RAM are recommended.
2. On Windows run **Start-Windows.bat**. On macOS or Linux open a terminal in the extracted CareerBridge folder and run `sh start.sh`. The first launch downloads dependencies from npm and about 1.2 GB of model files from Hugging Face. Later launches reuse the files and check their integrity.
3. Open **http://localhost:3000** directly in Chrome or Edge. Keep the terminal open. Press Ctrl+C to stop the app.

For manual setup, use the following commands in the CareerBridge folder.

```sh
npm ci
npm run setup
npm start
```

If a download is interrupted, retry `npm run setup`. If Hugging Face is unavailable, `npm run build` and `npm start` allow typed practice, CV work and job browsing with reduced AI support. Internet access is required for external jobs and mail. Run `npm run dev` after setup for the Vite development server.

## Find a current opening

The search index reads 55 public feeds when all sources are available. The Pakistan filter includes employer listings from SmartRecruiters and Workable. Use **Source** to narrow the search and **Feed status** to check freshness. The employer feeds refresh every ten minutes, Jobicy, Working Nomads, JobUstad and Arbeitnow hourly, and Remotive every six hours. Greenhouse, Lever and the other public job feeds appear directly in the results. JobUstad RSS entries are notices that can cover multiple vacancies. Check the original employer, deadline and application instructions. Some providers delay listings. A location match does not establish eligibility.

LinkedIn and Indeed open external searches. Mustakbil and Rozee open their own sites. No account login, private API access or automated application is used on those services. Verify the posting and use **Add job** to bring its text into CareerBridge.

## Practice for an actual job

1. In **Find jobs**, select **Pakistan** or search for a city, role or skill. Open a job and check the source. **Add job** accepts an external link and description, including roles found on LinkedIn.
2. Choose **CV match → Tailor my CV**. In **CV Studio**, import selectable PDF text, DOCX or TXT up to 5 MB, or start with the contact fields. Check the parsed sections. Scanned images need OCR elsewhere. In **Content**, add structured projects, education and experience. Add certifications, languages and awards when relevant.
3. Choose **Analyze my CV** to see gaps, unsupported skills and weak bullets. Review proposed changes before keeping them. Verify every fact and number. Save a version for each role, then export PDF or editable Word.
4. In **AI Interview**, select your target or enter a role and description. Choose screening (6 questions), full interview (10) or deep dive (14). Pick a level, interview type and voice. **Test voice** checks playback. Use headphones and allow the microphone on localhost or HTTPS.
5. Wait for **Listening** before speaking. Conversational mode stops after a 2.2-second pause and gives you three seconds to stop automatic submission. Relaxed mode uses a four-second pause and six seconds for review. Click the transcript to edit it. For complete control, disable hands-free. The limit is 105 seconds per answer. Use text if the microphone is unavailable.
6. The interviewer introduces the session, explores your experience, follows up on an answer, presents scenarios and asks for your questions. Feedback appears after the session. Ending early can produce a report for submitted answers. Open **Progress** to revisit scores, transcripts and practice suggestions.
7. Select **Help** outside a live session to ask for guidance. Expand **Sources** to check the instructions. Never put a password, verification code or confidential document into chat.

### Read your ATS score

In **CV Studio**, choose a target job or select **Paste job description** and save the posting. Import a CV or fill in the editor. Choose **Analysis** to see a 100-point estimate. Expand the bars to review each check and use the edit links to jump to that field. The suggested next edit addresses the largest current loss of points. Save a version to track the effect of changes. The download icon next to the score saves the breakdown.

| Category | General CV | Target job with detected skills |
| --- | ---: | ---: |
| Contact and headline | 20 | 14 |
| Sections and dates | 28 | 20 |
| Experience and projects | 34 | 24 |
| Clarity and consistency | 18 | 12 |
| Job fit | — | 30 |

Job fit awards up to 18 points for unique skill matches and 12 for showing those skills in an action-led project or work description. A missing term is a prompt to check the job requirements. Only add experience you can substantiate. The checks use English skill names, common aliases and action verbs. They can miss relevant experience, count an incidental mention or mistake an optional skill for a requirement. Employers use different screening systems. The estimate cannot predict a hiring decision.

**Check exported files** in Analysis generates the PDF and DOCX in memory and extracts their text again. Compare the recovered text with the draft and look for missing fields. The readback is separate from the score. Open the final export to check visual page breaks.

![ATS breakdown with a sample CV](docs/ats.png)

### Make a role-specific CV

Select **Create tailored version** to preview changes to the role, skill order and clearly separated projects. Separate projects with a blank line and start each with a heading like “Library dashboard | SQL”. If the summary is blank, a matching bullet can supply a first draft. The original is stored in **Versions** when you apply edits. Select the target job separately when restoring an older draft.

Under **Format & preview**, choose Classic for a general application, Graduate for education and projects, Ocean for work experience, Ember for project portfolios, Research for academic history, Executive for experienced applicants, Technical for skill-heavy roles or Editorial for a serif layout. Choose Noto Sans, IBM Plex Sans or Source Serif 4. A4 is the default. Letter is also available. Compact, Standard and Relaxed use 10, 10.5 and 11.5 point body text. Use **Check PDF pages** to count the pages of the actual export. Review the final PDF for page breaks. Word can reflow if your device substitutes a font.

In **Analysis → Skill roadmap**, choose a missing or under-supported skill, or add a personal goal. Use the linked free learning material and build a work sample. Check the result, then write a truthful CV bullet and practise explaining it. Mark each step, download a plan or start an interview focused on that skill. Ticking boxes alone never changes a CV or match score.

![CV Studio](docs/studio.png)

### Rehearse with the interviewer

Select a vacancy with detailed requirements and fill in CV Studio before starting. During the introduction, the server retrieves job duties and relevant CV passages. The planner compares questions with up to three recent interviews for the same role. Practice without cloud access uses a local question library. Some prompts can recur, especially for sparse job descriptions.

In **Progress**, open a report and check **Question sources**. Review each transcript against the expected topics and suggested outline. **Show a stronger example** offers an alternative answer to adapt with your own evidence. Check suggestions for accuracy before using them. Scores are practice estimates. They do not establish that an answer is factually correct.

Choose an optional confidence rating and a five or ten second planning pause. Open **Thinking prompt** for an outline. For a second listen, pause automatic submission, then choose **Listen to my recording** while reviewing the transcript. The browser releases the recording when you move to the next question or exit. In the report, open one of the three lowest scoring questions under **Your next rehearsal** to type a revised answer and compare feedback. The original score stays intact. The latest rehearsal per question and confidence ratings appear in the downloaded review.

![Interview setup](docs/setup.png)

## Try both account types privately

With no email provider configured, test addresses must end in **@example.test**. Use unique addresses and a password of at least ten characters. A local inbox inside the registration dialog displays the six-digit code. Test inboxes cannot reset passwords. Use fictional data for these accounts.

1. Select **Employers → Create an employer account**, enter a company name and register with a test address. Post an opening, save a draft or publish it.
2. In another browser profile or private window, select **Student login → Create a student account** with a different email. Add your name and skills in CV Studio. Find the listing under **On CareerBridge** and select **Apply here**.
3. Select the applicant count on a job or filter **Candidates** by opening and hiring stage. Open **Review CV → Analysis** for quotations from the submitted CV and suggested questions. The **Candidate briefing** separates documented skills from points to clarify. Expand **Interview guide** for role-specific prompts and download them for the meeting. Record role-related feedback under **Notes**. Review decisions stay with the employer. No student practice transcripts, scores or camera data are included.
4. Use **Schedule interview** to add a video link, phone instructions or a physical location. Students can open the bell → **Application updates** for shortlist, rejection, offer and other decisions. Open **Interviews** in that inbox for meeting details. The app checks for new activity while open. Invitations also appear under **My jobs → Applications**. Students can accept, suggest another time or decline. Under **Interviews** the employer can reschedule, cancel or record an outcome. Status updates are in the app only. Imported calendar reminders are snapshots. Delete old calendar entries manually if an interview changes.
5. Use **Offer**, **Hired** or **Rejected** to record a decision. These labels update the application and clear any scheduled meeting. Open **Application history** to review status changes, interview times and replies. Private notes stay in the employer account. The offer label records the decision only. No legal offer document is sent.
6. Withdrawal removes the submitted CV, message, private hiring notes and meeting from the app's candidate view. Previously downloaded copies remain with the employer. A withdrawn application cannot be resubmitted to that same opening.

Each email has a fixed role. Company names are self-reported. Email verification does not verify a company's legal identity. For external posts, **Apply now** opens the original listing. Finish the application there and update the personal tracker yourself.

![Employer interview workspace with a fictional candidate](docs/hiring.png)

<img src="docs/invitations.png" alt="Student invitation and response options" width="320">

## Sign in

Select the student or employer workspace, then continue with Google or use your email and password. Only email registration and password reset require a verification code. The latest six-digit code is valid for ten minutes. If you previously used a device key, sign in with the original method or choose **Forgot password?** on the correct account type.

## Connect real email and Google sign-in

Copy `.env.example` to `.env` on the server and restart after editing it. Keep the file private. No sender, password or cloud key is included.

- **Gmail API over HTTPS** works on hosts that block SMTP. Use a dedicated Gmail mailbox for verification codes since recipients see its address. In your Google Cloud project enable Gmail API without activating a paid trial. In Google Auth Platform, add the sender as a test user if the app is in testing. Configure only the `https://www.googleapis.com/auth/gmail.send` permission for this connection. Create a separate Web OAuth client for mail with the exact authorized redirect URI `http://127.0.0.1:38944/oauth2callback`. Set `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` in the private .env. This is separate from the sign-in button.
- Run `npm run connect:gmail`, then open `http://127.0.0.1:38944/start` on the same machine. Select the sender and review the consent screen. The helper verifies refresh access, saves the token in .env and exits. The running server detects a new grant on its next access check when the client settings match. Only the sender needs this consent. Users signing in to CareerBridge never need to grant Gmail access. During external testing Google can expire this grant after seven days. Rerun the helper to reconnect. To disconnect, revoke access in Google Account and remove the mail variables before restarting. Keep all credentials out of the ZIP and Git.
- If the browser cannot return to the local callback, add the exact authorized JavaScript origin `http://127.0.0.1:38944` to the dedicated Gmail client and use `http://127.0.0.1:38944/popup` while the helper runs. Review the permission in Google’s window. Only proceed on a trusted computer. The helper never asks you to paste a code. Close other setup tabs before retrying.
- For Gmail SMTP, enable Google two-step verification on a dedicated sender, create a [Google app password](https://support.google.com/accounts/answer/185833) if available, set `SMTP_USER` to the sender's Gmail address and `SMTP_PASS` to the app password without spaces. Use smtp.gmail.com on port 465. A compatible SMTP provider on port 587 with STARTTLS can also be configured. Use an app password or provider credential instead of your main Google password.
- For the optional Google button, create a Web OAuth client in Google Cloud, add the exact JavaScript origin such as `http://localhost:3000`, and set `GOOGLE_CLIENT_ID`. The server verifies Google's signed credential and audience. A verified Gmail or Workspace identity can register without a separate email code.
- Set `LOCAL_MAIL=off` for real users. Configuring the Gmail API or SMTP, or setting `NODE_ENV=production` also disables the test inbox. Test delivery, spam placement, reset and Google sign-in with your own registered origin before any release.

## Desktop AI and privacy

Where the device has a local English voice, Alex can speak the question immediately. The remaining three voices use Kokoro with pre-rendered greetings and closing remarks. **Turn camera on** enables an optional private preview with a local face framing check. It does not identify you, grade appearance or send video to the server. Camera permission requires HTTPS or localhost.

Kokoro reads questions in three English voices. Whisper Tiny English transcribes speech. MiniLM ranks relevant guidance and job excerpts. Qwen 2.5 1.5B Instruct runs on the server CPU for coaching and help. Local means the computer hosting CareerBridge. In a hosted preview, audio and text travel to that server. First use and CPU generation can take tens of seconds. Background synthesis prepares predictable questions during playback.

When a Groq key is configured, voice practice sends recorded answers to Groq Whisper for transcription, with server Whisper as backup. The server handles the provider order and backup automatically. A previous preference to keep a workspace on the server is honored. Administrators can keep all requests on their server with `AI_LOCAL_ONLY=1`. Camera and microphone permissions are controlled by the browser.

Optional `GEMINI_API_KEY` and `GROQ_API_KEY` enable cloud generation. Coaching runs automatically for CV Analysis and new interview reports. Interview planning can send selected CV excerpts, role details, job duties and recent question excerpts to the configured providers. Analysis and coaching can send relevant answers and CV text. A ChatGPT subscription and OpenAI API key are unnecessary. The ATS checks work independently of the language models. Contact filters cannot catch all personal information. Avoid sensitive data. Employer shortlisting and decisions remain manual. The app tries configured providers in order, then local Qwen, then shows retrieved reference guidance. Check current model availability, pricing and provider data policies. To stay on free tiers, keep billing disabled at both providers and skip paid trials. The app cannot determine your provider billing plan from a key. Free quotas vary. Set `LOCAL_AI=off` to skip Qwen. Voice and retrieval have their own model files.

Guests save work in browser storage. A new student registration transfers the current guest workspace. Existing accounts load their saved workspace. Signed-in work is stored in the server database. Raw recordings and uploaded files are processed in memory. Transcripts, CV text, reports and application snapshots can persist. Protect the database, its backups and this machine. The server listens on all interfaces, so use a trusted network or firewall.

Read [Engineering and verification](docs/ENGINEERING.md) for the architecture, tests, data sources and deployment considerations.
