import React, { useState } from "react";
import { useApp, download, api } from "./common";
import { skillEvidence, skills } from "./domain.js";
import { Route, ExternalLink, Download } from "lucide-react";

const resources: [RegExp, string, string, string, string][] = [
  [
    /^react\b/i,
    "React Learn",
    "https://react.dev/learn",
    "Build a searchable job list with filters, loading and empty states.",
    "Test rapid edits, keyboard navigation and an empty response.",
  ],
  [
    /typescript/i,
    "TypeScript handbook",
    "https://www.typescriptlang.org/docs/handbook/intro.html",
    "Type the data returned by a job search. Handle missing location or salary fields.",
    "Run strict type checking and test an invalid record.",
  ],
  [
    /sql|postgres|mysql/i,
    "SQLBolt",
    "https://sqlbolt.com/",
    "Join applications and interviews. Calculate the interview rate for each role.",
    "Check duplicates and jobs with zero applications against a manual calculation.",
  ],
  [
    /python|pandas/i,
    "Python tutorial",
    "https://docs.python.org/3/tutorial/",
    "Write a script to summarize a sample CSV of vacancies by city.",
    "Include duplicate IDs and blank fields. Save input, output and test cases.",
  ],
  [
    /javascript|css|html|web|vue|angular|node|accessibility/i,
    "MDN Learn",
    "https://developer.mozilla.org/en-US/docs/Learn_web_development",
    "Build a responsive application form with clear validation and keyboard navigation.",
    "Submit on a narrow screen, fix one error with a keyboard and document the steps.",
  ],
  [
    /docker|container/i,
    "Docker workshop",
    "https://docs.docker.com/get-started/workshop/",
    "Containerize a small app and document its required configuration.",
    "Rebuild in a clean directory and verify a health check.",
  ],
  [
    /\bgit/i,
    "Pro Git",
    "https://git-scm.com/book/en/v2",
    "Implement a bug fix on a branch and write a short review request.",
    "Reproduce the bug, show the diff and test the fix after merging.",
  ],
  [
    /excel|power bi|analytics|tableau|data analysis/i,
    "Microsoft Learn",
    "https://learn.microsoft.com/en-us/training/powerplatform/power-bi/",
    "Build a dashboard of sample sales by month and region. Explain one unexpected trend.",
    "Reconcile totals with the source file and demonstrate one decision based on your chart.",
  ],
  [
    /machine learning|tensorflow|pytorch|data science/i,
    "Google ML course",
    "https://developers.google.com/machine-learning/crash-course",
    "Train a simple classifier on public sample data. Keep a separate validation set.",
    "Compare to a baseline and explain two incorrect predictions.",
  ],
  [
    /ux|ui design|figma|product design/i,
    "Figma Learn",
    "https://help.figma.com/hc/en-us/categories/360002051613",
    "Prototype the flow from finding a role to submitting an application.",
    "Watch a volunteer try it and record one design change based on their experience.",
  ],
  [
    /marketing|seo|content|sales/i,
    "Google Search Central",
    "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
    "Draft a landing page for a specific audience and outline two ways to reach them.",
    "Define a conversion event. Ask a peer to identify the intended action.",
  ],
  [
    /java$/i,
    "Learn Java",
    "https://dev.java/learn/",
    "Create a small booking system with validation.",
    "Demonstrate a double booking test and rejection of an invalid date.",
  ],
  [
    /testing|quality assurance|playwright|selenium/i,
    "Testing guide",
    "https://playwright.dev/docs/intro",
    "Create an end-to-end test for a form and its validation errors.",
    "Run with a missing field and a valid submission. Record the expected outcomes.",
  ],
];
export default function Roadmap({ job, cv }) {
  const { data, change, go } = useApp(),
    [choice, select] = useState(""),
    [input, setInput] = useState(""),
    [detail, set] = useState(job);
  React.useEffect(() => {
    let keep = true;
    if (!job.description && job.id)
      api("jobs/" + encodeURIComponent(job.id))
        .then((x) => {
          if (keep) set(x);
        })
        .catch(() => {});
    return () => {
      keep = false;
    };
  }, [job.id]);
  const plan = data.roadmaps?.[job.id] || {},
    list = (
      detail.skills?.length || skills(detail.requirements || "").length
        ? skillEvidence(cv, detail)
        : []
    ).sort(
      (a, b) =>
        ["No match", "Mentioned", "In context"].indexOf(a.kind) -
        ["No match", "Mentioned", "In context"].indexOf(b.kind),
    );
  const items = [
    ...list,
    ...(plan.custom || [])
      .filter((s) => !list.find((v) => v.skill === s))
      .map((skill) => ({ skill, kind: "Personal goal" })),
  ];
  const row = items.find((x) => x.skill === choice) || items[0],
    skill = row?.skill || "";
  const quote =
    skill &&
    [detail.requirements, detail.description]
      .filter(Boolean)
      .join("\n")
      .split(/\n|(?<=[.!?])\s+/)
      .find(
        (s) =>
          (skill.length > 3 && s.toLowerCase().includes(skill.toLowerCase())) ||
          skills(s).includes(skill),
      );
  function patch(update) {
    change((d) => ({
      roadmaps: {
        ...d.roadmaps,
        [job.id]: { ...d.roadmaps?.[job.id], ...update },
      },
    }));
  }
  const id = "skill-" + skill,
    progress = plan[id] || [],
    count = progress.filter(Boolean).length;
  const [, site, url, project, verify] = resources.find((r) =>
    r[0].test(skill),
  ) || [
    null,
    "Free course search",
    "https://www.open.edu/openlearn/search-results?search_api_fulltext=" +
      encodeURIComponent(skill),
    "Use " +
      skill +
      " to complete one task from the " +
      job.title +
      " posting. Produce a sample deliverable and explain your decisions.",
    "Ask someone to check it against the role requirement. Record a revision and how you verified it.",
  ];
  const tasks = [
    [
      row?.kind === "In context" ? "Review your example" : "Learn the basics",
      row?.kind === "In context"
        ? row.line
        : "Follow a free lesson on " +
          skill +
          ". Recreate a small example without copying the instructions.",
    ],
    ["Build a work sample", project],
    ["Check the outcome", verify],
    [
      "Update your CV",
      "After doing the work, write one bullet using this outline. Used " +
        skill +
        " to [action] for [audience]. Verified [actual result] through [method].",
    ],
    [
      "Rehearse aloud",
      "In 60 seconds, explain why you chose " +
        skill +
        ", what went wrong and how the result matters to " +
        job.company +
        ".",
    ],
  ];
  return (
    <section className="road4 stack">
      <div className="row">
        <Route />
        <h3>Skill roadmap</h3>
      </div>
      <p>
        {job.title} · {job.company}
      </p>
      <small>
        Missing terms appear first. Check the posting for mandatory
        qualifications. A missing keyword may just need supporting evidence.
      </small>
      {skill && (
        <>
          <label>
            Focus skill
            <select value={skill} onChange={(e) => select(e.target.value)}>
              {items.map((x) => (
                <option key={x.skill} value={x.skill}>
                  {x.skill} · {x.kind} ·{" "}
                  {(plan["skill-" + x.skill] || []).filter(Boolean).length}/5
                </option>
              ))}
            </select>
          </label>
          {quote && (
            <div className="roleQuote">
              “{quote.trim().slice(0, 250)}
              {quote.trim().length > 250 ? "…" : ""}”
            </div>
          )}
          <div>
            <b>{count} of 5 complete</b>
            <progress max={5} value={count} />
          </div>
          {tasks.map(([title, note], i) => (
            <div className="task4" key={i}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!progress[i]}
                  onChange={(e) =>
                    patch({
                      [id]: tasks.map((_, k) =>
                        k === i ? e.target.checked : !!progress[k],
                      ),
                    })
                  }
                />
                {title}
              </label>
              <p>{note}</p>
              {!i && (
                <a target="_blank" rel="noreferrer" href={url}>
                  {site} <ExternalLink size={14} />
                </a>
              )}
            </div>
          ))}
          <div className="row buttons">
            <button
              className="link"
              onClick={() =>
                download(
                  new Blob(
                    [
                      [
                        job.title,
                        skill,
                        quote,
                        url,
                        ...tasks.map(
                          (v, i) =>
                            (progress[i] ? "[x] " : "[ ] ") + v.join(" — "),
                        ),
                      ]
                        .filter(Boolean)
                        .join("\n\n"),
                    ],
                    { type: "text/plain" },
                  ),
                  "CareerBridge-plan.txt",
                )
              }
            >
              <Download />
              Save plan
            </button>
            <button
              className="link"
              onClick={() => go(3, { ...detail, practiceSkill: skill })}
            >
              Practice interview
            </button>
          </div>
        </>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const value = input.trim();
          if (!value) return;
          patch({
            custom: Array.from(new Set([value, ...(plan.custom || [])])).slice(
              0,
              20,
            ),
          });
          select(value);
          setInput("");
        }}
      >
        <input
          aria-label="Personal skill"
          value={input}
          maxLength={60}
          placeholder="Another required skill"
          onChange={(e) => setInput(e.target.value)}
        />
        <button disabled={!input.trim()} className="outline">
          Add goal
        </button>
      </form>
    </section>
  );
}
