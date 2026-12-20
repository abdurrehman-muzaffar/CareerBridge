import Readiness from "./Readiness";
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-700.css";
import { Privacy } from "./Coach";
import {
  layout,
  templates,
  sectionTitles,
  entryHeading,
  tailor,
} from "./resume.js";
import Roadmap from "./Roadmap";
import { Entry, CVAnalysis } from "./CVTools";
import React, { useState } from "react";
import {
  Upload,
  Download,
  FileText,
  Sparkles,
  Check,
  Save,
  History,
  Lightbulb,
  X,
  ChevronRight,
} from "lucide-react";
import { useApp, api, Modal, download, Ring } from "./common";
import { blank, parseCV, analyze, match, skills } from "./domain.js";
import { Tags } from "./Jobs";
export function Target({ job, setJob }: any) {
  const { data } = useApp(),
    options = [
      ...new Map(
        [job, data.target, ...data.saved, ...data.tracked.map((t) => t.job)]
          .filter(Boolean)
          .map((j) => [j.id, j]),
      ).values(),
    ];
  return (
    <label>
      Target job
      <select
        value={job?.id || ""}
        onChange={(e) =>
          setJob(options.find((j) => j.id === e.target.value) || null)
        }
      >
        <option value="">Choose a target job</option>
        {options.map((j) => (
          <option key={j.id} value={j.id}>
            {j.title} · {j.company}
          </option>
        ))}
      </select>
    </label>
  );
}
function Import({ close }: any) {
  const { change, data, toast } = useApp(),
    [raw, setRaw] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setError] = useState("");
  const parsed = React.useMemo(() => parseCV(raw), [raw]);
  async function read(file) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const { text } = await api("cv/import", body);
      setRaw(text);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Import your CV" close={close}>
      <p>
        Use a text-based PDF, DOCX or TXT up to 5 MB. Your file is processed in
        memory. Check the extracted text before importing.
      </p>
      <input
        type="file"
        accept=".pdf,.docx,.txt"
        aria-label="CV file"
        onChange={(e) => read(e.target.files[0])}
      />
      {err && <p className="error">{err}</p>}
      <label>
        CV text
        <textarea
          value={raw}
          maxLength={45000}
          rows={10}
          placeholder="Or paste your CV here…"
          onChange={(e) => setRaw(e.target.value)}
        />
      </label>
      {raw.trim().length >= 15 && (
        <div className="atsNext">
          <b>Import preview · ATS {analyze(parsed, data.target).score}/100</b>
          <p>
            {Object.keys(names)
              .filter((k) => parsed[k]?.trim())
              .map((k) => names[k])
              .join(" · ") || "No fields detected"}
          </p>
          {(!parsed.email ||
            !parsed.name ||
            (!parsed.experience && !parsed.projects)) && (
            <small>
              Check missing contact details and add standard headings such as
              Projects or Experience before importing.
            </small>
          )}
        </div>
      )}
      <small>
        Standard headings work best. Import replaces the editor. Your current
        draft will be saved in Versions.
      </small>
      <button
        className="primary"
        disabled={busy || raw.trim().length < 15}
        onClick={() => {
          change({
            cv: parsed,
            versions: Object.values(data.cv).join("").trim()
              ? [snapshot(data, "Before import"), ...data.versions].slice(0, 12)
              : data.versions,
          });
          close();
          toast("Imported. Review each section before exporting.");
        }}
      >
        {busy ? "Reading file…" : "Import into editor"}
      </button>
    </Modal>
  );
}
function snapshot(data, name = "") {
  return {
    name: name || data.target?.company || data.cv.role || "My CV",
    date: new Date().toLocaleString(),
    cv: data.cv,
    theme: data.theme,
    formatting: data.formatting,
  };
}
const names = {
  name: "Full name",
  role: "Target role",
  email: "Email",
  phone: "Phone",
  location: "City and country",
  links: "Portfolio or profile links",
  summary: "Summary",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  languages: "Languages",
  awards: "Awards and achievements",
  additional: "Additional information",
};
const hints = {
  role: "Software engineer",
  skills: "Python, React, SQL…",
  summary: "Your focus, skills and one relevant achievement",
  experience: "Role | Organization | Dates\n- What you accomplished and how",
  projects: "Project name | Tools\n- What you built and who used it",
  education: "Degree | University | Graduation year",
  certifications: "Credential | Issuer | Year",
  languages: "English (fluent), Urdu (native)",
  awards: "Award | Institution | Year",
  additional: "Volunteering, professional memberships or interests",
};
function Resume({ cv, theme, formatting }) {
  const t = layout(theme, formatting);
  return (
    <div
      className={"paper " + theme}
      style={
        {
          "--paper": "#" + t.accent,
          fontFamily: t.font + ",sans-serif",
          fontSize: t.body * 1.1 + "px",
          padding: (t.margin / t.width) * 100 + "%",
          aspectRatio: t.width + "/" + t.height,
        } as React.CSSProperties
      }
    >
      <div
        style={{
          textAlign: t.center ? "center" : "left",
          borderTop: t.bar ? "3px solid var(--paper)" : "",
          paddingTop: t.bar ? 9 : 0,
        }}
      >
        <h2 style={{ fontSize: t.name * 1.05 }}>{cv.name || "Your name"}</h2>
        {cv.role && <h3>{cv.role}</h3>}
        <div>
          {[cv.email, cv.phone, cv.location, cv.links]
            .filter(Boolean)
            .join("  |  ")}
        </div>
      </div>
      {t.order.map(
        (k) =>
          cv[k]?.trim() && (
            <React.Fragment key={k}>
              <h4
                style={{ fontSize: t.heading * 1.05, marginTop: 8 + t.gap * 2 }}
              >
                {sectionTitles[k]}
              </h4>
              {cv[k].split("\n").map((line, i) => (
                <p
                  key={i}
                  style={{
                    marginBottom: t.gap,
                    fontWeight: entryHeading(k, line) ? 700 : 400,
                  }}
                >
                  {line.replace(/^[-*]\s*/, "•  ")}
                </p>
              ))}
            </React.Fragment>
          ),
      )}
      {!Object.values(cv).join("").trim() && (
        <div className="blankpaper">
          {[1, 2, 3].map((i) => (
            <div key={i}>
              <i />
              <i />
              <i />
              <i />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
const emptyFormat = {};
export default function Studio() {
  const { data, change, toast, setTarget, status, add } = useApp(),
    { cv, theme, target: job, formatting = emptyFormat } = data;
  const [check, recordCheck] = useState<any>(null);
  async function checkPages() {
    recordCheck({ cv, theme, formatting, message: "Checking layout…" });
    try {
      const { pages } = await api("cv/export", {
        cv,
        theme,
        formatting,
        format: "pdf",
        checkOnly: true,
      });
      recordCheck({
        cv,
        theme,
        formatting,
        message:
          pages === 1
            ? "One PDF page. Check the final line and contact links before applying."
            : pages +
              " PDF pages. Review the last page for a short overflow. Trim less relevant bullets or switch to Compact if needed.",
      });
    } catch {
      recordCheck({
        cv,
        theme,
        formatting,
        message: "Could not check pages. Try exporting again.",
      });
    }
  }
  const [tab, setTab] = useState(0),
    [modal, setModal] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [proposal, setProposal] = useState(""),
    [bullet, setBullet] = useState(["", "", ""]);
  const report = React.useMemo(() => analyze(cv, job), [cv, job]),
    info = report.target;
  function focus(field) {
    setTab(Object.keys(names).indexOf(field) < 6 ? 0 : 1);
    requestAnimationFrame(() => {
      const el = document.getElementById("cv-" + field);
      const extra = el?.closest("details");
      if (extra) extra.open = true;
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  function review() {
    setTab(2);
    requestAnimationFrame(() =>
      document.querySelector(".editor")?.scrollIntoView({ block: "start" }),
    );
  }
  const proposed = job ? tailor(cv, job) : cv;
  const edits = ["role", "skills", "summary", "projects"].filter(
    (k) => cv[k] !== proposed[k],
  );
  function edit(k, value) {
    change({ cv: { ...cv, [k]: value } });
  }
  async function save(format) {
    setBusy(true);
    setError("");
    try {
      const blob = await api(
        "cv/export",
        { cv, theme, format, formatting },
        "POST",
        true,
      );
      download(
        blob,
        (cv.name.trim() || "My").replace(/[^\p{L}\d -]/gu, "") +
          " CV." +
          format,
      );
      setModal("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function draft() {
    const main = (info?.hits.length ? info.hits : cv.skills.split(/[,;|\n]/))
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    const detail = (cv.projects + "\n" + cv.experience)
      .split("\n")
      .filter((s) => /^[-*•]/.test(s.trim()))
      .sort((a, b) => {
        const weight = (t) =>
          skills(t).filter((skill) => job?.skills?.includes(skill)).length * 3 +
          Number(/\d/.test(t));
        return weight(b) - weight(a);
      })
      .at(0)
      ?.replace(/^\s*[-•*]\s*/, "")
      .trim();
    const role = job?.title || cv.role;
    setProposal(
      [
        role
          ? "Target role · " +
            role +
            "" +
            (job?.company ? " at " + job.company : "") +
            "."
          : "",
        main.length
          ? "Skills include " + new Intl.ListFormat("en").format(main) + "."
          : "",
        detail ? detail.replace(/[.]+$/, "") + "." : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
    setModal("draft");
  }
  function field(k) {
    return (
      <label key={k}>
        {names[k]}
        {Object.keys(names).indexOf(k) < 6 ? (
          <input
            id={"cv-" + k}
            value={cv[k] || ""}
            maxLength={k === "links" ? 450 : 160}
            placeholder={hints[k]}
            onChange={(e) => edit(k, e.target.value)}
          />
        ) : (
          <textarea
            id={"cv-" + k}
            value={cv[k] || ""}
            rows={
              [
                "skills",
                "education",
                "certifications",
                "languages",
                "awards",
                "additional",
              ].includes(k)
                ? 2
                : 5
            }
            maxLength={12000}
            placeholder={hints[k]}
            onChange={(e) => edit(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  const version = () => {
    change({ versions: [snapshot(data), ...data.versions].slice(0, 12) });
    toast("CV version saved");
  };
  return (
    <div className="wrap section">
      <div className="row spread">
        <div>
          <h1>CV Studio</h1>
          <small>{status}</small>
        </div>
        <div className="row buttons">
          <button className="outline" onClick={() => setModal("history")}>
            <History />
            Versions
          </button>
          <button className="outline" onClick={() => setModal("upload")}>
            <Upload />
            Import CV
          </button>
          <button
            className="primary"
            onClick={() => {
              setError("");
              setModal("export");
            }}
          >
            <Download />
            Export
          </button>
        </div>
      </div>
      <div className="workspace">
        <div className="stack">
          <div className="card panel">
            <Target job={job} setJob={setTarget} />
            <div className="row buttons">
              <button className="link" onClick={add}>
                Paste job description
              </button>
              {job && (
                <button className="outline" onClick={() => setModal("tailor")}>
                  <Sparkles />
                  Create tailored version
                </button>
              )}
              <button
                className="link"
                onClick={() =>
                  document
                    .getElementById("format4")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                Format &amp; preview
              </button>
            </div>
            <div className="row atsOverview">
              <Ring score={report.score} />
              <div>
                <h3>ATS readiness score</h3>
                <p>
                  {report.tips.length
                    ? report.tips.length + " checks to improve"
                    : "All checks passed"}
                </p>
              </div>
              <button className="link push" onClick={review}>
                Review <ChevronRight />
              </button>
            </div>
            {info && (
              <div className="row spread">
                <strong>
                  {info.score === null
                    ? report.targeted
                      ? "Add CV details to compare"
                      : "No specific skills detected"
                    : info.score + "% skill match"}
                </strong>
                <button
                  className="link"
                  onClick={() => edit("role", job.title)}
                >
                  Use job title
                </button>
              </div>
            )}
          </div>
          {tab !== 2 && (
            <details className="aiInfo4">
              <summary>How AI uses your CV</summary>
              <Privacy />
            </details>
          )}
          <div className="card panel editor">
            <div className="tabs row">
              {["Contact", "Content", "Analysis"].map((s, i) => (
                <button
                  key={s}
                  className={tab === i ? "current" : ""}
                  onClick={() => (i === 2 ? review() : setTab(i))}
                >
                  {s}
                </button>
              ))}
            </div>
            {tab === 0 ? (
              <>
                {field("name")}
                {field("role")}
                <div className="pair">
                  {field("email")}
                  {field("phone")}
                </div>
                {field("location")}
                {field("links")}
                <button className="primary" onClick={() => setTab(1)}>
                  Continue to content <ChevronRight />
                </button>
              </>
            ) : tab === 1 ? (
              <>
                <Entry cv={cv} edit={edit} />
                {field("summary")}
                <button className="link" onClick={draft}>
                  <Sparkles />
                  Draft from my skills and projects
                </button>
                {field("skills")}
                <div className="row spread">
                  <small>Detected in work and projects</small>
                  <button
                    className="link"
                    onClick={() => {
                      const found = skills(
                        cv.projects + " " + cv.experience,
                      ).filter((s) => !skills(cv.skills).includes(s));
                      if (found.length)
                        edit(
                          "skills",
                          [cv.skills, ...found].filter(Boolean).join(", "),
                        );
                      else toast("No additional skills detected");
                    }}
                  >
                    Add detected skills
                  </button>
                </div>
                <Tags items={skills(cv.projects + " " + cv.experience)} />
                <p>
                  Put each role or project on its own line. Start
                  accomplishments with a dash to format them as bullets.
                </p>
                {field("experience")}
                {field("projects")}
                <button className="link" onClick={() => setModal("bullet")}>
                  <Lightbulb />
                  Build an achievement bullet
                </button>
                {field("education")}
                <details className="extras">
                  <summary>Certifications, languages and awards</summary>
                  <div className="stack">
                    {field("certifications")}
                    {field("languages")}
                    {field("awards")}
                    {field("additional")}
                  </div>
                </details>
                <button className="primary" onClick={review}>
                  Analyze my CV
                </button>
              </>
            ) : (
              <>
                <Readiness report={report} names={names} focus={focus} />
                <CVAnalysis {...{ cv, job, edit, report }} />
                {job && <Roadmap job={job} cv={cv} key={job.id} />}
                <button className="outline" onClick={() => setTab(1)}>
                  Edit content
                </button>
              </>
            )}
          </div>
        </div>
        <div id="format4" className="preview stack">
          <div className="row spread">
            <h3>Live preview</h3>
            <select
              aria-label="CV template"
              value={theme}
              onChange={(e) => change({ theme: e.target.value })}
            >
              {Object.keys(templates).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button className="plain" onClick={version}>
              <Save />
              Save version
            </button>
          </div>
          <div className="format4">
            {Object.entries({
              font: ["Noto Sans", "IBM Plex Sans", "Source Serif 4"],
              paper: ["A4", "Letter"],
              spacing: ["Standard", "Compact", "Relaxed"],
            }).map(([k, values]) => (
              <label key={k}>
                {k === "font"
                  ? "Typeface"
                  : k === "paper"
                    ? "Page size"
                    : "Text spacing"}
                <select
                  value={formatting[k] || values[0]}
                  onChange={(e) =>
                    change({
                      formatting: { ...formatting, [k]: e.target.value },
                    })
                  }
                >
                  {values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <small>
            {layout(theme, formatting).note} · {layout(theme, formatting).body}{" "}
            pt
          </small>
          <div className="row buttons">
            <button
              disabled={!cv.name.trim()}
              className="link"
              onClick={checkPages}
            >
              Check PDF pages
            </button>
            {check?.cv === cv &&
              check?.theme === theme &&
              check?.formatting === formatting && (
                <small role="status">{check.message}</small>
              )}
          </div>
          <Resume {...{ cv, theme, formatting }} />
          <small>
            Word uses a substitute if the chosen font is missing. Page breaks
            and line wrapping may vary in PDF and Word.
          </small>
        </div>
      </div>
      {modal === "tailor" && job && (
        <Modal title={"Tailor for " + job.company} close={() => setModal("")}>
          <h3>{job.title}</h3>
          <p>
            Prioritize relevant skills and clearly separated project entries
            from this CV. A blank summary can use an existing project or work
            bullet. Review all changes below.
          </p>
          <strong>
            ATS estimate · {report.score} → {analyze(proposed, job).score} / 100
          </strong>
          {edits.map((k) => (
            <div key={k}>
              <b>{names[k]}</b>
              <p style={{ whiteSpace: "pre-line" }}>{proposed[k]}</p>
            </div>
          ))}
          {!edits.length && (
            <p>
              Your draft already follows this order. Open Analysis for evidence
              and the skill roadmap.
            </p>
          )}
          <small>
            Your current draft and layout are saved in Versions when you apply
            edits.
          </small>
          <button
            className="primary"
            disabled={!edits.length}
            onClick={() => {
              change({
                cv: proposed,
                versions: [
                  snapshot(data, "Before tailoring for " + job.company),
                  ...data.versions,
                ].slice(0, 12),
              });
              setModal("");
              setTab(1);
              toast("Tailored draft ready. Original saved in Versions.");
            }}
          >
            Apply edits
          </button>
        </Modal>
      )}
      {modal === "upload" && <Import close={() => setModal("")} />}
      {modal === "history" && (
        <Modal title="CV versions" close={() => setModal("")}>
          <p>
            Keep up to 12 recent versions. Restoring a version replaces the open
            draft.
          </p>
          <button className="outline" onClick={version}>
            Save current draft
          </button>
          {data.versions.map((v, i) => (
            <div className="row spread" key={i}>
              <div>
                <strong>{v.name}</strong>
                <br />
                <small>
                  {v.date} · ATS {analyze(v.cv, job).score}/100 against current
                  criteria
                </small>
              </div>
              <button
                className="link"
                onClick={() => {
                  if (confirm("Replace the current draft?")) {
                    change({
                      cv: { ...blank, ...v.cv },
                      theme: v.theme,
                      formatting: v.formatting || {},
                    });
                    setModal("");
                  }
                }}
              >
                Restore
              </button>
            </div>
          ))}
        </Modal>
      )}
      {modal === "draft" && (
        <Modal title="Review summary" close={() => setModal("")}>
          <p>
            Based on your selected job, skills and a relevant project or
            experience bullet. Edit for accuracy.
          </p>
          <textarea
            rows={6}
            aria-label="Draft summary"
            value={proposal}
            onChange={(e) => setProposal(e.target.value)}
          />
          <button
            className="primary"
            disabled={!proposal.trim()}
            onClick={() => {
              edit("summary", proposal);
              setModal("");
            }}
          >
            Use summary
          </button>
        </Modal>
      )}
      {modal === "bullet" && (
        <Modal title="Build a project bullet" close={() => setModal("")}>
          {[
            "Action, such as “Built a study planner”",
            "Method or tools",
            "Outcome, such as “saved two hours per week”",
          ].map((s, i) => (
            <label key={i}>
              {s}
              <input
                value={bullet[i]}
                onChange={(e) =>
                  setBullet(
                    bullet.map((b, k) => (k === i ? e.target.value : b)),
                  )
                }
              />
            </label>
          ))}
          <button
            className="primary"
            disabled={bullet.some((v) => !v.trim())}
            onClick={() => {
              edit(
                "projects",
                (
                  cv.projects +
                  "\n- " +
                  bullet[0] +
                  " using " +
                  bullet[1] +
                  ". The project " +
                  bullet[2] +
                  "."
                ).trim(),
              );
              setBullet(["", "", ""]);
              setModal("");
            }}
          >
            Add to projects
          </button>
        </Modal>
      )}
      {modal === "export" && (
        <Modal title="Export your CV" close={() => setModal("")}>
          <p>
            {cv.name.trim()
              ? "Your " +
                theme +
                " CV uses a single-column layout with selectable text."
              : "Add your name before exporting."}
          </p>
          <div className="atsNext">
            <b>ATS readiness · {report.score}/100</b>
            <p>
              {report.tips[0] || "Check spelling and dates before applying."}
            </p>
            <button
              className="link"
              onClick={() => {
                setModal("");
                review();
              }}
            >
              Review score and file readability <ChevronRight />
            </button>
          </div>
          {!cv.email && (
            <p className="error">Your CV is missing an email address.</p>
          )}
          {error && <p className="error">{error}</p>}
          {["pdf", "docx"].map((s) => (
            <button
              className="outline"
              key={s}
              disabled={!cv.name.trim() || busy}
              onClick={() => save(s)}
            >
              <FileText />
              Download {s.toUpperCase()}
            </button>
          ))}
        </Modal>
      )}
    </div>
  );
}
