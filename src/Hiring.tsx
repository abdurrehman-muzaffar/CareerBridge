import React, { useState } from "react";
import {
  CalendarDays,
  Check,
  Clock,
  Download,
  ExternalLink,
  FileText,
  LockKeyhole,
  Search,
  Users,
  Video,
  ArrowRight,
} from "lucide-react";
import { api, download, Empty, Modal, useApp } from "./common";
import { skillEvidence } from "./domain.js";
const time = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
function calendar(m, title) {
  const date = (n) =>
    new Date(n)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(".000Z", "Z")
      .replace(/\.\d+Z/, "Z");
  const escape = (v) =>
    v
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/[,;]/g, (x) => "\\" + x);
  const rows = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CareerBridge//Interviews//EN",
    "BEGIN:VEVENT",
    "UID:" + m.invite + "@careerbridge",
    "DTSTAMP:" + date(Date.now()),
    "DTSTART:" + date(m.start),
    "DTEND:" + date(m.start + m.minutes * 60000),
    "SUMMARY:" + escape("Interview · " + title),
    "LOCATION:" + escape(m.place),
    "DESCRIPTION:" + escape(m.agenda),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    "DESCRIPTION:Interview in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  download(
    new Blob([rows.join("\r\n")], { type: "text/calendar;charset=utf-8" }),
    "CareerBridge-interview.ics",
  );
}
export function Invitation({ a, student = false }: any) {
  const { reloadApplications, toast } = useApp();
  const [message, write] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const m = a.meeting;
  if (!m) return null;
  const live = ["Pending", "Accepted"].includes(m.reply);
  const future = m.start > Date.now();
  async function respond(reply) {
    setBusy(true);
    fail("");
    try {
      await api("applications/" + a.id + "/respond", {
        reply,
        invite: m.invite,
        message,
      });
      await reloadApplications();
      toast("Response shared with the employer");
      write("");
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="meeting stack">
      <div className="row spread buttons">
        <b className="row">
          <CalendarDays />
          {time(m.start)}
        </b>
        <span className="score">{m.reply}</span>
      </div>
      <div>
        <b>
          {m.mode} · {m.minutes} min
        </b>
        {m.mode === "Video" && live ? (
          <p>
            <a href={m.place} target="_blank" rel="noopener noreferrer">
              Open meeting · {new URL(m.place).hostname}{" "}
              <ExternalLink size={14} />
            </a>
          </p>
        ) : (
          <p>{m.place}</p>
        )}
        {m.agenda && <p>{m.agenda}</p>}
      </div>
      {m.message && (
        <p>
          <b>{student ? "Your reply" : "Candidate reply"}</b> · {m.message}
        </p>
      )}
      {live && future && (
        <button
          className="link"
          onClick={() =>
            calendar(
              m,
              a.job.title + " · " + (student ? a.job.company : a.cv.name),
            )
          }
        >
          <Download />
          Add to calendar
        </button>
      )}
      {live && future && student && (
        <>
          <label>
            Message to the employer (optional)
            <input
              value={message}
              onChange={(e) => write(e.target.value)}
              maxLength={600}
              placeholder="Suggest another time or ask a question"
            />
          </label>
          <div className="row buttons">
            {m.reply !== "Accepted" && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => respond("Accepted")}
              >
                Accept interview
              </button>
            )}
            <button
              className="outline"
              disabled={busy}
              onClick={() => respond("Change requested")}
            >
              Request new time
            </button>
            <button
              className="plain"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Decline this interview slot? Your application will stay open.",
                  )
                )
                  respond("Declined");
              }}
            >
              Decline
            </button>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}
export function Evidence({ cv, job, student = false }: any) {
  const rows = React.useMemo(() => skillEvidence(cv, job), [cv, job]);
  if (!rows.length) return null;
  const gap = rows.find((r) => r.kind !== "In context");
  const example =
    rows.find((r) => r.kind === "In context") || rows.find((r) => r.line);
  return (
    <div className="evidence stack">
      <div>
        <h3>{job ? "Evidence for this role" : "Evidence in your CV"}</h3>
        <small>
          Checks for skill mentions and examples in the CV. A missing phrase can
          still reflect a skill someone has.
        </small>
      </div>
      <div>
        {rows.map((r) => (
          <div key={r.skill} className="evidenceLine">
            <b>{r.skill}</b>
            <span data-kind={r.kind}>{r.kind}</span>
            <p>
              {r.line ? (
                <>
                  <strong>{r.section}</strong> · {r.line.slice(0, 300)}
                </>
              ) : student ? (
                "If you have relevant experience, add a project showing what you did. Otherwise, treat this as a learning goal."
              ) : (
                "Verify with a question about a relevant task."
              )}
            </p>
          </div>
        ))}
      </div>
      {student ? (
        gap && (
          <div className="tip">
            Try this structure for {gap.skill} if it reflects your work. “I used{" "}
            {gap.skill} to [specific task], checked it with [method] and
            observed [verified result].”
          </div>
        )
      ) : (
        <div className="tip">
          <div>
            <b>Questions to explore</b>
            {example && (
              <p>
                How did you use {example.skill} in that work? What alternative
                did you consider and how did you check the outcome?
              </p>
            )}
            {gap && (
              <p>
                Could you walk me through how you would approach a {gap.skill}{" "}
                task for this team?
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
const stages = [
  "Applied",
  "Shortlisted",
  "Interviewing",
  "Offer",
  "Hired",
  "Rejected",
];
export function CandidateList({
  jobs,
  applications,
  selected,
  select,
  open,
  move,
  schedule,
  stageFilter: filter,
  pick,
}: any) {
  const [query, search] = useState("");
  const rows = applications
    .filter(
      (a) =>
        (!selected || a.opening === selected) &&
        a.stage !== "Withdrawn" &&
        (!schedule || a.meeting),
    )
    .map((a) => ({ ...a, job: jobs.find((j) => j.id === a.opening) }));
  if (schedule)
    rows.sort(
      (a, b) =>
        Number(a.meeting.start < Date.now()) -
          Number(b.meeting.start < Date.now()) ||
        a.meeting.start - b.meeting.start,
    );
  const visible = rows.filter(
    (a) =>
      (filter === "All" || a.stage === filter) &&
      [
        a.cv.name,
        a.cv.skills,
        a.candidate,
        a.job.title,
        a.cv.projects,
        a.cv.experience,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="pair">
        <label>
          Opening
          <select
            value={selected}
            onChange={(e) => {
              select(e.target.value);
              pick("All");
            }}
          >
            <option value="">All jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} · {j.location}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search candidates
          <input
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Name, email, project or skill"
          />
        </label>
      </div>
      {!schedule && (
        <div className="pipeline">
          {["All", ...stages].map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => pick(s)}>
              {s}
              <b>{rows.filter((a) => s === "All" || a.stage === s).length}</b>
            </button>
          ))}
        </div>
      )}
      {schedule && (
        <small>
          All times in {tz}. Upcoming interviews appear first. Open the
          candidate to change a time or record the outcome.
        </small>
      )}
      {visible.length ? (
        visible.map((a) => (
          <article key={a.id} className="card panel candidate">
            <div className="row spread buttons">
              <div className="row">
                <div className="initial">{a.cv.name[0]}</div>
                <div>
                  <h3>{a.cv.name}</h3>
                  <p>
                    {a.job.title} · Applied{" "}
                    {new Date(a.created).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <span className="score">{a.stage}</span>
            </div>
            <p>{a.cv.skills.slice(0, 180)}</p>
            {schedule ? (
              <Invitation a={a} />
            ) : (
              a.meeting && (
                <b className="row">
                  <Clock />
                  {time(a.meeting.start)} · {a.meeting.reply}
                </b>
              )
            )}
            <div className="buttons row">
              <button className="primary" onClick={() => open(a.id)}>
                <FileText />
                Review CV
              </button>
              {a.stage === "Applied" && (
                <button
                  className="outline"
                  onClick={() => move(a, "Shortlisted")}
                >
                  <Check />
                  Shortlist
                </button>
              )}
              <select
                aria-label="Candidate status"
                value={a.stage}
                onChange={(e) => move(a, e.target.value)}
              >
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {["Applied", "Shortlisted", "Interviewing"].includes(a.stage) && (
                <button
                  className="link"
                  onClick={() => open(a.id, "Interview")}
                >
                  <CalendarDays />
                  {a.meeting ? "Manage interview" : "Schedule interview"}
                </button>
              )}
            </div>
          </article>
        ))
      ) : (
        <Empty
          title={
            rows.length
              ? "No results for these filters"
              : schedule
                ? "No interviews scheduled"
                : "No applicants yet"
          }
          icon={Users}
        >
          <p>
            {schedule
              ? "Schedule an interview from Candidates."
              : "Applications to your published openings appear here."}
          </p>
        </Empty>
      )}
    </>
  );
}
function localDate(start) {
  const d = new Date(start);
  return new Date(start - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function Review({ a, job, close, initial, load }: any) {
  const { toast } = useApp();
  const [tab, show] = useState(initial),
    [notes, write] = useState(a.notes),
    [mode, setMode] = useState(a.meeting?.mode || "Video"),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [info, setInfo] = useState("");
  const m = a.meeting;
  const [version, setVersion] = useState(a.updated);
  const stale = version !== a.updated;
  async function save(patch, msg) {
    setBusy(true);
    fail("");
    setInfo("");
    try {
      await api("applications/" + a.id, { ...patch, version, notes }, "PUT");
      const fresh = await load();
      const latest = fresh?.applications.find((r) => r.id === a.id);
      if (latest) setVersion(latest.updated);
      setInfo(msg);
      toast(msg);
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  const move = (stage) => {
    if (stage === a.stage) return;
    if (
      !confirm(
        "Show " +
          stage +
          " in this candidate’s My jobs?" +
          (m && stage !== "Interviewing"
            ? " This also removes the current invitation."
            : ""),
      )
    )
      return;
    save({ stage }, "Candidate status updated");
  };
  return (
    <Modal
      wide
      title={a.cv.name}
      close={() => {
        if (
          notes.trim() === a.notes ||
          confirm("Close without saving your hiring notes?")
        )
          close();
      }}
    >
      {stale && (
        <div className="tip">
          The application has changed.{" "}
          <button
            className="link"
            onClick={() => {
              if (
                notes.trim() === a.notes ||
                confirm("Load saved notes and discard your edits?")
              ) {
                write(a.notes);
                setVersion(a.updated);
                fail("");
              }
            }}
          >
            Load latest details
          </button>
        </div>
      )}
      <div className="row spread buttons">
        <div>
          <b>{job.title}</b>
          <p>
            {a.candidate} · {new Date(a.created).toLocaleDateString()}
          </p>
        </div>
        <span className="score">{a.stage}</span>
      </div>
      <div className="row buttons">
        {a.stage === "Applied" && (
          <button
            disabled={busy}
            className="primary"
            onClick={() => move("Shortlisted")}
          >
            Shortlist
          </button>
        )}
        {["Shortlisted", "Applied", "Interviewing"].includes(a.stage) && (
          <button className="outline" onClick={() => show("Interview")}>
            <CalendarDays />
            {m ? "Manage interview" : "Schedule interview"}
          </button>
        )}
        {a.stage === "Interviewing" && (
          <button className="outline" onClick={() => move("Offer")}>
            Make offer
          </button>
        )}
        {a.stage === "Offer" && (
          <button className="outline" onClick={() => move("Hired")}>
            Mark hired
          </button>
        )}
        {a.stage !== "Rejected" && a.stage !== "Hired" && (
          <button
            className="plain"
            disabled={busy}
            onClick={() => move("Rejected")}
          >
            Reject
          </button>
        )}
      </div>
      <ApplicationHistory a={a} />
      <div className="tabs row reviewTabs">
        {["CV", "Analysis", "Interview", "Notes"].map((x) => (
          <button
            key={x}
            className={tab === x ? "current" : ""}
            onClick={() => {
              show(x);
              setInfo("");
              fail("");
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {info && <p role="status">{info}</p>}
      {tab === "CV" && (
        <>
          {a.note && <blockquote>{a.note}</blockquote>}
          <button
            className="outline"
            onClick={async () => {
              try {
                download(
                  await api(
                    "cv/export",
                    { cv: a.cv, theme: "Classic", format: "pdf" },
                    "POST",
                    true,
                  ),
                  "Candidate-CV.pdf",
                );
              } catch (e) {
                fail(e.message);
              }
            }}
          >
            <Download />
            Download submitted CV
          </button>
          <section className="resumeSnapshot">
            {Object.entries(a.cv).map(
              ([k, v]: any) =>
                v && (
                  <div key={k}>
                    <small>{k.toUpperCase()}</small>
                    <p style={{ whiteSpace: "pre-wrap" }}>{v}</p>
                  </div>
                ),
            )}
          </section>
        </>
      )}
      {tab === "Analysis" && (
        <>
          <p>
            <b>Job requirements</b> · {job.requirements}
          </p>
          <Brief5 key={a.id} id={a.id} />
          <Evidence job={job} cv={a.cv} />
        </>
      )}
      {tab === "Notes" && (
        <>
          <h3 className="row">
            <LockKeyhole />
            Private review
          </h3>
          <p>
            Record role-related evidence, open questions and interview outcomes.
            Only this employer account can read these notes.
          </p>
          <label>
            Hiring notes
            <textarea
              rows={8}
              value={notes}
              onChange={(e) => write(e.target.value)}
              maxLength={5000}
              placeholder="Evidence from the CV, work sample, interview observations and next steps…"
            />
          </label>
          <button
            disabled={busy}
            className="primary"
            onClick={() => save({}, "Notes saved")}
          >
            Save notes
          </button>
        </>
      )}
      {tab === "Interview" && (
        <>
          {m && (
            <>
              <Invitation a={{ ...a, job }} />
              <button
                className="link"
                onClick={() => {
                  if (
                    confirm(
                      "Cancel this interview and return the candidate to Shortlisted?",
                    )
                  )
                    save({ meeting: null }, "Interview cancelled");
                }}
              >
                Cancel interview
              </button>
            </>
          )}
          {["Applied", "Shortlisted", "Interviewing"].includes(a.stage) ? (
            <form
              key={m?.invite || "new"}
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                save(
                  {
                    meeting: {
                      ...f,
                      mode,
                      start: new Date(String(f.start)).getTime(),
                      minutes: Number(f.minutes),
                    },
                  },
                  "Invitation shared in My jobs",
                );
              }}
            >
              <h3>{m ? "Reschedule" : "Schedule interview"}</h3>
              <div className="pair">
                <label>
                  Starts in {tz}
                  <input
                    name="start"
                    type="datetime-local"
                    required
                    min={localDate(Date.now())}
                    defaultValue={m ? localDate(m.start) : ""}
                  />
                </label>
                <label>
                  Duration
                  <select name="minutes" defaultValue={m?.minutes || 30}>
                    {[15, 20, 30, 45, 60, 90, 120].map((n) => (
                      <option key={n} value={n}>
                        {n} minutes
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Format
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  {["Video", "Phone", "In person"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                {mode === "Video"
                  ? "Meeting link"
                  : mode === "Phone"
                    ? "Call instructions"
                    : "Interview address"}
                <input
                  key={mode}
                  required
                  name="place"
                  maxLength={500}
                  type={mode === "Video" ? "url" : "text"}
                  placeholder={
                    mode === "Video"
                      ? "https://meet.google.com/…"
                      : "Where and how to meet"
                  }
                  defaultValue={m?.mode === mode ? m.place : ""}
                />
              </label>
              <label>
                Agenda and preparation
                <textarea
                  name="agenda"
                  rows={3}
                  maxLength={900}
                  defaultValue={m?.agenda}
                />
              </label>
              <small>
                This moves the applicant to Interviewing and sends an in-app
                invitation in My jobs. Times display in each person’s local time
                zone.
              </small>
              <button disabled={busy} className="primary">
                {m ? "Update invitation" : "Share invitation"}
                <ArrowRight />
              </button>
            </form>
          ) : (
            <p>
              Move this candidate back to Shortlisted to arrange another
              interview.
            </p>
          )}
        </>
      )}
    </Modal>
  );
}

export function ApplicationHistory({ a }) {
  if (!a.history?.length) return null;
  return (
    <details className="trail">
      <summary>Application history · {a.history.length}</summary>
      <ol>
        {a.history
          .slice()
          .reverse()
          .map((event, i) => (
            <li key={i}>
              <b>{event.label}</b>
              {event.start && (
                <div>For {new Date(event.start).toLocaleString()}</div>
              )}
              <small>{new Date(event.at).toLocaleString()}</small>
            </li>
          ))}
      </ol>
    </details>
  );
}

function Brief5({ id }) {
  const [brief, set] = useState<any>(null);
  React.useEffect(() => {
    let ok = true;
    api("applications/" + id + "/brief")
      .then((r) => {
        if (ok) set(r);
      })
      .catch(() => {
        if (ok) set(false);
      });
    return () => {
      ok = false;
    };
  }, [id]);
  if (!brief)
    return (
      <small>
        {brief === false
          ? "Summary unavailable. Check the submitted CV below."
          : "Finding the most relevant CV evidence…"}
      </small>
    );
  return (
    <div className="summary5 stack">
      <h3>Candidate briefing</h3>
      <p>
        <b>Project or work evidence</b> ·{" "}
        {brief.backed.join(", ") ||
          "No matched skills in structured project or work entries."}
      </p>
      {brief.verify.length > 0 && (
        <p>
          <b>Clarify in conversation</b> · {brief.verify.join(", ")}
        </p>
      )}
      {brief.proof.map((x, i) => (
        <div key={i} className="roleQuote">
          <small>{x.title}</small>
          <p>{x.text}</p>
        </div>
      ))}
      {brief.prompts.length > 0 && (
        <details>
          <summary>Interview guide</summary>
          {brief.prompts.map((t, i) => (
            <p key={i}>
              {i + 1}. {t}
            </p>
          ))}
          <button
            className="link"
            onClick={() =>
              download(
                new Blob([brief.prompts.join("\n\n")], { type: "text/plain" }),
                "Interview-guide.txt",
              )
            }
          >
            Download questions
          </button>
        </details>
      )}
      <small>
        Based only on the submitted CV and this job. Check missing evidence with
        the candidate. No automated hiring recommendation.
      </small>
    </div>
  );
}
