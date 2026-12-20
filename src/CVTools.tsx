import { Evidence } from "./Hiring";
import React, { useState } from "react";
import { Plus, Check, ArrowRight, Lightbulb } from "lucide-react";
import { CoachCard } from "./Coach";
import { Modal } from "./common";
import { skills } from "./domain.js";
export function Entry({ cv, edit }: any) {
  const [kind, setKind] = useState("");
  const fields = {
    experience: ["Job title", "Employer", "Dates", "Contributions"],
    education: [
      "Degree or qualification",
      "Institution",
      "Dates",
      "Coursework or honors",
    ],
    projects: ["Project title", "Tools and methods", "Dates", "Contributions"],
  };
  return (
    <div className="stack">
      <div>
        <h3>Add a structured entry</h3>
        <small>Build each entry with consistent headings and bullets.</small>
      </div>
      <div className="buttons row">
        {Object.keys(fields).map((k) => (
          <button className="outline" key={k} onClick={() => setKind(k)}>
            <Plus />
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      {kind && (
        <Modal title={"Add " + kind} close={() => setKind("")}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const [a, b, c, d] = [
                ...new FormData(e.currentTarget).values(),
              ].map((v) => String(v).trim());
              const text = [
                [a, b, c].filter(Boolean).join(" | "),
                ...d
                  .split("\n")
                  .filter(Boolean)
                  .map((s) => "- " + s.replace(/^[-*• ]+/, "")),
              ].join("\n");
              edit(kind, [cv[kind], text].filter(Boolean).join("\n\n"));
              setKind("");
            }}
          >
            {fields[kind].map((label, i) => (
              <label key={label}>
                {label}
                {i === 3 ? (
                  <textarea
                    name="details"
                    placeholder="One item per line"
                    rows={4}
                    maxLength={1600}
                  />
                ) : (
                  <input required={i < 2} name={"part" + i} maxLength={150} />
                )}
              </label>
            ))}
            <button className="primary">Add to CV</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
export function CVAnalysis({ cv, job, edit, report }: any) {
  const [selection, set] = useState(0),
    [proposal, propose] = useState("");
  const evidence = [cv.experience, cv.projects].join("\n");
  const proven = skills(evidence),
    listed = skills(cv.skills),
    missing = listed.filter((s) => !proven.includes(s));
  const entries = ["experience", "projects"]
    .flatMap((key) => cv[key].split("\n").map((text, i) => ({ text, key, i })))
    .filter(({ text }) => /^[-*•]/.test(text.trim()));
  const chosen = entries[selection] || entries[0];
  const words = Object.values(cv)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const flags = [
    words > 800 &&
      "Consider trimming less relevant details to keep the CV focused.",
    !/(19|20)\d\d/.test(cv.education) &&
      "Include your education dates or expected graduation year.",
    entries.some((v) => v.text.length > 220) &&
      "Split long bullets into separate achievements.",
    entries.some((v) =>
      /responsible for|helped with|worked on/i.test(v.text),
    ) && "Replace vague openings like “worked on” with your specific action.",
    entries.length !== new Set(entries.map((v) => v.text.toLowerCase())).size &&
      "Remove repeated achievement bullets.",
    cv.links &&
      !/https?:|github|linkedin|www\./i.test(cv.links) &&
      "Make sure your portfolio links include the full URL.",
  ].filter(Boolean);
  const request = {
    role: job?.title || cv.role,
    jobId: job?.id,
    description: [job?.requirements, job?.description, job?.skills?.join(", ")]
      .filter(Boolean)
      .join("\n")
      .slice(0, 20000),
  };
  return (
    <>
      <div className="miniStats">
        {[
          [words, "Words"],
          [entries.length, "Bullets"],
          [proven.length, "Skills in context"],
        ].map(([v, k]) => (
          <div key={k}>
            <strong>{v}</strong>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <Evidence cv={cv} job={job} student />
      {missing.length > 0 && (
        <div>
          <h3>Skills to back up</h3>
          <p>
            You listed {missing.join(", ")}. Add a relevant project or
            experience bullet showing how you used each skill.
          </p>
        </div>
      )}
      {flags.map((t) => (
        <div key={String(t)} className="tip">
          <Lightbulb />
          {t}
        </div>
      ))}
      <CoachCard
        auto={words > 5}
        key={JSON.stringify([cv, job?.id])}
        request={{
          ...request,
          task: "cv",
          query:
            "Give two edits grounded in the CV. Prioritize these review checks: " +
            report.fixes
              .slice(0, 3)
              .map((r) => r.label)
              .join(", ") +
            ". Skills needing examples: " +
            report.unproven.slice(0, 6).join(", ") +
            ". Learning goals only: " +
            (report.target?.gaps.slice(0, 5).join(", ") || "none detected") +
            ". Do not invent a score.",
          evidence: [
            "Skills: " + cv.skills.slice(0, 160),
            "Work: " + cv.experience.slice(0, 2200),
            "Projects: " + cv.projects.slice(0, 2200),
            "Education: " + cv.education.slice(0, 90),
            "Summary: " + cv.summary.slice(0, 250),
          ].join("\n"),
        }}
      />
      {chosen && (
        <>
          <label>
            Choose a bullet to improve
            <select value={selection} onChange={(e) => set(+e.target.value)}>
              {entries.map((v, i) => (
                <option key={i} value={i}>
                  {v.text.slice(0, 76)}
                </option>
              ))}
            </select>
          </label>
          <CoachCard
            key={chosen.text}
            label="Suggest a rewrite"
            request={{
              task: "rewrite",
              role: cv.role,
              query: "Rewrite this bullet using only its facts.",
              evidence: chosen.text,
            }}
            onApply={propose}
          />
          {proposal && (
            <Modal title="Check your revised bullet" close={() => propose("")}>
              <p>Original</p>
              <blockquote>{chosen.text}</blockquote>
              <label>
                Proposed edit
                <textarea
                  value={proposal}
                  rows={4}
                  onChange={(e) => propose(e.target.value)}
                />
              </label>
              <p>Verify every claim before replacing the original.</p>
              <button
                className="primary"
                disabled={!proposal.trim()}
                onClick={() => {
                  const lines = cv[chosen.key].split("\n");
                  lines[chosen.i] =
                    "- " + proposal.trim().replace(/^[-•* ]+/, "");
                  edit(chosen.key, lines.join("\n"));
                  propose("");
                }}
              >
                Replace bullet
              </button>
            </Modal>
          )}
        </>
      )}
    </>
  );
}
