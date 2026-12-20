import React, { useState } from "react";
import {
  Check,
  ChevronRight,
  Download,
  FileSearch,
  ScanText,
} from "lucide-react";
import { api, download, useApp } from "./common";
import { analyze } from "./domain.js";
import "./readiness.css";

function FileCheck({ cv, theme, formatting }) {
  const [busy, setBusy] = useState(false),
    [result, set] = useState<any[]>([]);
  async function inspect() {
    setBusy(true);
    set([]);
    for (const format of ["pdf", "docx"]) {
      try {
        const audit = await api("cv/export", {
          cv,
          theme,
          formatting,
          format,
          inspect: true,
        });
        set((prev) => [...prev, { format, ...audit }]);
      } catch (e) {
        set((prev) => [...prev, { format, error: e.message }]);
      }
    }
    setBusy(false);
  }
  return (
    <div className="parseBox">
      <h3>
        <FileSearch size={19} /> File readability
      </h3>
      <p>
        Generate both files and read the text back. Check the section order,
        contact details and any missing text before you apply.
      </p>
      <button
        className="outline"
        disabled={busy || !cv.name.trim()}
        onClick={inspect}
      >
        <ScanText />
        {busy ? "Reading exports…" : "Check exported files"}
      </button>
      {!cv.name.trim() && <small>Add your name to check both files.</small>}
      <div aria-live="polite">
        {result.map((r) => (
          <details key={r.format}>
            <summary>
              {r.format.toUpperCase()} ·{" "}
              {r.error
                ? "Check failed"
                : r.missing.length
                  ? "Review " + r.missing.length + " fields"
                  : "All filled fields detected"}
            </summary>
            {r.error ? (
              <p>{r.error}</p>
            ) : (
              <>
                <small>
                  {r.pages > 0 && r.pages + " pages · "}
                  {r.fields} fields checked. This test ignores whitespace and
                  capitalization.
                </small>
                {!!r.missing.length && (
                  <p className="error">
                    Review these fields in the export · {r.missing.join(", ")}
                  </p>
                )}
                <pre tabIndex={0}>{r.text}</pre>
                <button
                  className="link"
                  onClick={() =>
                    download(
                      new Blob([r.text], { type: "text/plain" }),
                      "CV-" + r.format + "-extracted.txt",
                    )
                  }
                >
                  Save extracted text <Download />
                </button>
              </>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}

export default function Readiness({ report, focus, names }) {
  const { data } = useApp(),
    { cv, theme, formatting, target: job, versions } = data;
  const prior = versions[0];
  const delta = prior ? report.score - analyze(prior.cv, job).score : 0;
  const action = report.fixes[0];
  function save() {
    const text = [
      "CareerBridge · ATS readiness",
      job?.title,
      report.score +
        " / 100 · " +
        (report.targeted ? "Job-specific estimate" : "General estimate"),
      "Review guide only. Employers use different screening systems.",
      ...report.groups.flatMap((g) => [
        "",
        g.name + " · " + g.earned + "/" + g.max,
        ...g.rows.map(
          (r) =>
            r.label +
            " · " +
            r.earned +
            "/" +
            r.max +
            (r.earned < r.max ? " — " + r.tip : ""),
        ),
      ]),
      ...(report.targeted
        ? [
            "",
            "Skills shown in contributions — " +
              (report.proven.join(", ") || "None"),
            "Mentioned only — " + (report.unproven.join(", ") || "None"),
            "Missing keywords — " + (report.target.gaps.join(", ") || "None"),
          ]
        : []),
    ];
    download(
      new Blob([text.filter((v) => v != null).join("\n")], {
        type: "text/plain",
      }),
      "CV-readiness.txt",
    );
  }
  return (
    <div className="ats">
      <div className="atsHead">
        <span>ATS readiness</span>
        <button
          onClick={save}
          aria-label="Download score report"
          title="Download score report"
        >
          <Download />
        </button>
      </div>
      <div className="atsNumber">
        <strong>{report.score}</strong> / 100
      </div>
      <b>{report.targeted ? job.title : "General CV review"}</b>
      {prior && (
        <small className="compareScore">
          {delta === 0
            ? "No change"
            : (delta > 0 ? "+" : "") + delta + " points"}{" "}
          since the last saved version, scored against the same criteria.
        </small>
      )}
      <p>
        {report.targeted
          ? "Job fit includes detected skills and evidence of using them in your work or projects."
          : job
            ? "No specific skills detected for this job. Only general checks apply."
            : "Select a target job to include skill coverage and experience."}{" "}
        This estimate cannot predict an employer’s screening decision.
      </p>
      <div className="atsBars">
        {report.groups.map((g) => (
          <details key={g.name}>
            <summary>
              <span>
                <ChevronRight size={15} />
                {g.name}
              </span>
              <b>
                {g.earned} / {g.max}
              </b>
              <i>
                <i style={{ width: (100 * g.earned) / g.max + "%" }} />
              </i>
            </summary>
            {g.rows.map((r) => (
              <div className="checkItem" key={r.label}>
                <div>
                  <b>{r.label}</b>
                  <span>
                    {r.earned === r.max && <Check size={15} />}
                    {r.earned}/{r.max}
                  </span>
                </div>
                {r.earned < r.max && (
                  <>
                    <p>{r.tip}</p>
                    <button className="link" onClick={() => focus(r.field)}>
                      Edit {names[r.field].toLowerCase()} <ChevronRight />
                    </button>
                  </>
                )}
              </div>
            ))}
          </details>
        ))}
      </div>
      {action ? (
        <div className="atsNext">
          <small>Suggested next edit</small>
          <p>{action.tip}</p>
          <button className="link" onClick={() => focus(action.field)}>
            Go to {names[action.field].toLowerCase()} <ChevronRight />
          </button>
        </div>
      ) : (
        <div className="atsNext">
          All checks passed. Proofread dates and confirm each claim.
        </div>
      )}
      {report.targeted && (
        <div className="atsSkills">
          {[
            ["Demonstrated", report.proven],
            ["Mentioned only", report.unproven],
            ["Missing keywords", report.target.gaps],
          ].map(([label, items]) => (
            <div key={label}>
              <h3>{label}</h3>
              <div>
                {items.length ? (
                  items.map((t) => <span key={t}>{t}</span>)
                ) : (
                  <small>None</small>
                )}
              </div>
            </div>
          ))}
          <p>
            Use skills you can demonstrate. For full evidence credit, start a
            project or work line with an action and describe the task in at
            least five words.
          </p>
        </div>
      )}
      <FileCheck
        key={JSON.stringify([cv, theme, formatting])}
        cv={cv}
        theme={theme}
        formatting={formatting}
      />
    </div>
  );
}
