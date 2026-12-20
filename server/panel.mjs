import { buildPlan, planSchema } from "./adaptive.mjs";
import { greeting } from "../src/greeting.js";
import { z } from "zod";
import { question, evaluate } from "./interview.mjs";
import { retrieve, excerpts } from "./coach.mjs";
import { detail } from "./jobs.mjs";
import { localJobs } from "./store.mjs";
import { skills, keywords } from "../src/domain.js";
const profile = z.object({
  plan: planSchema.default([]),
  title: z.string().trim().min(1).max(240),
  company: z.string().max(150),
  topics: z.array(z.string().max(80)).max(200),
  level: z.string().max(40),
  style: z.enum(["Mixed", "Technical", "Behavioral"]),
  variant: z.number().int().nonnegative(),
  count: z.union([z.literal(6), z.literal(10), z.literal(14)]),
  name: z.enum(["Ava", "Michael", "Emma", "Alex"]).default("Ava"),
  jobId: z.string().max(240).default(""),
  description: z.string().max(30000).default(""),
  practiceSkill: z.string().trim().max(80).default(""),
  project: z.string().max(400).default(""),
  evidence: z.array(z.string().max(400)).max(3).default([]),
  turns: z
    .array(
      z.object({
        answer: z.string().trim().min(1).max(6000),
        seconds: z.number().min(0).max(180).default(0),
      }),
    )
    .max(14),
});
const item = (label, text, guide, concepts) => ({
  label,
  text,
  guide,
  concepts,
});
const exercises = [
  [
    /quality assurance|qa engineer|software test|sdet/i,
    "A payment bug only appears on some phones. How would you reproduce it and cover it in the next release?",
    "Record the device and environment, collect logs, isolate one variable at a time, then add a regression test.",
    ["device|version", "log|trace", "isolate|reproduce", "test|regression"],
  ],
  [
    /android|ios developer|mobile|flutter|react native/i,
    "A user submits a form on a train and loses connectivity. How should the app handle the pending submission and avoid duplicates?",
    "Keep a local pending record, expose status, retry after reconnection and use a unique request ID.",
    [
      "local|storage|queue",
      "status|pending",
      "retry|reconnect",
      "duplicate|unique|idempotent",
    ],
  ],
  [
    /human resources|recruit|talent acquisition/i,
    "Two interviewers disagree about a candidate. How would you run a fair debrief and reach a decision?",
    "Return to the role criteria, compare specific evidence independently, check for bias and resolve gaps.",
    ["criteria|rubric", "evidence|example", "bias|fair", "gap|follow|decision"],
  ],
  [
    /civil engineer|construction/i,
    "A contractor proposes an unfamiliar material to recover a schedule delay. What must happen before you can agree?",
    "Review specifications, test performance and compliance, consult the engineer of record and document approval.",
    [
      "specification|requirement",
      "safety|test|standard",
      "approve|review",
      "document|change",
    ],
  ],
  [
    /procurement|logistics|supply chain/i,
    "Your largest supplier reports a two week delay. How do you protect customer orders without committing to unnecessary costs?",
    "Check stock and lead times, prioritize orders, compare alternatives and update customers.",
    [
      "stock|inventory",
      "priority|prioritize",
      "alternative|supplier|cost",
      "communicate|customer|update",
    ],
  ],
  [
    /project manager|scrum master|program manager/i,
    "Two teams need the same person for a release this week. How would you resolve that conflict?",
    "Check the critical path and impact, compare options with the owners and agree on a revised schedule.",
    [
      "critical|dependency",
      "impact|risk",
      "owner|stakeholder",
      "schedule|plan|scope",
    ],
  ],
  [
    /writer|copywriting|content editor/i,
    "A stakeholder wants to publish an impressive claim with no reliable source. How would you handle the deadline and protect reader trust?",
    "Verify the claim, request a source, propose accurate wording and agree on editorial review.",
    ["claim|fact", "source|verify", "wording|rewrite", "review|editor"],
  ],
  [
    /machine learning|data scientist|artificial intelligence|ai engineer/i,
    "A model performs well in validation but fails on new data. What would you investigate?",
    "Check leakage, split strategy, drift and subgroup metrics before retraining.",
    [
      "leak|split",
      "drift|distribution",
      "metric|precision|recall",
      "validation|test",
    ],
  ],
  [
    /react|javascript|frontend|vue|angular|typescript/i,
    "A new release made your largest page slow on older phones. How do you narrow down the cause before changing the code?",
    "Reproduce on a slow device, profile network and rendering work, isolate the change and compare before and after.",
    [
      "device|mobile|phone",
      "profile|performance|measure",
      "render|bundle|network",
      "compare|test|baseline",
    ],
  ],
  [
    /python|backend|node|java|go\b|microservices/i,
    "Two services need the same customer data. How would you keep it consistent when one service goes offline?",
    "Define ownership, describe a retry or queue strategy, explain consistency and reconcile after recovery.",
    [
      "owner|source",
      "retry|queue|event",
      "consistent|consistency|transaction",
      "recover|reconcile|test",
    ],
  ],
  [
    /data|sql|excel|analytics/i,
    "A join doubles your revenue total. What checks would you make before presenting the report?",
    "Check grain and duplicate keys, compare counts, correct the join and reconcile the result.",
    [
      "duplicate|key|grain",
      "join|table",
      "count|aggregate",
      "reconcile|verify|check",
    ],
  ],
  [
    /learning|model|artificial intelligence|ai engineer/i,
    "A model performs well in validation but fails on new data. What would you investigate?",
    "Check leakage, split strategy, drift and subgroup metrics before retraining.",
    [
      "leak|split",
      "drift|distribution",
      "metric|precision|recall",
      "validation|test",
    ],
  ],
  [
    /design|figma|product/i,
    "Usability sessions contradict your product analytics. How do you decide what to change next?",
    "Check how people were sampled, segment events, form a hypothesis and run a small test.",
    ["sample|segment", "user|interview", "hypothesis|reason", "test|prototype"],
  ],
  [
    /embedded|rtos|hardware|firmware|electronics/i,
    "A controller misses its deadline only when logging is enabled. How would you prove the cause and correct it?",
    "Instrument execution timing, isolate blocking I/O, buffer logs and check worst case latency.",
    [
      "timing|time|latency",
      "block|priority",
      "buffer|queue",
      "measure|test|trace",
    ],
  ],
  [
    /security|devops|docker|cloud/i,
    "How would you safely roll out a change across regions while keeping a recovery path?",
    "Stage the rollout, monitor health, agree on rollback thresholds and test recovery.",
    [
      "canary|stage|gradual",
      "monitor|alert",
      "rollback|revert",
      "test|recovery",
    ],
  ],
  [
    /sales|marketing|growth/i,
    "Lead volume doubled, but revenue stayed flat. How would you find the bottleneck?",
    "Compare conversion by stage, source and cohort. Test one change with a measurable success criterion.",
    ["source|channel", "conversion|funnel", "segment|cohort", "measure|test"],
  ],
  [
    /finance|account|audit/i,
    "Two reports disagree just before a monthly close. How would you resolve the difference and document it?",
    "Check the period, trace entries, reconcile balances and obtain a second review.",
    [
      "period|date",
      "entry|transaction",
      "balance|reconcile",
      "review|document",
    ],
  ],
  [
    /support|customer/i,
    "A frustrated customer reports an issue you cannot reproduce. What happens in the next ten minutes?",
    "Acknowledge impact, gather steps and environment, offer a workaround and set a follow-up time.",
    [
      "acknowledge|impact|empathy",
      "step|detail|version",
      "alternative|workaround",
      "follow|update",
    ],
  ],
];
export function panelQuestion(x) {
  const n = x.turns.length,
    title = x.title.slice(0, 85),
    role = title + (x.company ? " at " + x.company.slice(0, 60) : "");
  const topics = x.topics.filter(
    (t) => !["Communication", "Teamwork"].includes(t),
  );
  const topic =
    x.practiceSkill ||
    topics[x.variant % topics.length] ||
    "a skill this position needs";
  const topic2 = topics[(x.variant + 1) % topics.length] || topic;
  const senior = x.level === "Senior",
    early = ["Entry level", "Internship"].includes(x.level);
  const source = x.evidence[0];
  const existing = (idx) =>
    question({
      ...x,
      turns: Array.from({ length: idx }, () => ({ answer: "" })),
      style: "Technical",
      variant: 0,
    });
  const previous = x.turns.at(-1)?.answer || "";
  const used = skills(previous)[0];
  const focus = skills(source || "")[0] || topic;
  const detailMention = previous.match(
    /\b\d+(?:\.\d+)?(?:%|\s+(?:percent|users|requests|seconds|hours|customers|days|students|tests|ms)\b)/i,
  )?.[0];
  const intro = item(
    "Introductions",
    x.variant % 3 === 1
      ? "Hello, I’m " +
          x.name +
          ". Thanks for coming back. We’re discussing the " +
          role +
          " role. In about a minute, what experience best explains why this is your next step?"
      : x.variant % 3 === 2
        ? "Welcome, I’m " +
          x.name +
          ". Let’s start with your path into " +
          title +
          ". What’s one project that made you want to pursue this work?"
        : x.name === "Alex"
          ? `Hi, I’m Alex. Thanks for joining me to discuss the ${role} position. We’ll look at your experience and work through a scenario. Could you introduce yourself and tell me what drew you to this role?`
          : greeting(x.name),
    "Connect your current work or studies to a relevant project and a clear reason for applying.",
    [
      "study|student|degree|experience|work|graduate",
      "project|built|created|led|intern",
      "interest|enjoy|because|excited|want",
      ...topics.slice(0, 2),
    ],
  );
  const motivation = item(
    "Motivation",
    `What made you choose this particular ${title} opening${x.company ? " at " + x.company : ""}? What would you like to contribute?`,
    "Name a specific responsibility and connect it to something you can already do.",
    [
      ...topics.slice(0, 2),
      "because|interest|mission",
      "contribute|bring|help|build",
      "team|customer|user",
    ],
  );
  const past = item(
    "Portfolio",
    x.practiceSkill
      ? "Let’s look at " +
          x.practiceSkill +
          ". Tell me about a time you used it, or walk me through how you would try it on a small task for this role. What would you check?"
      : x.project
        ? `I noticed “${x.project.slice(0, 72)}” on your CV. What was the hardest decision you personally made on that work?`
        : `Tell me about ${early ? "a class, internship or personal project" : senior ? "an initiative you led across teams" : "a project you owned"} where you used ${topic}. What did you own, and what changed?`,
    "Identify the problem, your personal contribution and one measurable outcome.",
    [
      "goal|problem|challenge|needed",
      "i built|i chose|i led|i designed|i made|i implemented",
      "result|improv|reduce|learn",
      "because|trade|decided",
    ],
  );
  const follow = item(
    "Follow-up",
    /\b(?:not sure|don.t know|no experience|haven.t done)\b/i.test(previous)
      ? "That’s okay. Think about a smaller task from a course or your own practice. How would you check that your first attempt worked?"
      : previous.length < 50
        ? "Could you take me through one specific example, starting with your first action?"
        : (detailMention
            ? "You mentioned " +
              (used ? used + " and " : "") +
              detailMention +
              ". "
            : used
              ? "You mentioned " + used + ". "
              : "Thanks for explaining that. ") +
          (/\d|measur|result/i.test(previous)
            ? "How did you establish the baseline and separate your impact from other factors?"
            : "What evidence would convince a teammate that your approach worked?"),
    "Explain what you compared, how you measured it and what you would change next.",
    [
      "baseline|before|compare",
      "measure|metric|rate|time|result",
      "test|verify|feedback",
      "change|adjust|improve",
    ],
  );
  const duty = item(
    "Job brief",
    source
      ? `I’d like to focus on this part of the posting. “${source.length > 175 ? source.slice(0, 172).split(" ").slice(0, -1).join(" ") + "…" : source}” How would you approach that in your first few weeks?`
      : `Which part of the ${title} role would take the most preparation? How would you get up to speed?`,
    "Translate the requirement into a first task, the people involved and a way to check progress.",
    [
      focus,
      "first|plan|start",
      "team|mentor|stakeholder",
      "feedback|measure|verify|check",
    ],
  );
  const exercise =
    exercises.find(([r]) => r.test(title)) ||
    exercises.find(([r]) => r.test(topics.join(" ")));
  const deeper = exercise
    ? item("Practical exercise", exercise[1], exercise[2], exercise[3])
    : existing(3);
  const challenge = item(
    "Changing constraints",
    `Suppose a deadline for a ${title} project is cut in half. What would you simplify, and what would you refuse to compromise on?`,
    "Define a minimum outcome, explain risk, preserve critical checks and communicate a realistic scope.",
    [
      "scope|priority|simplify",
      "quality|risk|safe|test",
      "time|deadline",
      "team|communicate|stakeholder",
    ],
  );
  const teamwork = question({
    ...x,
    style: "Behavioral",
    turns: [{ answer: "" }],
  });
  const growth = item(
    "Reflection",
    `Tell me about feedback you initially disagreed with. How did you respond, and what do you do differently now?`,
    "Describe one piece of feedback, your reaction and a visible change in your work.",
    [
      "feedback|review",
      "listen|ask|discuss",
      "change|learn|improve",
      "result|now|since",
    ],
  );
  const depth = item(
    "Role skills",
    `When would ${topic2} be a poor fit for a task in this role? Walk me through an alternative and how you would decide.`,
    "Compare two options against a real constraint, then explain how you would validate the choice.",
    [
      topic2,
      "constraint|limit|cost|risk",
      "instead|alternative|compare",
      "test|check|measure",
    ],
  );
  const leadership = item(
    "Collaboration",
    senior
      ? "A team you mentor has missed two milestones. How would you address the cause without taking over their work?"
      : "You are blocked on an unfamiliar task and your mentor is busy. What would you try, and when would you reach out?",
    "Describe the investigation, when help is needed, a clear question and how you follow through.",
    [
      "investigate|research|review",
      "ask|mentor|help|team",
      "time|deadline|risk",
      "update|follow|document",
    ],
  );
  const closing = source
    ? item(
        "Reflection on the role",
        "What would you want the hiring team to remember about your fit for this position, and which skill would you still need to develop?",
        "Connect one strength to the job, give evidence and name a learning plan.",
        [
          focus,
          "strength|experience|project|example",
          "develop|improve|learn",
          "plan|practice|mentor",
        ],
      )
    : existing(4);
  const questions = item(
    "Your questions",
    x.variant % 3 === 1
      ? "We have a few minutes left. What would you ask your future manager about priorities or success in the first ninety days?"
      : x.variant % 3 === 2
        ? "What would you want to learn from the team before deciding whether this role fits your goals?"
        : `Before we wrap up, what would you like to ask me about this team or the ${title} role?`,
    "Ask a specific, open question about success criteria, team culture, mentoring or an upcoming challenge.",
    [
      "what|how|which|could|can",
      "team|mentor|manager|role",
      "success|challenge|goal|measure|expect|process",
    ],
  );
  const probe = item(
    "Follow-up",
    used
      ? "Let’s stay with " +
          used +
          " for a moment. If your first attempt failed, what would you check before changing the solution?"
      : "Let’s take that a step further. If a teammate challenged your approach, how would you test your assumptions together?",
    "Describe a failure signal, a way to isolate the cause and a small test before committing to a change.",
    [
      "risk|fail|error|assumption",
      "isolate|check|compare|debug|diagnose",
      "test|measure|evidence|verify",
      "team|review|share|change",
    ],
  );
  const cases = x.variant % 2 ? [deeper, existing(0)] : [existing(0), deeper];
  const core =
    x.style === "Behavioral"
      ? [teamwork, growth, cases[0], leadership]
      : x.style === "Technical"
        ? [cases[0], depth, cases[1], challenge]
        : [cases[0], teamwork, cases[1], growth];
  const plan =
    x.count === 6
      ? [intro, past, follow, core[0], duty, questions]
      : x.count === 10
        ? [
            intro,
            motivation,
            past,
            follow,
            duty,
            core[0],
            core[1],
            core[2],
            closing,
            questions,
          ]
        : [
            intro,
            motivation,
            past,
            follow,
            duty,
            core[0],
            core[1],
            core[2],
            probe,
            ...(x.style === "Technical"
              ? [teamwork, challenge, leadership]
              : x.style === "Behavioral"
                ? [leadership, cases[1], challenge]
                : [depth, leadership, challenge]),
            closing,
            questions,
          ];
  const p = plan[n];
  if (
    p?.label === "Follow-up" &&
    x.variant % 3 !== 0 &&
    n < 6 &&
    previous.length > 45 &&
    !/not sure|no experience|don.t know/i.test(previous)
  ) {
    const anchor = detailMention || used;
    return {
      ...p,
      text:
        (anchor
          ? "You mentioned " + anchor + ". "
          : "Let’s stay with that example. ") +
        (x.variant % 3 === 1
          ? "If you had half the time, what would you keep and how would you protect the outcome?"
          : "Which alternative did you consider, and what evidence would have made you choose it?"),
      guide:
        x.variant % 3 === 1
          ? "Identify the essential outcome, a scope cut and the checks you would preserve."
          : "Compare two options, a constraint, evidence and the decision you would change.",
      concepts:
        x.variant % 3 === 1
          ? [
              "priority|essential|keep",
              "cut|reduce|defer|remove",
              "test|check|verify",
              "outcome|result|quality",
            ]
          : [
              "alternative|instead|option",
              "constraint|limit|cost",
              "test|compare|evidence",
              "decision|choose|change",
            ],
    };
  }
  if (
    p?.label === "Follow-up" &&
    x.plan?.length &&
    previous.length > 45 &&
    !detailMention &&
    !used
  ) {
    const topicHint = keywords(previous)
      .filter(
        (w) =>
          w.length > 5 &&
          !/because|myself|really|should|wanted|worked|example/.test(w),
      )
      .slice(0, 2)
      .join(" and ");
    if (topicHint)
      return {
        ...p,
        text:
          "You mentioned " +
          topicHint +
          ". What was one assumption behind your approach, and how did you check it?",
        concepts: [
          "assum|expect|hypothesis",
          "because|reason|based",
          "check|test|confirm|compare",
          "result|learn|change|improve",
        ],
        guide:
          "State your assumption, why it seemed reasonable, the check you ran and how the result affected your next decision.",
      };
  }
  return x.plan?.[n] &&
    !["Follow-up", "Introductions", "Your questions"].includes(p.label)
    ? { ...p, ...x.plan[n] }
    : p;
}
export async function preparePanel(input) {
  const x = profile.parse({ ...input, plan: [], turns: [] });
  const base = Array.from({ length: x.count }, (_, i) =>
    panelQuestion({
      ...x,
      turns: Array.from({ length: i }, () => ({ answer: "" })),
    }),
  );
  const result = await buildPlan(x, base, input);
  return { ...result, upcoming: result.plan[1]?.text || base[1].text };
}
export async function runPanel(body) {
  const x = profile.parse(body);
  if (!x.turns.length) {
    const job =
      detail(x.jobId) || (await localJobs()).find((j) => j.id === x.jobId);
    const description = [job?.requirements, job?.description || x.description]
      .filter(Boolean)
      .join("\n");
    if (description) {
      const ranked = await retrieve(
        x.practiceSkill +
          " " +
          x.title +
          " responsibilities " +
          x.topics.slice(0, 6).join(" "),
        excerpts(description).map((t) => ["Job", t]),
        3,
      );
      x.evidence = ranked.map((s) => s.text);
      x.topics = [
        ...new Set([...skills(x.evidence.join(" ")), ...x.topics]),
      ].slice(0, 50);
    }
  }
  if (x.turns.length > x.count) throw Error("Too many answers");
  if (x.turns.length < x.count && !body.finish) {
    const prompt = panelQuestion(x);
    const next =
      x.turns.length + 1 < x.count
        ? panelQuestion({ ...x, turns: [...x.turns, { answer: "" }] })
        : null;
    // A follow-up depends on the candidate's answer, so it cannot be synthesized ahead.
    return {
      prompt: {
        ...prompt,
        upcoming:
          (body.planning && !x.turns.length) || next?.label === "Follow-up"
            ? undefined
            : next?.text,
      },
      topics: x.topics,
      evidence: x.evidence,
    };
  }
  const rows = [];
  for (const [i, t] of x.turns.entries()) {
    const prior = x.turns.slice(0, i);
    const prompt = panelQuestion({ ...x, turns: prior });
    const review = await evaluate(prompt, t.answer, t.seconds, prior);
    rows.push({
      label: prompt.label,
      question: prompt.text,
      answer: t.answer,
      review,
    });
  }
  const last = rows.at(-1);
  if (last?.label === "Your questions" && x.evidence.length) {
    const words = new Set(keywords(last.answer));
    const ranked = x.evidence
      .map((text) => ({
        text,
        hits: keywords(text).filter((k) => words.has(k)).length,
      }))
      .sort((a, b) => b.hits - a.hits);
    if (ranked[0].hits) last.reference = ranked[0].text;
  }
  return { rows };
}

export async function rehearse(body) {
  const x = profile.parse(body);
  const answer = z.string().trim().min(1).max(6000).parse(body.retry);
  const question = z.string().min(1).max(1600).parse(body.question);
  if (x.turns.length >= x.count) throw Error("Invalid question number");
  const prompt = panelQuestion(x);
  return evaluate({ ...prompt, text: question }, answer, 0, x.turns);
}
