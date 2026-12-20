import { CandidateList, Review } from "./Hiring";
import React, { useState, useRef, useEffect } from "react";
import {
  Building2,
  GraduationCap,
  MailCheck,
  ArrowRight,
  ShieldCheck,
  LogOut,
  Plus,
  Users,
  FileText,
  Download,
  BriefcaseBusiness,
  Pencil,
  ExternalLink,
  ArrowUpRight,
} from "lucide-react";
import { api, Modal, download, useApp, Empty, Logo, JobMeta } from "./common";
let identityLoading: Promise<any> | undefined;
function loadIdentity() {
  const existing = (window as any).google?.accounts?.id;
  if (existing) return Promise.resolve(existing);
  if (!identityLoading) {
    identityLoading = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = "https://accounts.google.com/gsi/client";
      el.async = true;
      el.onload = () => {
        const identity = (window as any).google?.accounts?.id;
        identity ? resolve(identity) : reject(new Error("Google unavailable"));
      };
      el.onerror = () => {
        el.remove();
        reject(new Error("Google unavailable"));
      };
      document.head.appendChild(el);
    }).catch((e) => {
      identityLoading = undefined;
      throw e;
    });
  }
  return identityLoading;
}
export function Access({ role, close, success }: any) {
  const { data } = useApp(),
    company = role === "employer",
    google = useRef(null),
    [googleIssue, setGoogleIssue] = useState(false),
    [options, setOptions] = useState<any>({}),
    [stage, setStage] = useState("login"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [code, setCode] = useState(""),
    [mail, setMail] = useState(null),
    [resend, setResend] = useState(0);
  useEffect(() => {
    if (!resend) return;
    const t = setTimeout(() => setResend((n) => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(t);
  }, [resend]);
  const register = stage === "register",
    reset = stage === "reset",
    account = company ? "Employer" : "Student";
  const values = () => ({
    email,
    password,
    company: name,
    register,
    role,
    code: code || undefined,
    purpose: reset ? "reset" : "register",
    state: register && !company ? data : undefined,
  });
  function switchTo(s) {
    setError("");
    setStage(s);
    setCode("");
    setMail(null);
    setPassword("");
  }
  const blocked =
    !mail &&
    (register || reset) &&
    !options.email &&
    !(
      register &&
      options.sandbox &&
      email.trim().toLowerCase().endsWith("@example.test")
    );
  async function action(method, credential = "") {
    if (method === "code" && blocked) return;
    setBusy(true);
    setError("");
    try {
      if (method === "code") {
        setMail(
          await api("code", {
            email,
            role,
            purpose: reset ? "reset" : "register",
          }),
        );
        setCode("");
        setResend(60);
        return;
      }
      const response = await api(
        method,
        credential
          ? { role, register, company: name, credential, state: values().state }
          : values(),
      );
      success(response, register);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const current = useRef(action);
  current.current = action;
  useEffect(() => {
    const load = () =>
      api("access")
        .then(setOptions)
        .catch((e) => setError(e.message));
    load();
    window.addEventListener("focus", load);
    const timer = setInterval(load, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, []);
  useEffect(() => {
    if (!options.google || !google.current || reset || mail) return;
    let live = true;
    setGoogleIssue(false);
    loadIdentity()
      .then((identity) => {
        if (!live || !google.current) return;
        identity.initialize({
          client_id: options.google,
          callback: (r) => {
            if (live) current.current("google", r.credential);
          },
        });
        google.current.replaceChildren();
        identity.renderButton(google.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
        });
      })
      .catch(() => {
        if (live) setGoogleIssue(true);
      });
    return () => {
      live = false;
    };
  }, [options.google, stage, mail]);
  return (
    <Modal
      title={
        account +
        (reset ? " password reset" : register ? " registration" : " sign in")
      }
      close={close}
    >
      <div className="accountIntro row">
        {company ? <Building2 /> : <GraduationCap />}
        <p>
          {company
            ? "Publish jobs and review candidates in your company workspace."
            : "Save your CV, apply to jobs and keep interview reports across devices."}
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          action((register || reset) && !mail ? "code" : "auth");
        }}
      >
        {company && register && (
          <label>
            Company name
            <input
              value={name}
              disabled={!!mail}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={90}
              required
            />
          </label>
        )}
        {!reset && !mail && (
          <small>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </small>
        )}
        {!reset && !mail && options.google && (
          <>
            <div ref={google} />
            {googleIssue ? (
              <small role="status">
                Google Sign-In couldn’t load. Check your connection or use
                email.
              </small>
            ) : (
              register && (
                <small>
                  {company
                    ? "Enter your company name before using Google. "
                    : ""}
                  Google registration uses your verified email and skips the
                  password and code.
                </small>
              )
            )}
          </>
        )}
        {(register || reset) && !mail && options.email === false && (
          <div className="tip" role="status">
            <div>
              Email codes are temporarily unavailable.{" "}
              {options.google
                ? "Use Google with a verified Gmail or Workspace address. "
                : "Existing accounts can still sign in with their password. "}
              {options.sandbox &&
                register &&
                "For local testing only, use a unique @example.test address."}
            </div>
          </div>
        )}
        <label>
          Email
          <input
            value={email}
            disabled={!!mail}
            type="email"
            required
            autoComplete="email"
            placeholder={company ? "you@company.com" : "you@gmail.com"}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          {reset ? "New password" : "Password"}
          <input
            type="password"
            minLength={10}
            maxLength={160}
            placeholder="At least 10 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={
              register || reset ? "new-password" : "current-password"
            }
          />
        </label>
        {!register && !reset && (
          <button
            type="button"
            className="link"
            onClick={() => switchTo("reset")}
          >
            Forgot password?
          </button>
        )}
        {mail && (
          <>
            <div className="accountIntro row">
              <MailCheck />
              {mail.localCode ? (
                <div>
                  Local inbox · {email}
                  <h2>{mail.localCode}</h2>
                </div>
              ) : (
                <p>
                  Check {email} for your verification code. It expires in 10
                  minutes.
                </p>
              )}
            </div>
            <label>
              Verification code
              <input
                autoFocus
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <div className="row spread">
              <button
                className="link"
                type="button"
                onClick={() => {
                  setMail(null);
                  setCode("");
                }}
              >
                Change email
              </button>
              <button
                type="button"
                className="link"
                onClick={() => action("code")}
                disabled={busy || resend > 0}
              >
                {resend > 0 ? "Resend in " + resend + "s" : "Resend code"}
              </button>
            </div>
          </>
        )}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <button className="primary" disabled={busy || blocked}>
          {busy
            ? "Please wait…"
            : stage === "login"
              ? "Sign in"
              : !mail
                ? "Send verification code"
                : register
                  ? "Verify and create account"
                  : "Reset password"}
          <ArrowRight />
        </button>
      </form>
      <button
        className="link"
        onClick={() => switchTo(stage === "login" ? "register" : "login")}
      >
        {stage === "login"
          ? "Create " + (company ? "an employer" : "a student") + " account"
          : "Back to sign in"}
      </button>
      <small>
        Each email belongs to one account type. Your role is fixed after
        registration.
      </small>
    </Modal>
  );
}

export function Employer() {
  const { user, logout, toast } = useApp();
  const [board, setBoard] = useState<any>({ jobs: [], applications: [] }),
    [tab, setTab] = useState("Jobs"),
    [stageFilter, setStageFilter] = useState("All"),
    [selected, select] = useState(""),
    [editing, edit] = useState<any>(null),
    [open, setOpen] = useState(""),
    [initial, setInitial] = useState("CV"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    try {
      const fresh = await api("employer");
      setBoard(fresh);
      return fresh;
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", load);
    };
  }, []);
  async function save(j) {
    setBusy(true);
    setError("");
    try {
      await api("employer/jobs", j);
      edit(null);
      toast("Job " + j.state.toLowerCase());
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const { jobs, applications } = board;
  const active = applications.find((a) => a.id === open),
    find = (id) => jobs.find((j) => j.id === id);

  async function move(a, stage) {
    try {
      if (
        (stage === "Rejected" ||
          stage === "Hired" ||
          stage === "Offer" ||
          a.meeting) &&
        !confirm(
          "Update " +
            a.cv.name +
            " to " +
            stage +
            "? This is visible in My jobs." +
            (a.meeting ? " The interview invitation will be removed." : ""),
        )
      )
        return;
      await api("applications/" + a.id, { stage, version: a.updated }, "PUT");
      await load();
      toast("Candidate status updated");
    } catch (e) {
      setError(e.message);
    }
  }
  const expired = (j) =>
    j.deadline && j.deadline < new Date().toISOString().slice(0, 10);
  return (
    <>
      <header>
        <div className="wrap top row spread">
          <div className="brand row">
            <img src="/bridge.svg" />
            CareerBridge
          </div>
          <span className="portalLabel">Employer workspace</span>

          <button className="plain" onClick={logout}>
            <LogOut />
            Sign out
          </button>
        </div>
      </header>
      <main className="wrap section">
        <div className="row spread">
          <div>
            <h1>{user.company}</h1>
            <p>
              {user.email} ·{" "}
              {user.verified ? "Email verified" : "Local account"}
            </p>
          </div>
          <button
            className="primary"
            onClick={() => {
              edit({});
              setError("");
            }}
          >
            <Plus />
            Post a job
          </button>
        </div>
        <div className="metrics">
          {[
            [
              "Live jobs",
              jobs.filter((j) => j.state === "Published" && !expired(j)).length,
            ],
            [
              "Candidates",
              applications.filter((a) => a.stage !== "Withdrawn").length,
            ],
            [
              "Shortlisted",
              applications.filter((a) => a.stage === "Shortlisted").length,
            ],
            [
              "Interviewing",
              applications.filter((a) => a.stage === "Interviewing").length,
            ],
          ].map(([s, n]) => (
            <button
              key={s}
              className="panel card hiringMetric"
              aria-label={"View " + s}
              onClick={() => {
                setTab(s === "Live jobs" ? "Jobs" : "Candidates");
                select("");
                setStageFilter(
                  ["Shortlisted", "Interviewing"].includes(String(s))
                    ? s
                    : "All",
                );
              }}
            >
              <p>{s}</p>
              <div className="row spread">
                <strong>{n}</strong>
                <ArrowUpRight />
              </div>
            </button>
          ))}
        </div>
        <div className="tabs row">
          {["Jobs", "Candidates", "Interviews"].map((s) => (
            <button
              key={s}
              className={s === tab ? "current" : ""}
              onClick={() => {
                setTab(s);
                setStageFilter("All");
                select("");
              }}
            >
              {s}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
        {tab === "Jobs" ? (
          jobs.length ? (
            jobs.map((j) => (
              <article className="panel card" key={j.id}>
                <div className="row spread">
                  <h2>{j.title}</h2>
                  <span className="score">
                    {expired(j) ? "Expired" : j.state}
                  </span>
                </div>
                <JobMeta job={j} />
                <div className="jobProgress">
                  {[
                    "Applied",
                    "Shortlisted",
                    "Interviewing",
                    "Offer",
                    "Hired",
                    "Rejected",
                  ].map((stage) => (
                    <span key={stage}>
                      <b>
                        {
                          applications.filter(
                            (a) => a.opening === j.id && a.stage === stage,
                          ).length
                        }
                      </b>
                      {stage}
                    </span>
                  ))}
                </div>
                <div className="buttons row">
                  <button
                    className="outline"
                    onClick={() => {
                      setTab("Candidates");
                      select(j.id);
                      setStageFilter("All");
                    }}
                  >
                    <Users />
                    {
                      applications.filter(
                        (a) => a.opening === j.id && a.stage !== "Withdrawn",
                      ).length
                    }{" "}
                    applicants · View details
                  </button>
                  <button
                    className="outline"
                    onClick={() => {
                      edit(j);
                      setError("");
                    }}
                  >
                    <Pencil />
                    Edit
                  </button>
                  <button
                    className="plain"
                    onClick={() =>
                      save({
                        ...j,
                        state: j.state === "Published" ? "Closed" : "Published",
                      })
                    }
                  >
                    {j.state === "Published" ? "Close listing" : "Publish"}
                  </button>
                </div>
              </article>
            ))
          ) : (
            <Empty title="Hire your next teammate">
              <p>
                Save a draft or publish your first opening to the CareerBridge
                job board.
              </p>
              <button className="primary" onClick={() => edit({})}>
                Create first opening
              </button>
            </Empty>
          )
        ) : (
          <CandidateList
            key={tab + stageFilter}
            stageFilter={stageFilter}
            pick={setStageFilter}
            jobs={jobs}
            applications={applications}
            selected={selected}
            select={select}
            schedule={tab === "Interviews"}
            move={move}
            open={(id, t = "CV") => {
              setInitial(t);
              setOpen(id);
            }}
          />
        )}
        {editing && (
          <Modal
            wide
            title={editing.id ? "Edit opening" : "New opening"}
            close={() => edit(null)}
          >
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                save({
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  id: editing.id,
                  state: (e.nativeEvent as any).submitter.value,
                });
              }}
            >
              <div className="pair">
                {[
                  ["title", "Job title"],
                  ["location", "City and country"],
                ].map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      required
                      name={k}
                      defaultValue={editing[k]}
                      maxLength={120}
                    />
                  </label>
                ))}
              </div>
              <div className="pair">
                {Object.entries({
                  type: ["Full-time", "Internship", "Contract", "Part-time"],
                  mode: ["On-site", "Hybrid", "Remote"],
                  level: ["Entry level", "Internship", "Mid-level", "Senior"],
                }).map(([k, values]) => (
                  <label key={k}>
                    {k === "type"
                      ? "Job type"
                      : k === "level"
                        ? "Experience"
                        : "Work mode"}
                    <select name={k} defaultValue={editing[k]}>
                      {values.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <label>
                  Application deadline
                  <input
                    name="deadline"
                    type="date"
                    defaultValue={editing.deadline}
                  />
                </label>
              </div>
              <label>
                Salary range (optional)
                <input
                  name="pay"
                  placeholder="PKR 80,000 – 110,000 per month"
                  maxLength={100}
                  defaultValue={editing.pay}
                />
              </label>
              <label>
                Required skills
                <input
                  required
                  name="requirements"
                  minLength={2}
                  maxLength={500}
                  defaultValue={editing.requirements}
                  placeholder="React, JavaScript, CSS"
                />
              </label>
              <label>
                Role and responsibilities
                <textarea
                  required
                  name="description"
                  minLength={50}
                  maxLength={16000}
                  defaultValue={editing.description}
                  rows={6}
                  placeholder="Explain the team, daily tasks, qualifications and benefits in at least 50 characters."
                />
              </label>
              {error && <p className="error">{error}</p>}
              <div className="row buttons">
                <button disabled={busy} value="Draft" className="outline">
                  Save draft
                </button>
                <button disabled={busy} value="Published" className="primary">
                  Publish job <ArrowUpRight />
                </button>
              </div>
            </form>
          </Modal>
        )}
        {active && active.stage !== "Withdrawn" && (
          <Review
            key={active.id}
            a={active}
            job={find(active.opening)}
            initial={initial}
            close={() => setOpen("")}
            load={load}
          />
        )}
      </main>
    </>
  );
}
export function Apply({ job }: any) {
  const { user, signin, data, toast, go, applications, reloadApplications } =
    useApp();
  const [open, setOpen] = useState(false),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const done = applications.find((a) => a.job.id === job.id);
  async function apply() {
    setBusy(true);
    try {
      await api("applications", { id: job.id, cv: data.cv, note });
      await reloadApplications();
      setOpen(false);
      toast("Application sent");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="primary"
        disabled={!!done}
        onClick={() => (user.email ? setOpen(true) : signin("student"))}
      >
        {done ? done.stage : "Apply here"}
        <ArrowRight />
      </button>
      {open && (
        <Modal title={"Apply to " + job.company} close={() => setOpen(false)}>
          <h3>{job.title}</h3>
          <p>
            The company will receive your account email, current CV and message.
            Your interview history stays private. Company names are
            self-reported.
          </p>
          <div className="tip">
            {data.cv.name || "CV incomplete"} · {user.email}
          </div>
          <button className="link" onClick={() => go(2, job)}>
            Review CV before sending
          </button>
          <label>
            Message to the hiring team
            <textarea
              rows={5}
              value={note}
              maxLength={1800}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy} onClick={apply}>
            Submit application
          </button>
        </Modal>
      )}
    </>
  );
}
