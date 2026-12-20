import { skills, keywords } from "../src/domain.js";
import { similarity } from "./inference.mjs";
// Each prompt includes an answer outline and concept groups with common synonyms.
const scenarios = [
  [
    /embedded|hardware|firmware|electrical|fpga|robotics/i,
    "A sensor sometimes loses samples when the CPU is busy. How would you diagnose and prevent that?",
    "Measure interrupt latency against the sampling interval, buffer events and test for overflow under load.",
    [
      "interrupt|timing|latency",
      "buffer|queue|dma",
      "test|measure|trace|oscilloscope",
      "overflow|loss|load",
    ],
  ],
  [
    /front.?end|web developer|react|ui engineer/i,
    "A search page freezes as you type, and old search results sometimes replace new ones. How would you fix it?",
    "Profile rendering, debounce requests, cancel stale responses and test on a slow connection.",
    [
      "profile|render|measure",
      "debounce|throttle|delay",
      "stale|abort|race|cancel|cache",
      "test|slow|network",
    ],
  ],
  [
    /product design|designer|ux|researcher/i,
    "Students keep abandoning a sign-up form on mobile. How would you find the cause and decide what to redesign?",
    "Review the funnel, observe users, prototype a simpler flow and compare completion rates.",
    [
      "research|interview|observe|users",
      "prototype|mockup|design",
      "friction|accessibility|usability|form",
      "test|rate|metric|funnel",
    ],
  ],
  [
    /data|machine learning|applied scientist|ai engineer|analyst/i,
    "A dashboard shows a sudden drop in weekly active users. How would you check whether the drop is real?",
    "Check event tracking and missing data, compare segments and historical baselines, then validate the hypothesis independently.",
    [
      "data|event|logging|tracking",
      "cohort|segment|group",
      "baseline|compare|trend|week",
      "verify|test|hypothesis|validate",
    ],
  ],
  [
    /security|devops|reliability|infrastructure|cloud/i,
    "A deployment has increased errors for a small group of users. Walk me through your response.",
    "Assess impact using logs, contain the incident with a rollback, verify recovery and add monitoring.",
    [
      "logs|metrics|trace",
      "impact|severity|scope",
      "rollback|roll back|revert|contain",
      "verify|test|monitor|alert",
    ],
  ],
  [
    /software|developer|full.?stack|backend|platform|engineer|programmer/i,
    "A client retries a request after a timeout and creates a duplicate order. How would you prevent that?",
    "Use an idempotency key, enforce a unique constraint in a transaction and test concurrent retries.",
    [
      "idempotency|idempotent|request id|key|token",
      "unique|database|constraint|dedup",
      "atomic|transaction|lock|concurrent",
      "test|retry|retries",
    ],
  ],
  [
    /marketing|growth|content/i,
    "Your campaign attracts clicks but very few sign-ups. How would you improve it on a limited budget?",
    "Segment the audience, examine conversion at each step, test one change and compare acquisition costs.",
    [
      "audience|segment",
      "conversion|funnel|rate",
      "test|experiment",
      "cost|budget|return",
    ],
  ],
  [
    /sales|success|support|account executive/i,
    "A customer is considering leaving because a feature is missing. How would you handle the conversation?",
    "Listen to their use case, clarify impact, agree on a workaround and follow up with the customer.",
    [
      "listen|empathy|understand",
      "need|impact|why",
      "alternative|workaround|solution",
      "follow|check|confirm",
    ],
  ],
  [
    /product|program|project|manager|operations/i,
    "Two stakeholders want competing features before the same deadline. How would you decide what to ship?",
    "Clarify outcomes, compare impact and effort, align stakeholders and measure adoption.",
    [
      "goal|outcome|need",
      "impact|priority|prioritize",
      "effort|cost|trade",
      "measure|success|adoption",
    ],
  ],
];
function q(label, text, guide, concepts) {
  return { label, text, guide, concepts };
}
export function question({
  title,
  company,
  level,
  topics,
  turns,
  style,
  variant = 0,
}) {
  const n = turns.length,
    short = title.slice(0, 90),
    role = short + (company ? " at " + company.slice(0, 60) : "");
  const focus = topics.filter(
    (s) => !["Teamwork", "Communication"].includes(s),
  );
  const topic = focus[variant % focus.length] || "a core skill for this role";
  const context =
    level === "Senior"
      ? "a project you led across teams"
      : level === "Internship"
        ? "a class or personal project"
        : "a project you worked on";
  const opening = q(
    "Introduction",
    `Welcome! You’re interviewing for ${role}. Tell me about ${context} that prepared you for this role. What did you personally contribute?`,
    "Connect a real project to the role. Describe the problem, your specific contribution and what changed.",
    [
      "built|implemented|designed|led|created|developed|managed|wrote",
      "problem|goal|challenge|needed|wanted",
      "result|learned|improvement|improved|reduced|increased|achieved",
      ...focus.slice(0, 2),
    ],
  );
  const skill = q(
    "Role skills",
    `For the ${short} role, tell me how you would apply ${topic}. What would you compare it against, and why?`,
    `Describe a concrete use of ${topic}, an alternative, the constraint behind your choice and how you would verify it.`,
    [
      topic,
      "alternative|instead|versus|compared|other",
      "because|trade|cost|time|constraint",
      "test|check|measure|validate",
    ],
  );
  const scenario = scenarios.find(([r]) => r.test(title));
  const special = [
    [
      /react|frontend|javascript|typescript/i,
      "Your app works with a mouse but keyboard users cannot complete checkout. How would you debug and test a fix?",
      "Trace focus order, use native controls, provide accessible labels and test with a keyboard and screen reader.",
      [
        "focus|tab",
        "keyboard|screen reader",
        "semantic|native|label",
        "test|accessibility",
      ],
    ],
    [
      /sql|postgres|database|redis|data engineer/i,
      "A query is slow only when traffic spikes. Which evidence would you collect before changing it?",
      "Measure query plans and wait times, check locks and indexes and reproduce under load before comparing latency.",
      [
        "plan|explain",
        "lock|wait|contention",
        "index|scan",
        "load|latency|benchmark",
      ],
    ],
    [
      /embedded|firmware|microcontroller|rtos/i,
      "A battery powered device resets once every few days. How would you separate a power issue from a firmware fault?",
      "Read reset causes, instrument voltage and stack usage, and correlate watchdog logs with a reproducible load.",
      [
        "voltage|power|battery",
        "reset|watchdog",
        "memory|stack|firmware",
        "trace|logs|reproduce",
      ],
    ],
    [
      /design|figma|product manager/i,
      "A redesign increased sign-ups but reduced retention. How would you decide whether to keep it?",
      "Compare cohorts over time, interview affected users, isolate the change and define a decision threshold.",
      [
        "cohort|segment",
        "retention|conversion",
        "interview|usability|user",
        "experiment|threshold|test",
      ],
    ],
    [
      /software|python|backend|engineer|developer/i,
      "A service slows down when a dependency is unavailable. What should clients see, and how would you protect the system?",
      "Set timeouts and bounded retries with backoff. Consider a circuit breaker or a cached response. Verify recovery with a failure test.",
      [
        "timeout|deadline",
        "retry|retries|backoff",
        "cache|fallback|circuit",
        "test|measure|recover",
      ],
    ],
  ].find(([r]) => r.test(title + " " + topics.join(" ")));
  const practical = special
    ? q("Practical exercise", special[1], special[2], special[3])
    : null;
  const technical = scenario
    ? q(
        "Case study",
        scenario[1] +
          (level === "Senior" ? " Include the trade-offs at scale." : ""),
        scenario[2],
        scenario[3],
      )
    : q(
        "Case study",
        `As a ${short}, how would you use ${topic} to deliver a project with a tight deadline and incomplete information?`,
        "Name the missing information, prioritize risks, agree on a small first deliverable and check the result.",
        [
          topic,
          "risk|assumption|clarify",
          "deadline|priority|scope",
          "check|test|review",
        ],
      );
  const behavior = q(
    "Teamwork",
    `Think of a disagreement during ${context}. How did you reach a decision, and what happened afterwards?`,
    "Describe both perspectives, the evidence you used and the effect on the team.",
    [
      "team|colleague|teammate",
      "disagree|different|conflict|challenge",
      "listen|evidence|discuss|data",
      "result|agreed|outcome|learned",
    ],
  );
  const prev = turns.at(-1)?.answer || "";
  const used = skills(prev)[0];
  let follow = q(
    "Follow-up",
    prev.length < 45
      ? `Let’s make that concrete. Can you walk me through one example relevant to ${short}, from the first step to the outcome?`
      : (used
          ? "You mentioned " + used + ". In that context, "
          : "Thinking about that example, ") +
          (/\d|measure|metric/i.test(prev)
            ? "what else could explain the result, and how would you rule that out?"
            : "how would you measure success, and what would you change if the result fell short?"),
    "Name a baseline, a measurable outcome and one specific test or adjustment.",
    [
      "baseline|before|compare",
      "measure|rate|metric|time|result",
      "change|test|check|verify|adjust",
    ],
  );
  if (
    n &&
    ((style === "Technical" && n === 1) || (style === "Mixed" && n === 2))
  ) {
    const last = question({
      title,
      company,
      level,
      topics,
      style,
      variant,
      turns: turns.slice(0, -1),
    });
    const missing = last.concepts.filter((c) => !mentions(c, prev));
    if (
      missing.length >= last.concepts.length - 1 &&
      last.label !== "Role skills"
    ) {
      const area = missing[0].split("|")[0];
      follow = q(
        "Follow-up",
        "Let’s return to the scenario. Where does " +
          area +
          " fit in your solution, and how would you test it?",
        last.guide,
        [...missing.slice(0, 2), "test|check|simulate|verify|measure"],
      );
    }
  }
  const closing = q(
    "Closing",
    `What would you focus on in your first month as a ${short}, and how would you know you were making progress?`,
    "Set a realistic learning goal, a first deliverable and a way to get feedback.",
    [
      "learn|understand|research",
      "build|deliver|ship|complete",
      "feedback|mentor|manager",
      "goal|measure|progress",
    ],
  );
  const alt = q(
    "Problem solving",
    `What is a common mistake when working with ${topic} in a ${short} position? How would you catch it before it affects others?`,
    "Give a specific failure mode and a repeatable check. Explain how you would prevent a recurrence.",
    [
      topic,
      "error|mistake|fail|risk",
      "test|check|review",
      "prevent|avoid|automate",
    ],
  );
  const first =
      variant % 3 === 1
        ? skill
        : variant % 3 === 2 && practical
          ? practical
          : technical,
    second = variant % 3 === 1 ? technical : skill;
  return (
    style === "Technical"
      ? [
          first,
          follow,
          second,
          practical && practical !== first ? practical : alt,
          closing,
        ]
      : style === "Behavioral"
        ? [opening, behavior, follow, closing, skill]
        : [opening, first, follow, second, behavior]
  )[n];
}
function mentions(concept, answer) {
  const normalized = answer.toLowerCase();
  return concept
    .split("|")
    .map((x) => x.trim().toLowerCase())
    .find(
      (v) =>
        v.length > 0 &&
        (v.length > 4
          ? normalized.includes(v)
          : normalized.split(/[^a-z0-9+#]+/).includes(v)),
    );
}
export async function evaluate(prompt, answer, seconds, prior = []) {
  const words = answer.trim().split(/\s+/).filter(Boolean),
    unique = new Set(keywords(answer));
  const covered = prompt.concepts.filter((c) => mentions(c, answer));
  const criteria = prompt.concepts.map((c) => ({
    hit: covered.includes(c),
    term: mentions(c, answer) || c.split("|")[0],
  }));
  const missing = criteria.filter((c) => !c.hit).map((c) => c.term);
  const reused = prior.some(
    (t) => keywords(t.answer).join(" ") === keywords(answer).join(" "),
  );
  const missed = missing;
  const repeat =
    reused ||
    unique.size < 5 ||
    unique.size < words.length * 0.15 ||
    answer.toLowerCase() === prompt.text.toLowerCase();
  const scores =
    words.length > 3
      ? await similarity(answer, [prompt.guide, prompt.text]).catch(() => null)
      : null;
  const coverage = covered.length / prompt.concepts.length;
  const related = scores
    ? Math.max(
        0,
        Math.min(1, (Math.max(scores[0], scores[1] * 0.85) - 0.09) * 1.9),
      )
    : Math.min(1, coverage);
  if (prompt.label === "Your questions") {
    const isQuestion =
      /\b(what|how|when|which|could|would|can|why|where|who)\b/i.test(answer);
    const relevant = covered.length >= 2 || related > 0.32;
    const specific =
      covered.length >= 3 ||
      /first|month|week|year|initial|project|priority|priorities/i.test(answer);
    const relevance = reused ? 0 : relevant ? 40 : Math.round(25 * related);
    const depth = reused ? 0 : specific && relevant ? 35 : relevant ? 20 : 5;
    const clarity = reused
      ? 0
      : isQuestion && words.length >= 6
        ? 25
        : isQuestion
          ? 12
          : 0;
    return {
      criteria,
      missing,
      score: relevance + depth + clarity,
      relevance,
      depth,
      clarity,
      strong: reused
        ? "This repeats a previous answer."
        : isQuestion && relevant
          ? "You asked a focused question about the role."
          : "Use this opportunity to learn about the team.",
      next:
        specific && isQuestion && relevant
          ? "Listen for a concrete example and ask how you could contribute."
          : "Try asking what success would look like after your first three months.",
      guide: prompt.guide,
      wpm: null,
      words: words.length,
      semantic: !!scores,
    };
  }
  const evidence = [
    /\b(i|my|we)\b/i,
    /because|so that|instead|since|reason|therefore/i,
    /\d|impact|result|improved|reduced|increased|verified|measured|tested/i,
    /first|then|finally|after|next|when|example/i,
  ].filter((r) => r.test(answer)).length;
  const limit = repeat
    ? 0.1
    : words.length < 18
      ? covered.length >= 3
        ? 0.85
        : 0.55
      : words.length < 30 && !(coverage === 1 && evidence >= 3)
        ? 0.85
        : 1;
  const relevance = Math.round(
      40 * Math.max(related, Math.min(0.5, coverage * 0.55)) * limit,
    ),
    depth = Math.round(35 * Math.min(1, coverage) * limit),
    clarity = Math.round(
      (evidence * 4 + Math.min(9, words.length / 5)) *
        limit *
        (related < 0.15 && !covered.length ? 0.25 : 1),
    );
  const score = relevance + depth + clarity,
    wpm = seconds > 4 ? Math.round((words.length * 60) / seconds) : null;
  const strong = reused
    ? "This repeats an earlier answer."
    : covered.length
      ? "You addressed " +
        covered
          .slice(0, 3)
          .map((s) => mentions(s, answer))
          .join(", ") +
        "."
      : relevance > 20
        ? "Your example relates to the question."
        : "The answer needs a closer connection to the question.";
  const next = reused
    ? "Respond to the new question directly. Use a different decision or detail from the example."
    : repeat || (words.length < 18 && covered.length < 3)
      ? "Start by answering the question directly. " + prompt.guide
      : missed.length
        ? "Go deeper on " + missed.slice(0, 2).join(" and ") + "."
        : evidence < 3
          ? "Explain why you chose that approach and how you checked the outcome."
          : "Strengthen the example by describing a limitation or alternative.";
  return {
    criteria,
    missing,
    score,
    relevance,
    depth,
    clarity,
    strong,
    next,
    guide: prompt.guide,
    wpm,
    words: words.length,
    semantic: !!scores,
  };
}
