import { CoachCard } from "./Coach";
import React, { useState } from "react";
import { api, Empty, Ring, Modal, download, useApp } from "./common";
import { analyze, match } from "./domain.js";
import { Tags } from "./Jobs";
import {
  AudioLines,
  ChevronRight,
  Download,
  Trash2,
  FileText,
  BriefcaseBusiness,
} from "lucide-react";
export function Report({ report: r, auto = false }: any) {
  const { data, change } = useApp();
  const best = [...r.turns].sort((a, b) => b.review.score - a.review.score)[0];
  const actual = data.reports.find((v) => v.id === r.id) || r;
  const saveCoach = React.useCallback(
    (coach) =>
      change((d) => ({
        reports: d.reports.map((v) => (v.id === r.id ? { ...v, coach } : v)),
      })),
    [r.id],
  );
  const mean = (key) =>
    Math.round(r.turns.reduce((n, t) => n + t.review[key], 0) / r.turns.length);

  const weak = [...r.turns].sort((a, b) => a.review.score - b.review.score)[0];
  const goal = [
    [
      "Relevance",
      mean("relevance") / 40,
      "Answer the exact question in the first sentence. Connect it to one duty from the role.",
    ],
    [
      "Coverage",
      mean("depth") / 35,
      "Explain one constraint, a decision you made and how you checked it.",
    ],
    [
      "Structure",
      mean("clarity") / 25,
      "Give the context in one sentence, focus on your action and close with an outcome.",
    ],
  ].sort((a, b) => Number(a[1]) - Number(b[1]))[0];
  const spoken = r.turns.map((t) => t.review.wpm).filter(Boolean);
  const previous = data.reports.find(
    (v) =>
      v.title === r.title &&
      v.style === r.style &&
      v.date < r.date &&
      v.turns.length === r.turns.length,
  );
  const practice = r.turns
    .map((t, i) => ({ ...t, index: i + 1 }))
    .sort((a, b) => a.review.score - b.review.score)
    .slice(0, 3);
  function save() {
    const text = [
      r.title + " · " + r.company,
      new Date(r.date).toLocaleString(),
      r.score + "/100",
      goal[0] + " · " + goal[2],
      actual.coach?.text || "",
      ...Object.entries<any>(actual.examplesByTurn || {}).map(
        ([key, v]) => "Question " + (+key + 1) + " coaching · " + v.text,
      ),
      r.confidence
        ? "Confidence before " +
          r.confidence +
          "/5 · After " +
          (actual.after ? actual.after + "/5" : "Unrated")
        : "",
      ...Object.entries<any>(actual.retries || {}).map(
        ([key, v]) =>
          "Rehearsal " +
          (+key + 1) +
          " · " +
          v.result.score +
          "/100\n" +
          v.text +
          "\n" +
          v.result.next,
      ),
      ...r.turns.map((t) =>
        [
          t.question,
          t.answer,
          t.review.score + "/100",
          t.review.strong,
          t.review.next,
          t.review.guide,
        ].join("\n"),
      ),
    ].join("\n\n");
    download(new Blob([text], { type: "text/plain" }), "Interview review.txt");
  }
  return (
    <>
      <div className="row spread">
        <h2>Interview report</h2>
        <button className="outline" onClick={save}>
          <Download />
          Download
        </button>
      </div>
      <div className="panel card">
        <div className="row">
          <Ring score={r.score} />
          <div>
            <h2>{r.title}</h2>
            <p>
              {[
                r.company,
                r.style,
                r.level,
                new Date(r.date).toLocaleDateString(),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="rubric">
          {[
            ["Relevance", mean("relevance"), 40],
            ["Coverage", mean("depth"), 35],
            ["Structure", mean("clarity"), 25],
          ].map(([k, n, d]: any) => (
            <div key={k}>
              <div className="row spread">
                <strong>{k}</strong>
                <small>
                  {n}/{d}
                </small>
              </div>
              <progress max={d} value={n} />
            </div>
          ))}
        </div>
        <h3>Session summary</h3>
        <div className="trace5" aria-label="Scores by question">
          {r.turns.map((t, i) => (
            <button
              key={i}
              title={t.label + " · " + t.review.score + "/100"}
              onClick={() =>
                document
                  .getElementById("review-" + r.id + "-" + i)
                  ?.scrollIntoView({ block: "center", behavior: "smooth" })
              }
            >
              <b>{t.review.score}</b>
              <span>
                <i style={{ height: t.review.score + "%" }} />
              </span>
              <small>Q{i + 1}</small>
            </button>
          ))}
        </div>
        <p>
          {r.turns.length} answers reviewed.{" "}
          {best.review.score >= 50
            ? "Your strongest response was question " +
              (r.turns.indexOf(best) + 1) +
              ". " +
              best.review.strong
            : "Start with a concrete example and explain one decision you made."}{" "}
          {r.turns.filter(
            (t) => t.label !== "Your questions" && t.review.words < 18,
          ).length > 0
            ? "Add an example to your shorter answers."
            : ""}
        </p>
        <div className="miniStats">
          <div>
            <strong>
              {r.turns.length}/{r.count || r.turns.length}
            </strong>
            <small>Completed</small>
          </div>
          <div>
            <strong>
              {spoken.length
                ? Math.round(spoken.reduce((a, b) => a + b, 0) / spoken.length)
                : "—"}
            </strong>
            <small>Words per minute</small>
          </div>
          <div>
            <strong>
              {previous
                ? (r.score >= previous.score ? "+" : "") +
                  (r.score - previous.score)
                : "—"}
            </strong>
            <small>Change vs last similar session</small>
          </div>
        </div>
        <h3>Next practice goal · {goal[0]}</h3>
        <p>{goal[2]}</p>
        <p>
          Revisit question {r.turns.indexOf(weak) + 1}. {weak.review.next}
        </p>
        <small>
          Practice scores combine relevance (40), coverage of expected concepts
          (35) and structure (25). They assess transcript content and may miss
          valid answers.
        </small>
      </div>
      <div className="panel card">
        <h3>Your next rehearsal</h3>
        <p>
          Open a question below to try a new answer. Then compare it with your
          original score. Each question in the transcript also offers a worked
          example.
        </p>
        {r.confidence > 0 && (
          <label>
            Confidence after practice · started at {r.confidence}/5
            <select
              value={actual.after || 0}
              onChange={(e) => {
                const after = +e.target.value;
                change((d) => ({
                  reports: d.reports.map((v) =>
                    v.id === r.id ? { ...v, after } : v,
                  ),
                }));
              }}
            >
              <option value="0">Rate yourself</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}/5
                </option>
              ))}
            </select>
            <small>
              For your own reflection. This has no effect on your score.
            </small>
          </label>
        )}
        {practice.map((t) => (
          <details key={t.index}>
            <summary>
              Q{t.index} · {t.label} · {t.review.score}/100
            </summary>
            <p>{t.question}</p>
            <p>
              <b>Try again</b> · {t.review.next} {t.review.guide}
            </p>
            <Retry report={actual} index={t.index - 1} />
          </details>
        ))}
        {!!r.evidence?.length && (
          <details>
            <summary>Role requirements used</summary>
            {r.evidence.map((v) => (
              <p key={v}>{v}</p>
            ))}
          </details>
        )}
      </div>
      {r.planner && (
        <details className="panel card">
          <summary>Question sources · {r.planner}</summary>
          <small>
            {r.generated || 0} model-generated questions. The interview library
            supplies the remaining prompts and follow-ups.
          </small>
          {r.examples?.map((e, i) => (
            <p key={i}>CV · {e}</p>
          ))}
          {r.evidence?.map((e, i) => (
            <p key={i}>Posting · {e}</p>
          ))}
        </details>
      )}
      <CoachCard
        auto={auto}

        saved={actual.coach}
        onSave={saveCoach}
        request={{
          task: "interview",
          role: r.title,
          description: r.evidence?.join("\n"),
          query: "What should I practice next?",
          evidence:
            "Weakest question: " +
            weak.question +
            " Candidate said: " +
            weak.answer.slice(0, 260) +
            " Expected: " +
            weak.review.guide +
            " Next step: " +
            weak.review.next +
            " Strongest response: " +
            best.answer.slice(0, 150) +
            "\n" +
            r.turns
              .map(
                (t, i) =>
                  "Q" +
                  (i + 1) +
                  " " +
                  t.label +
                  " " +
                  t.question.slice(0, 85) +
                  " · " +
                  (t.review.missing || []).slice(0, 2).join(",") +
                  " " +
                  " (" +
                  t.review.score +
                  "/100) — " +
                  t.answer.slice(0, 150),
              )
              .join("\n")
              .slice(0, 4250),
        }}
      />
      {r.turns.map(({ question, answer, review: v }, i) => (
        <article id={"review-" + r.id + "-" + i} key={i} className="card panel">
          <div className="row spread">
            <strong>Question {i + 1}</strong>
            <span className="score">{v.score}/100</span>
          </div>
          <h3>{question}</h3>
          <blockquote>{answer}</blockquote>
          {r.turns[i].reference && (
            <aside className="roleQuote">
              Related detail from the posting<p>{r.turns[i].reference}</p>
              <small>
                Use this as a starting point. Ask the hiring team to confirm
                details.
              </small>
            </aside>
          )}
          <Tags
            items={[
              "Relevance " + v.relevance + "/40",
              "Coverage " + v.depth + "/35",
              "Structure " + v.clarity + "/25",
              v.words + " words",
              ...(v.wpm ? [v.wpm + " words/min"] : []),
            ]}
          />
          {!v.semantic && (
            <small>
              Short answer or model unavailable. Keyword checks only.
            </small>
          )}
          <p>
            {v.strong} {v.next}
          </p>
          {v.criteria?.length > 0 && (
            <div className="criteria5">
              {v.criteria.map((c, k) => (
                <span key={k} className={c.hit ? "found" : ""}>
                  {c.hit ? "✓ " : "Explore · "}
                  {c.term}
                </span>
              ))}
            </div>
          )}
          <div className="tip">
            <div>
              <strong>Answer outline</strong>
              <div>{v.guide}</div>
            </div>
          </div>
          <details className="example5">
            <summary>How could I answer this better?</summary>
            <Example report={r} index={i} />
          </details>
        </article>
      ))}
    </>
  );
}
export default function Progress() {
  const { data, change, go, applications } = useApp(),
    [report, set] = useState(null);
  const { reports, cv, target, tracked } = data,
    info = target && match(target, cv),
    quality = analyze(cv),
    readinessCV = analyze(cv, target);
  const average = reports.length
    ? Math.round(reports.reduce((s, r) => s + r.score, 0) / reports.length)
    : 0;
  const readiness = Math.round(
    quality.score * 0.4 +
      (info?.score || 0) * 0.3 +
      (reports[0]?.score || 0) * 0.3,
  );
  const trend = reports.slice(0, 10).reverse();
  return (
    <div className="wrap section">
      <h1>My progress</h1>
      <div className="metrics">
        {[
          ["ATS readiness", readinessCV.score + "/100"],
          ["Interviews", reports.length],
          ["Average interview", reports.length ? average + "%" : "—"],
          [
            "Applications",
            tracked.filter(
              (t) =>
                t.stage !== "Interested" && t.job.source !== "CareerBridge",
            ).length +
              applications.filter((a) => a.stage !== "Withdrawn").length,
          ],
        ].map(([s, v]) => (
          <div key={s} className="panel card">
            <p>{s}</p>
            <h1>{v}</h1>
          </div>
        ))}
      </div>
      <div className="tilegrid">
        <div className="card panel">
          <div className="row">
            <Ring score={readiness} />
            <h2>Career readiness</h2>
          </div>
          <p>
            40% general CV readiness, 30% selected job skill match and 30%
            latest interview. Missing activities count as zero.
          </p>
          <h3>
            {target
              ? target.title + " · " + target.company
              : "Select a target job"}
          </h3>
          {info ? (
            <>
              <p>
                {info.hits.length} of {target.skills.length} detected skills on
                your CV.{" "}
                {info.gaps.length ? "Review these gaps before applying." : ""}
              </p>
              <Tags items={info.gaps} />
            </>
          ) : (
            <p>Choose CV match or practice from any job to see skill gaps.</p>
          )}
          <button className="outline" onClick={() => go(target ? 2 : 0)}>
            {target ? "Improve my CV" : "Find jobs"}
            <ChevronRight />
          </button>
        </div>
        <div className="card panel">
          <h2>Interview scores</h2>
          {trend.length ? (
            <>
              <div className="chart">
                {trend.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => set(r)}
                    title={r.title}
                    style={{ height: Math.max(2, r.score) + "%" }}
                  >
                    <span>{r.score}</span>
                  </button>
                ))}
              </div>
              <small>
                Up to 10 recent sessions, oldest to newest. Select a bar to see
                feedback.
              </small>
            </>
          ) : (
            <p>Finish a practice interview to chart your scores.</p>
          )}
          <button className="primary" onClick={() => go(3)}>
            <AudioLines />
            Practice interview
          </button>
        </div>
      </div>
      <h2>Interview history</h2>
      {reports.length ? (
        reports.map((r) => (
          <div className="card panel row spread history" key={r.id}>
            <button onClick={() => set(r)}>
              <span className="score">{r.score}%</span>
              <div>
                {r.title} {r.company && " · " + r.company}
                <small>
                  {new Date(r.date).toLocaleString()} · {r.style} ·{" "}
                  {r.turns.length} answers
                </small>
              </div>
              <ChevronRight />
            </button>
            <button
              className="icon"
              aria-label="Delete report"
              onClick={() => {
                if (confirm("Delete this interview and transcript?"))
                  change({ reports: reports.filter((other) => r !== other) });
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))
      ) : (
        <Empty title="No completed interviews yet" icon={AudioLines}>
          <p>Your last 40 completed sessions will appear here.</p>
        </Empty>
      )}
      {report && (
        <Modal wide title="Session details" close={() => set(null)}>
          <Report report={report} />
        </Modal>
      )}
    </div>
  );
}

function Retry({ report: r, index: i }) {
  const { change } = useApp();
  const t = r.turns[i],
    saved = r.retries?.[i];
  const [text, set] = useState(saved?.text || ""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function run() {
    wait(true);
    fail("");
    try {
      const {
        title,
        company,
        topics,
        level,
        style,
        variant,
        count,
        name,
        evidence,
      } = r;
      const result = await api("interview/rehearse", {
        title,
        plan: r.plan,
        practiceSkill: r.practiceSkill,
        company,
        topics,
        level,
        style,
        variant,
        count,
        name,
        evidence,
        turns: r.turns.slice(0, i).map(({ answer }) => ({ answer })),
        question: t.question,
        retry: text,
      });
      change((d) => ({
        reports: d.reports.map((v) =>
          v.id === r.id
            ? { ...v, retries: { ...v.retries, [i]: { text, result } } }
            : v,
        ),
      }));
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="retry4 stack">
      <label>
        Rehearse a stronger answer
        <textarea
          value={text}
          maxLength={3500}
          rows={4}
          onChange={(e) => set(e.target.value)}
          placeholder="Describe what you did, why and how you checked it."
        />
      </label>
      <button className="outline" disabled={busy || !text.trim()} onClick={run}>
        {busy ? "Reviewing…" : "Retry this question"}
      </button>
      {error && <p className="error">{error}</p>}
      {saved && text === saved.text && (
        <div role="status">
          <b>
            Original {t.review.score} → Rehearsal {saved.result.score}/100
          </b>
          <p>
            {saved.result.strong} {saved.result.next}
          </p>
          <small>Your original report stays unchanged.</small>
        </div>
      )}
    </div>
  );
}
function Example({ report: r, index: i }) {
  const { data, change } = useApp(),
    t = r.turns[i],
    v = t.review,
    actual = data.reports.find((v) => v.id === r.id) || r;
  const gaps = v.missing || [];
  const example =
    t.label === "Your questions"
      ? "What would a strong first three months in this role look like, and how would you measure that?"
      : t.label === "Introductions"
        ? "I’m currently [studying or working in a field]. My experience with [relevant example] led me to this role because [specific responsibility]."
        : t.label === "Portfolio"
          ? "My part in [project] was [decision]. I chose [method] over [alternative] because [constraint]. I checked it by [test] and observed [result]."
          : t.label === "Follow-up"
            ? "I started with [baseline or assumption]. I checked it against [comparison] and found [actual result]. That changed my next step to [action]."
            : "My first step would be [specific action] because [reason]. I would compare [two approaches] against [constraint] and verify the outcome by [check].";
  return (
    <div className="stack">
      <p>
        {gaps.length
          ? "Revisit " +
            gaps.join(", ") +
            ". Explain how each point affects your decision."
          : "Compare your answer with the outline. Make your reasoning explicit."}
      </p>
      <div className="roleQuote">{example}</div>
      <CoachCard
        label="Show a stronger example"
        saved={actual.examplesByTurn?.[i]}
        onSave={(a) =>
          change((d) => ({
            reports: d.reports.map((x) =>
              x.id === r.id
                ? { ...x, examplesByTurn: { ...x.examplesByTurn, [i]: a } }
                : x,
            ),
          }))
        }
        request={{
          task: "answer",
          role: r.title,
          description: r.evidence?.join("\n"),
          query: "Question " + (i + 1) + ". " + t.question,
          evidence: [
            "Response " + t.answer.slice(0, 1150),
            "Target " + v.guide,
            "Check " + gaps.join(", "),
            "CV " + (r.examples || []).join(" "),
          ].join("\n"),
        }}
      />
    </div>
  );
}
