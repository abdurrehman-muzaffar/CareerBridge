import { remoteStore, rpc } from "./postgres.mjs";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { mailMode, sendCode, senderReady, refreshSender } from "./mail.mjs";
export { sendCode };
import { OAuth2Client } from "google-auth-library";
import { skills, blank } from "../src/domain.js";
if (!remoteStore) mkdirSync("data", { recursive: true });
export const db = remoteStore
  ? null
  : new DatabaseSync(process.env.DB_FILE || "data/careerbridge.sqlite");
if (db) {
  db.exec(`PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BLOB,state TEXT DEFAULT '{}',revision INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT REFERENCES users(email) ON DELETE CASCADE,expires INTEGER);`);
  const cols = db.prepare("PRAGMA table_info(users)").all();
  for (const [key, type] of Object.entries({
    role: "TEXT NOT NULL DEFAULT 'student'",
    company: "TEXT NOT NULL DEFAULT ''",
    verified: "INTEGER NOT NULL DEFAULT 0",
  })) {
    if (!cols.some((c) => c.name === key))
      db.exec("ALTER TABLE users ADD COLUMN " + key + " " + type);
  }
  db.exec(`
CREATE TRIGGER IF NOT EXISTS locked_role BEFORE UPDATE OF role ON users WHEN old.role<>new.role BEGIN SELECT RAISE(ABORT,'Immutable account role'); END;
CREATE TABLE IF NOT EXISTS codes(email TEXT PRIMARY KEY,role TEXT,purpose TEXT,salt TEXT,hash TEXT,expires INTEGER,attempts INTEGER);
CREATE TABLE IF NOT EXISTS openings(id TEXT PRIMARY KEY, owner TEXT REFERENCES users(email), state TEXT, job TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS applications(id TEXT PRIMARY KEY,opening TEXT REFERENCES openings(id),candidate TEXT REFERENCES users(email),cv TEXT,note TEXT,stage TEXT,created INTEGER,updated INTEGER, UNIQUE(opening,candidate));
CREATE TABLE IF NOT EXISTS viewed(application TEXT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE, seen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS by_candidate ON applications(candidate);
CREATE INDEX IF NOT EXISTS by_owner ON openings(owner);
`);
  const appCols = db.prepare("PRAGMA table_info(applications)").all();
  for (const key of ["notes", "meeting", "history"])
    if (!appCols.some((c) => c.name === key))
      db.exec(
        "ALTER TABLE applications ADD COLUMN " +
          key +
          " TEXT NOT NULL DEFAULT ''",
      );
  db.exec("CREATE INDEX IF NOT EXISTS by_opening ON applications(opening)");
}

function statement(name, sql) {
  if (db) return db.prepare(sql);
  async function call(params) {
    const rows = await rpc(
      name,
      params.map((v) => (Buffer.isBuffer(v) ? v.toString("hex") : v)),
    );
    if (name === "credentials" && rows[0]?.hash)
      rows[0].hash = Buffer.from(rows[0].hash, "hex");
    return rows;
  }
  return {
    get: async (...params) => (await call(params))[0],
    all: (...params) => call(params),
    run: async (...params) => ({ changes: await call(params) }),
  };
}
const token = () => randomBytes(32).toString("hex");
const digest = (t) => createHash("sha256").update(t).digest("hex");
const session = (req) =>
  digest(req.headers.cookie?.match(/(?:^|; *)cbid=([a-f0-9]{64})/)?.[1] || "");
const fields = "email,role,company,verified,revision,state";
const get = async (req) =>
  !req.headers.cookie?.includes("cbid=")
    ? null
    : await statement(
        "session",
        "SELECT " +
          fields +
          " FROM users JOIN sessions USING(email) WHERE id=? AND expires>?",
      ).get(session(req), Date.now());
const payload = (row) => (row ? { ...row, state: JSON.parse(row.state) } : {});
const roles = z.enum(["student", "employer"]);
const address = z.string().trim().toLowerCase().email().max(254);
const identity = z.object({
  email: address,
  role: roles,
  purpose: z.enum(["register", "reset"]).default("register"),
});
const authSchema = identity.extend({
  password: z.string().min(10).max(160),
  register: z.boolean(),
  company: z.string().trim().max(90).default(""),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});
const allowed = (role) => async (req, res, next) => {
  const user = await get(req);
  if (!user || user.role !== role)
    return res
      .status(403)
      .json({ error: "Sign in with a " + role + " account to continue." });
  req.user = user;
  next();
};
const env = process.env;
const gmail = () => mailMode() !== "off";
const sandbox = () =>
  !remoteStore &&
  env.NODE_ENV !== "production" &&
  !gmail() &&
  env.LOCAL_MAIL !== "off";
async function useCode(email, role, purpose, code) {
  if (remoteStore)
    return !!code && (await rpc("redeem", [email, role, purpose, code]));
  const item = await statement("code", "SELECT * FROM codes WHERE email=?").get(
    email,
  );
  if (
    !item ||
    item.role !== role ||
    item.purpose !== purpose ||
    item.expires <= Date.now() ||
    item.attempts <= 0
  )
    return false;
  await statement(
    "decrement",
    "UPDATE codes SET attempts=attempts-1 WHERE email=?",
  ).run(email);
  if (
    !code ||
    !timingSafeEqual(
      Buffer.from(item.hash),
      Buffer.from(digest(item.salt + code)),
    )
  )
    return false;
  await statement("consume", "DELETE FROM codes WHERE email=?").run(email);
  return true;
}
async function enter(req, res, email) {
  const value = token(),
    maxAge = 30 * 86400000;
  await statement("prune", "DELETE FROM sessions WHERE expires<=? OR id=?").run(
    Date.now(),
    session(req),
  );
  await statement("new_session", "INSERT INTO sessions VALUES(?,?,?)").run(
    digest(value),
    email,
    Date.now() + maxAge,
  );
  res.cookie("cbid", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure || req.headers["x-forwarded-proto"] === "https",
    maxAge,
  });
  res.json(
    payload(
      await statement(
        "user",
        "SELECT " + fields + " FROM users WHERE email=?",
      ).get(email),
    ),
  );
}
async function create(params, body, salt, hash, verified) {
  const { email, role, company } = params;
  const state =
    role === "student"
      ? z.record(z.string(), z.unknown()).parse(body.state || {})
      : {};
  return (
    await statement(
      "register",
      "INSERT OR IGNORE INTO users(email,role,company,verified,salt,hash,state) VALUES(?,?,?,?,?,?,?)",
    ).run(
      email,
      role,
      role === "employer" ? company : "",
      verified,
      salt,
      hash,
      JSON.stringify(state),
    )
  ).changes;
}
export function account(app, deliver = sendCode) {
  const authLimit = rateLimit({
    windowMs: 600000,
    limit: 40,
    message: { error: "Please wait before trying again." },
  });
  app.get("/api/access", async (req, res) =>
    res.json({
      email: await senderReady(),
      sandbox: sandbox(),
      google: env.GOOGLE_CLIENT_ID || "",
    }),
  );
  app.get("/api/me", async (req, res) => res.json(payload(await get(req))));
  app.post(
    "/api/code",
    rateLimit({ windowMs: 600000, limit: 16 }),
    async (req, res) => {
      const { email, role, purpose } = identity.parse(req.body);
      refreshSender();
      const preview =
        sandbox() && email.endsWith("@example.test") && deliver === sendCode;
      if (preview && purpose === "reset")
        return res.status(403).json({
          error:
            "The test inbox cannot reset passwords. Register another test address.",
        });
      if (!preview && !gmail() && deliver === sendCode)
        return res.status(503).json({
          error:
            "Verification emails are temporarily unavailable. Try Google if offered, or sign in with your existing password.",
        });
      const old = remoteStore
        ? null
        : await statement("code", "SELECT * FROM codes WHERE email=?").get(
            email,
          );
      if (old && old.expires > Date.now() + 540000)
        return res
          .status(429)
          .json({ error: "Wait one minute before requesting another code." });
      const code = String(randomInt(100000, 1000000)),
        salt = token();
      if (!remoteStore)
        await statement(
          "clear_codes",
          "DELETE FROM codes WHERE expires<=?",
        ).run(Date.now());
      const reservation = await statement(
        "save_code",
        "INSERT OR REPLACE INTO codes VALUES(?,?,?,?,?,?,?)",
      ).run(
        email,
        role,
        purpose,
        salt,
        digest(salt + code),
        Date.now() + 600000,
        5,
      );
      if (!reservation.changes)
        return res
          .status(429)
          .json({
            error: "Please wait before requesting a new verification code.",
          });
      try {
        if (!preview) await deliver({ email, role, purpose, code });
        res.json(preview ? { localCode: code } : { sent: true });
      } catch {
        await statement(
          "cancel_code",
          "DELETE FROM codes WHERE email=? AND salt=?",
        ).run(email, salt);
        res.status(502).json({
          error:
            "The mail provider could not deliver this code. Check sender settings and try again.",
        });
      }
    },
  );
  app.post("/api/auth", authLimit, async (req, res) => {
    const params = authSchema.parse(req.body);
    const { email, role, password, company, code, purpose, register } = params;
    if (register && role === "employer" && company.length < 2)
      return res.status(400).json({ error: "Enter your company name." });
    if (register && purpose !== "register")
      return res.status(400).json({ error: "Check the sign-in method." });
    const old = await statement(
      "credentials",
      "SELECT salt,hash,role FROM users WHERE email=?",
    ).get(email);
    const salt =
      register || purpose === "reset" ? token() : old?.salt || token();
    const hash = await promisify(scrypt)(password, salt, 64);
    if (register || purpose === "reset") {
      if (!(await useCode(email, role, purpose, code)))
        return res.status(400).json({
          error:
            "Incorrect or expired code. Request a new one after five attempts.",
        });
      if (purpose === "reset") {
        if (!old || role !== old.role)
          return res
            .status(403)
            .json({ error: "Check your email and account type." });
        if (!remoteStore)
          await statement("revoke", "DELETE FROM sessions WHERE email=?").run(
            email,
          );
        await statement(
          "reset",
          "UPDATE users SET salt=?,hash=?,verified=? WHERE email=?",
        ).run(salt, hash, email.endsWith("@example.test") ? 0 : 1, email);
      } else if (
        !(await create(
          params,
          req.body,
          salt,
          hash,
          email.endsWith("@example.test") ? 0 : 1,
        ))
      )
        return res.status(409).json({
          error:
            "This email already belongs to an account. Use its original sign-in page.",
        });
    } else if (
      !old ||
      !old.hash ||
      !timingSafeEqual(hash, old.hash) ||
      old.role !== role
    )
      return res
        .status(401)
        .json({ error: "Check your account type, email and password." });
    await enter(req, res, email);
  });
  app.post("/api/google", authLimit, async (req, res) => {
    if (!env.GOOGLE_CLIENT_ID)
      return res
        .status(503)
        .json({ error: "Google sign-in is not configured." });
    const { role, register, company, credential } = z
      .object({
        role: roles,
        register: z.boolean(),
        company: z.string().trim().max(90).default(""),
        credential: z.string().max(6000),
      })
      .parse(req.body);
    const ticket = await new OAuth2Client()
      .verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID })
      .catch(() => null);
    const claim = ticket?.getPayload();
    if (
      !claim?.email ||
      !claim.email_verified ||
      (!claim.hd && !claim.email.endsWith("@gmail.com"))
    )
      return res
        .status(401)
        .json({ error: "Use a verified Gmail or Google Workspace identity." });
    const email = address.parse(claim.email);
    if (register) {
      if (role === "employer" && company.length < 2)
        return res
          .status(400)
          .json({ error: "Enter your company name first." });
      if (!(await create({ email, role, company }, req.body, null, null, 1)))
        return res
          .status(409)
          .json({ error: "This account already exists. Sign in instead." });
    } else if (
      (
        await statement(
          "verified",
          "SELECT role FROM users WHERE email=? AND verified=1",
        ).get(email)
      )?.role !== role
    )
      return res
        .status(403)
        .json({ error: "Choose the original account type or register first." });
    await enter(req, res, email);
  });
  app.put("/api/me", allowed("student"), async (req, res) => {
    const { state, revision } = z
      .object({
        state: z.record(z.string(), z.unknown()),
        revision: z.number().int(),
      })
      .parse(req.body);
    const done = await statement(
      "sync",
      "UPDATE users SET state=?,revision=revision+1 WHERE email=? AND revision=?",
    ).run(JSON.stringify(state), req.user.email, revision);
    if (!done.changes)
      return res.status(409).json({
        error: "Your workspace changed in another tab. Reload before editing.",
      });
    res.json({ revision: revision + 1 });
  });
  app.post("/api/logout", async (req, res) => {
    await statement("logout", "DELETE FROM sessions WHERE id=?").run(
      session(req),
    );
    res.clearCookie("cbid").json({});
  });
  marketplace(app);
}
const field = (min, max) => z.string().trim().min(min).max(max);
const schema = z.object({
  title: field(3, 120),
  location: field(2, 130),
  level: z.enum(["Internship", "Entry level", "Mid-level", "Senior"]),
  type: z.enum(["Internship", "Full-time", "Part-time", "Contract"]),
  mode: z.enum(["Remote", "Hybrid", "On-site"]),
  description: field(50, 16000),
  pay: field(0, 100).default(""),
  deadline: z.iso.date().or(z.literal("")).default(""),
  requirements: field(2, 500),
  state: z.enum(["Draft", "Published", "Closed"]),
});
const visible =
  "state='Published' AND (COALESCE(json_extract(job,'$.deadline'),'')='' OR json_extract(job,'$.deadline')>=date('now'))";
export async function localJobs() {
  return (
    await statement(
      "published",
      "SELECT job FROM openings WHERE " + visible + " ORDER BY created DESC",
    ).all()
  ).map((r) => JSON.parse(r.job));
}
function events(a) {
  if (a.stage === "Withdrawn") return [];
  if (a.history) return JSON.parse(a.history);
  return [
    { at: a.created, label: "Applied" },
    ...(a.stage === "Applied"
      ? []
      : [{ at: a.updated, label: a.stage + " (last recorded status)" }]),
  ];
}
function marketplace(app) {
  const employer = allowed("employer"),
    student = allowed("student");
  app.get("/api/employer", employer, async (req, res) => {
    const jobs = (
      await statement(
        "openings",
        "SELECT job,state FROM openings WHERE owner=? ORDER BY created DESC",
      ).all(req.user.email)
    ).map((r) => ({ ...JSON.parse(r.job), state: r.state }));
    const applications = (
      await statement(
        "applicants",
        "SELECT a.* FROM applications a JOIN openings o ON o.id=a.opening WHERE o.owner=? ORDER BY updated DESC",
      ).all(req.user.email)
    ).map((a) => ({
      ...a,
      candidate: a.stage === "Withdrawn" ? "" : a.candidate,
      cv: JSON.parse(a.cv),
      meeting: a.meeting ? JSON.parse(a.meeting) : null,
      history: events(a),
    }));
    res.json({ jobs, applications });
  });
  app.post("/api/employer/jobs", employer, async (req, res) => {
    const { state, ...input } = schema.parse(req.body);
    if (
      state === "Published" &&
      input.deadline &&
      input.deadline < new Date().toISOString().slice(0, 10)
    )
      return res.status(400).json({ error: "Choose a future deadline." });
    const old = req.body.id
      ? await statement(
          "opening",
          "SELECT job FROM openings WHERE id=? AND owner=?",
        ).get(req.body.id, req.user.email)
      : null;
    if (req.body.id && !old)
      return res.status(404).json({ error: "Opening not found." });
    const id = req.body.id || "cb-" + token().slice(0, 18);
    const job = {
      ...input,
      id,
      company: req.user.company,
      source: "CareerBridge",
      date: old ? JSON.parse(old.job).date : new Date().toISOString(),
      skills: skills(
        input.title + " " + input.requirements + " " + input.description,
      ),
      description: input.description,
    };
    if (old)
      await statement(
        "edit",
        "UPDATE openings SET state=?,job=? WHERE id=? AND owner=?",
      ).run(state, JSON.stringify(job), id, req.user.email);
    else
      await statement("publish", "INSERT INTO openings VALUES(?,?,?,?,?)").run(
        id,
        req.user.email,
        state,
        JSON.stringify(job),
        Date.now(),
      );
    res.json({ id });
  });
  app.post("/api/applications", student, async (req, res) => {
    const { id, note, cv } = z
      .object({
        id: z.string(),
        note: field(0, 1800),
        cv: z.object(
          Object.fromEntries(
            Object.keys(blank).map((k) => [k, z.string().max(15000)]),
          ),
        ),
      })
      .parse(req.body);
    if (!cv.name.trim() || !cv.skills.trim())
      return res
        .status(400)
        .json({ error: "Add your name and skills in CV Studio first." });
    if (
      !(await statement(
        "active",
        "SELECT id FROM openings WHERE id=? AND " + visible,
      ).get(id))
    )
      return res
        .status(409)
        .json({ error: "This role is no longer accepting applications." });
    const done = await statement(
      "apply",
      "INSERT OR IGNORE INTO applications(id,opening,candidate,cv,note,stage,created,updated) VALUES(?,?,?,?,?,?,?,?)",
    ).run(
      token(),
      id,
      req.user.email,
      JSON.stringify(cv),
      note,
      "Applied",
      Date.now(),
      Date.now(),
    );
    if (!done.changes)
      return res
        .status(409)
        .json({ error: "You already applied for this role." });
    res.json({ ok: true });
  });
  app.get("/api/applications", student, async (req, res) =>
    res.json(
      (
        await statement(
          "submissions",
          "SELECT a.id,a.stage,a.updated,a.created,a.meeting,a.history,COALESCE((SELECT seen FROM viewed v WHERE v.application=a.id),0) AS readThrough,o.job FROM applications a JOIN openings o ON o.id=a.opening WHERE a.candidate=? ORDER BY a.updated DESC",
        ).all(req.user.email)
      ).map((a) => ({
        ...a,
        meeting: a.meeting ? JSON.parse(a.meeting) : null,
        history: events(a),
        job: JSON.parse(a.job),
      })),
    ),
  );
  app.post("/api/applications/read", student, async (req, res) => {
    const rows = z
      .array(
        z.object({
          id: z.string().max(120),
          at: z.number().int().nonnegative(),
        }),
      )
      .max(500)
      .parse(req.body.rows);
    const owned = statement(
      "own",
      "SELECT stage,history,updated,created FROM applications WHERE id=? AND candidate=?",
    );
    const put = statement(
      "viewed",
      "INSERT INTO viewed(application,seen) VALUES(?,?) ON CONFLICT(application) DO UPDATE SET seen=MAX(seen,excluded.seen)",
    );
    if (remoteStore) {
      await rpc("mark_read", [req.user.email, rows]);
      return res.json({ ok: true });
    }
    for (const { id, at } of rows) {
      const a = await owned.get(id, req.user.email);
      if (a && events(a).some((e) => e.at === at)) await put.run(id, at);
    }
    res.json({ ok: true });
  });
  const meetingInput = z.object({
    start: z.number().int().positive().max(8640000000000000),
    minutes: z.number().int().min(10).max(180),
    mode: z.enum(["Video", "In person", "Phone"]),
    place: field(2, 500).refine((v) => !/[\r\n]/.test(v)),
    agenda: field(0, 900).default(""),
  });
  const updates = z
    .object({
      stage: z
        .enum([
          "Applied",
          "Shortlisted",
          "Interviewing",
          "Offer",
          "Rejected",
          "Hired",
        ])
        .optional(),
      notes: field(0, 5000).optional(),
      meeting: meetingInput.nullable().optional(),
      version: z.number().int().optional(),
    })
    .refine(
      (x) =>
        x.stage !== undefined ||
        x.notes !== undefined ||
        x.meeting !== undefined,
    );
  const ownerRecord = statement(
    "review",
    "SELECT a.* FROM applications a JOIN openings o ON o.id=a.opening WHERE a.id=? AND o.owner=? AND a.stage!='Withdrawn'",
  );
  app.get("/api/applications/:id/brief", employer, async (req, res) => {
    const a = await ownerRecord.get(req.params.id, req.user.email);
    if (!a) return unavailable(res);
    const job = JSON.parse(
        (
          await statement("job", "SELECT job FROM openings WHERE id=?").get(
            a.opening,
          )
        ).job,
      ),
      cv = JSON.parse(a.cv);
    const { retrieve } = await import("./coach.mjs");
    const { skillEvidence } = await import("../src/domain.js");
    const rows = skillEvidence(cv, job);
    const entries = ["experience", "projects", "certifications", "education"]
      .flatMap((k) =>
        (cv[k] || "")
          .split(/\n/)
          .map((t) => [k, t.trim().slice(0, 350)])
          .filter(([, t]) => t.length >= 12 && !/@|https?:/.test(t)),
      )
      .slice(0, 32);
    const proof = await retrieve(
      [job.title, job.requirements, job.description].join(" "),
      entries,
      3,
    );
    const backed = rows
        .filter((r) => r.kind === "In context")
        .map((r) => r.skill),
      verify = rows.filter((r) => r.kind !== "In context").map((r) => r.skill);
    const prompts = [
      proof[0] &&
        "Your CV says “" +
          proof[0].text.slice(0, 105) +
          "”. Which part did you own and what evidence would let us verify the outcome?",
      backed.length &&
        "Where did you encounter a limitation of " +
          backed[0] +
          " and how did you handle it?",
      verify.length &&
        "For our " +
          job.title +
          " work, could you show or describe a task involving " +
          verify.slice(0, 2).join(" or ") +
          "? An example from coursework is fine.",
    ].filter(Boolean);
    if (!(await ownerRecord.get(req.params.id, req.user.email)))
      return unavailable(res);
    res.json({ backed, verify, proof, prompts });
  });
  const unavailable = (res) =>
    res.status(404).json({ error: "Application unavailable." });
  const stale = (res) =>
    res.status(409).json({
      error: "This application changed. Refresh and check the latest details.",
    });
  // Enforce exclusions in the database across concurrent scheduling requests.
  if (db)
    db.exec(`CREATE TRIGGER IF NOT EXISTS meeting_conflict BEFORE UPDATE OF meeting ON applications
    WHEN NEW.meeting!='' AND json_extract(NEW.meeting,'$.reply') IN ('Pending','Accepted')
    BEGIN
    SELECT RAISE(ABORT,'Slot unavailable') WHERE EXISTS (
      SELECT 1 FROM applications a JOIN openings o ON a.opening=o.id
      WHERE a.id!=NEW.id AND (o.owner=(SELECT owner FROM openings WHERE id=NEW.opening) OR a.candidate=NEW.candidate)
      AND json_extract(NULLIF(a.meeting,''),'$.reply') IN ('Pending','Accepted')
      AND json_extract(NULLIF(a.meeting,''),'$.start')<json_extract(NEW.meeting,'$.start')+60000*json_extract(NEW.meeting,'$.minutes')
      AND json_extract(NULLIF(a.meeting,''),'$.start')+60000*json_extract(NULLIF(a.meeting,''),'$.minutes')>json_extract(NEW.meeting,'$.start')
    ); END;`);
  async function saveReview(a, stage, notes, meeting, res) {
    try {
      const previous = a.meeting ? JSON.parse(a.meeting) : null,
        history = events(a),
        at = Math.max(a.updated + 1, Date.now());
      if (meeting && previous?.invite !== meeting.invite)
        history.push({
          at,
          label: previous ? "Interview rescheduled" : "Interview scheduled",
          start: meeting.start,
        });
      else if (meeting && previous?.reply !== meeting.reply)
        history.push({ at, label: "Interview · " + meeting.reply });
      else if (previous && !meeting && stage === "Shortlisted")
        history.push({ at, label: "Interview cancelled · Shortlisted" });
      else if (stage !== a.stage) history.push({ at, label: stage });
      const saved = await statement(
        "decision",
        "UPDATE applications SET stage=?,notes=?,meeting=?,history=?,updated=? WHERE id=? AND updated=? AND stage!='Withdrawn'",
      ).run(
        stage,
        notes,
        meeting ? JSON.stringify(meeting) : "",
        JSON.stringify(history.slice(-60)),
        at,
        a.id,
        a.updated,
      );
      if (!saved.changes) return stale(res);
      res.json({ ok: true });
    } catch (e) {
      if (e.message.includes("Slot unavailable"))
        return res.status(409).json({
          error:
            "This slot overlaps another interview. Choose a different time.",
        });
      throw e;
    }
  }
  app.put("/api/applications/:id", employer, async (req, res) => {
    const a = await ownerRecord.get(req.params.id, req.user.email);
    if (!a) return unavailable(res);
    const data = updates.parse(req.body);
    if (data.version !== undefined && data.version !== a.updated)
      return stale(res);
    let stage = data.stage ?? a.stage,
      meeting = a.meeting ? JSON.parse(a.meeting) : null;
    if (data.meeting) {
      const m = data.meeting;
      if (m.start <= Date.now() || m.start > Date.now() + 366 * 86400000)
        return res
          .status(400)
          .json({ error: "Choose a future date within one year." });
      if (m.mode === "Video") {
        const url = URL.canParse(m.place) ? new URL(m.place) : null;
        if (!url || url.protocol !== "https:" || url.username || url.password)
          return res
            .status(400)
            .json({ error: "Enter a secure https meeting link." });
        m.place = url.href;
      }
      stage = "Interviewing";
      meeting = { ...m, reply: "Pending", message: "", invite: token() };
    } else if (data.meeting === null) {
      stage = "Shortlisted";
      meeting = null;
    } else if (stage !== "Interviewing") meeting = null;
    await saveReview(a, stage, data.notes ?? a.notes, meeting, res);
  });
  app.post("/api/applications/:id/respond", student, async (req, res) => {
    const a = await statement(
      "invitation",
      "SELECT * FROM applications WHERE id=? AND candidate=? AND stage='Interviewing'",
    ).get(req.params.id, req.user.email);
    if (!a?.meeting) return unavailable(res);
    const m = JSON.parse(a.meeting);
    const reply = z
      .object({
        invite: field(64, 64),
        reply: z.enum(["Accepted", "Change requested", "Declined"]),
        message: field(0, 600).default(""),
      })
      .parse(req.body);
    if (m.invite !== reply.invite || m.start <= Date.now()) return stale(res);
    if (["Declined", "Change requested"].includes(m.reply)) return stale(res);
    await saveReview(a, a.stage, a.notes, { ...m, ...reply }, res);
  });
  app.post("/api/applications/:id/withdraw", student, async (req, res) => {
    const changed = await statement(
      "withdraw",
      "UPDATE applications SET stage='Withdrawn',updated=?,cv='{}',note='',notes='',meeting='',history='' WHERE id=? AND candidate=?",
    ).run(Date.now(), req.params.id, req.user.email);
    if (!changed.changes)
      return res.status(404).json({ error: "Application unavailable." });
    res.json({ ok: true });
  });
}
