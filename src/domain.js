const vocabulary = {
  JavaScript: ["js", "javascript", "ecmascript"],
  TypeScript: ["ts", "typescript"],
  React: ["react.js", "reactjs"],
  "Node.js": ["nodejs", "node js"],
  "Next.js": ["nextjs"],
  Vue: ["vue.js", "vuejs"],
  "C++": ["cpp"],
  "C#": ["c sharp"],
  "Machine learning": ["machine learning", "ml"],
  "Generative AI": ["genai", "llms", "llm", "generative ai"],
  "Data analysis": ["data analytics", "analyze data"],
  "UI design": ["user interface", "ui/ux"],
  "UX research": ["user research", "usability testing"],
  "Product design": ["ux design", "interaction design"],
  REST: ["restful", "rest api", "rest apis"],
  PostgreSQL: ["postgres"],
  AWS: ["amazon web services"],
  GCP: ["google cloud"],
  "CI/CD": ["continuous integration", "continuous delivery"],
  Go: ["golang"],
  Python: [],
  "Power BI": ["powerbi"],
  "UX design": ["user experience design"],
  "Financial analysis": [],
  "Quality assurance": ["qa testing"],
  "Unit testing": ["unit tests"],
  "Spring Boot": [],
  "Scikit-learn": ["sklearn"],
  "Data visualization": [],
  "Microsoft Office": ["ms office"],
  "React Native": [],
  "Social media": [],
  "Customer service": [],
  "Business analysis": [],
  "Problem solving": ["problem-solving"],
  "Technical writing": [],
  "Public relations": [],
  "Supply chain": [],
  "Time management": [],
  "Team leadership": [],
  "Market research": [],
  "Content writing": [],
  "Google Analytics": [],
  SAP: [],
  QuickBooks: [],
  Laravel: [],
  Flutter: [],
  Dart: [],
  MERN: [],
  Odoo: [],
  PowerPoint: [],
  Bootstrap: [],
  Tailwind: ["tailwindcss"],
  Jest: [],
  Oracle: [],
  WordPress: [],
  Shopify: [],
  Salesforce: [],
  ETL: [],
  "Data engineering": [],
  Tableau: [],
  "Prompt engineering": [],
  RAG: [],
  LangChain: [],
  "Hugging Face": [],
  OpenCV: [],
  ".NET": ["dotnet"],
  "ASP.NET": [],
  Nuxt: [],
  Firebase: [],
  Supabase: [],
  MATLAB: [],
  AutoCAD: [],
  PCB: [],
  Arduino: [],
  FreeRTOS: [],
  Kotlin: [],
  "Mechanical engineering": [],
  "Civil engineering": [],
  "Electrical engineering": [],
  "Human resources": ["hr management"],
  "UI/UX": [],
  Photoshop: [],
  Canva: [],
  Illustrator: [],
  "Graphic design": [],
  "Video editing": [],
  "A/B testing": ["ab testing"],
  "Distributed systems": ["distributed computing"],
  "Project management": ["project manager"],
  "Product management": ["product manager"],
  "Computer vision": [],
  "Natural language processing": ["nlp"],
  "Deep learning": [],
  "Computer architecture": [],
  "Embedded systems": ["embedded software", "firmware"],
  "Customer support": ["customer service"],
  "Business development": [],
  "Financial modeling": ["financial modelling"],
  "Digital marketing": [],
  "Content marketing": [],
  "Public speaking": [],
  Teamwork: ["team player", "cross-functional", "collaboration"],
  Communication: ["communication skills", "communicate effectively"],
};
for (const word of "Java Kotlin Rust Ruby Swift PHP Scala Bash SQL HTML CSS Angular Svelte Redux GraphQL Django Flask FastAPI Spring Rails Linux Git Docker Kubernetes Terraform Ansible Azure Redis Kafka MongoDB MySQL DynamoDB Snowflake Spark Databricks Tableau Excel Pandas NumPy PyTorch TensorFlow Statistics Experimentation Figma Sketch Prototyping Wireframing Accessibility Typography Illustration Branding Photoshop Illustrator CAD AutoCAD SolidWorks MATLAB Simulink RTOS FPGA VHDL Verilog Arduino ESP32 UART I2C SPI Microcontrollers Networking Security Testing Automation Selenium Cypress Playwright JUnit DevOps Agile Scrum Jira Salesforce CRM Sales Marketing SEO Copywriting Research Recruiting Accounting Finance Auditing Forecasting Negotiation Leadership Mentoring".split(
  " ",
))
  vocabulary[word] ??= [];
const patterns = Object.entries(vocabulary).map(([name, aliases]) => [
  name,
  new RegExp(
    "(?:^|[^a-z0-9])(?:" +
      [name, ...aliases].map((x) => x.replace(/[.+]/g, "\\$&")).join("|") +
      ")(?![a-z0-9])",
    name === "Go" ? "" : "i",
  ),
]);
export function skills(text = "") {
  const found = patterns
    .filter(([, pattern]) => pattern.test(text))
    .map(([k]) => k);
  if (/\bC(?: programming| language|\/C\+\+|,| and C\+\+)/.test(text))
    found.push("C");
  return found;
}
export function keywords(text) {
  return [
    ...new Set(text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || []),
  ].filter(
    (w) =>
      !"the and for our that with job have you your who from using work this role position are will more what new how can their team all they about able other into best experience"
        .split(" ")
        .includes(w),
  );
}
const patternsByName = new Map(patterns);
function hasSkill(text, skill) {
  const pattern = patternsByName.get(skill);
  if (pattern) return pattern.test(text);
  if (skill === "C") return skills(text).includes("C");
  const escape = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?:^|[^a-z0-9])" + escape + "(?![a-z0-9])", "i").test(
    text,
  );
}
export function requirementsFor(job) {
  const supplied = (job?.skills || [])
    .filter((v) => typeof v === "string" && v.trim())
    .map((s) => s.trim());
  const list = [...supplied, ...skills(job?.requirements || "")];
  if (!list.length) list.push(...skills(job?.description || ""));
  return [
    ...new Map(
      list.map((s) => {
        const name =
          patterns.find(
            ([n, p]) =>
              p.test(s) &&
              [n, ...vocabulary[n]].some(
                (x) => x.toLowerCase() === s.toLowerCase(),
              ),
          )?.[0] || s;
        return [name.toLowerCase(), name];
      }),
    ).values(),
  ];
}
export function skillText(cv) {
  return [
    "summary",
    "skills",
    "experience",
    "projects",
    "education",
    "certifications",
    "awards",
    "additional",
    "languages",
  ]
    .map((k) => cv[k] || "")
    .join("\n");
}
export function match(job, cv) {
  const text = skillText(cv);
  const requirements = requirementsFor(job);
  const hits = requirements.filter((s) => hasSkill(text, s));
  const gaps = requirements.filter((s) => !hits.includes(s));
  const extra = keywords(job.title || "").filter((w) =>
    keywords(text).includes(w),
  );
  return {
    hits,
    gaps,
    score:
      requirements.length && text.trim()
        ? Math.round((hits.length / requirements.length) * 100)
        : null,
    extra,
  };
}
export const blank = {
  name: "",
  role: "",
  email: "",
  phone: "",
  location: "",
  links: "",
  summary: "",
  skills: "",
  experience: "",
  projects: "",
  education: "",
  certifications: "",
  languages: "",
  awards: "",
  additional: "",
};
const action =
  /^(built|implemented|delivered|led|created|wrote|improved|designed|managed|developed|optimized|optimised|tested|automated|reduced|launched|analy[sz]ed|increased|organized|deployed|coordinated|planned|processed|assessed|maintained|supported|conducted|resolved|trained|mentored|presented|researched|evaluated|drafted|published|prepared|produced|sold|negotiated|reconciled|integrated|configured|collaborated|facilitated|reviewed|taught|streamlined|documented|validated|audited|delivered|assisted|translated|implemented|refactored|migrated|debugged|reported|achieved|tracked|grew|secured|engineered|shipped|established|handled|supervised|recruited|edited|updated|calculated|saved|served|led|constructed|conduct|build|design|manage|lead|develop|maintain|support|analyze|coordinate|create|implement|deliver|monitor|test|teach|prepare)\b/i;
const metric =
  /(?:\b\d[\d,.]*\s*(?:%|users?|people|hours?|students?|customers?|tests?|clients?|ms|seconds?|requests?|projects?|records?|members?|days?|teams?|countries|interviews?|orders?|reports?|minutes?|patients?|transactions?|participants?|sales|months?|weeks?|x\b)(?![a-z])|(?:PKR|Rs\.?|USD|\$|£|€)\s*\d)/i;
const placeholder =
  /\b(?:lorem ipsum|your (?:full )?name|your email|insert here|TBD|TODO|replace me|sample text)\b|\[(?:number|your [^\]]+|result|method|project|action|tool|company|date|x)\]|\uFFFD/i;
const terms = (t) => t.trim().split(/\s+/).filter(Boolean);
const cleanLine = (t) => t.trim().replace(/^[-•*–▪]+\s*/, "");
const keyLine = (t) =>
  cleanLine(t)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!]+$/, "");
const narrative = (t) =>
  !t.includes(" | ") &&
  terms(t).length >= 5 &&
  !placeholder.test(t) &&
  t.split(/[,;|]/).length < terms(t).length * 0.75;
export function analyze(input, job = null) {
  const cv = { ...blank, ...input };
  const target = job ? match(job, cv) : null;
  const count = target ? target.hits.length + target.gaps.length : 0;
  const targeted = count > 0;
  const groups = [];
  const group = (name, checks) => {
    const rows = checks.map(
      ([label, field, tip, amount, general, specific]) => {
        const max = targeted ? specific : general;
        const earned = Math.round(Number(amount) * max);
        return { label, field, tip, max, earned };
      },
    );
    groups.push({
      name,
      rows,
      earned: rows.reduce((n, r) => n + r.earned, 0),
      max: rows.reduce((n, r) => n + r.max, 0),
    });
  };
  const evidenceField = cv.experience.trim() ? "experience" : "projects";
  const bullets = ["experience", "projects"]
    .flatMap((k) => cv[k].split(/\n/).map(cleanLine))
    .filter(narrative);
  const unique = [...new Map(bullets.map((t) => [keyLine(t), t])).values()];
  const skillsList = new Set(
    cv.skills
      .split(/[,;•|\n]/)
      .map(keyLine)
      .filter((t) => /[\p{L}]/u.test(t) && !placeholder.test(t)),
  );
  const phone = cv.phone.replace(/\D/g, "");
  const email = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(cv.email.trim());
  const contact =
    (/^\+?[\d ().-]+$/.test(cv.phone.trim()) &&
      phone.length >= 7 &&
      phone.length <= 15) ||
    /^(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)[^\s|]+\.[^\s|]+|^(?:linkedin|github)\.com\/\S+/i.test(
      cv.links.trim(),
    );
  const titleOk = /\p{L}/u.test(cv.role) && !placeholder.test(cv.role);
  group("Contact & headline", [
    [
      "Name",
      "name",
      "Use the name you want employers to see.",
      /\p{L}/u.test(cv.name) &&
        !placeholder.test(cv.name) &&
        !/@/.test(cv.name),
      5,
      4,
    ],
    [
      "Email",
      "email",
      "Add a complete email address and check for spaces.",
      email,
      7,
      5,
    ],
    [
      "Phone or portfolio",
      cv.links ? "links" : "phone",
      "Add a reachable phone number or a full portfolio URL.",
      contact,
      4,
      3,
    ],
    [
      "Role headline",
      "role",
      "Add the job title or your area of expertise under your name.",
      titleOk,
      4,
      2,
    ],
  ]);
  const summary = terms(cv.summary).length;
  const eduYear = /\b(?:19|20)\d\d\b/.test(cv.education);
  group("Sections & dates", [
    [
      "Focused summary",
      "summary",
      summary > 85
        ? "Trim the summary to 85 words or fewer."
        : "Use 10–85 words to connect your focus with a real achievement.",
      summary >= 10 && summary <= 85 && !placeholder.test(cv.summary),
      7,
      5,
    ],
    [
      "Specific skills",
      "skills",
      "List at least three distinct skills separated by commas.",
      Math.min(3, Math.max(skillsList.size, skills(cv.skills).length)) / 3,
      8,
      6,
    ],
    [
      "Education",
      "education",
      "Add a qualification, school or relevant course.",
      terms(cv.education).length >= 2 &&
        !placeholder.test(cv.education) &&
        /\p{L}/u.test(cv.education),
      8,
      6,
    ],
    [
      "Education year",
      "education",
      "Include a graduation or expected completion year.",
      eduYear && /\p{L}/u.test(cv.education),
      5,
      3,
    ],
  ]);
  const active = unique.filter((t) => action.test(t));
  const measured = unique.some((t) => metric.test(t));
  group("Experience & projects", [
    [
      "Contributions",
      evidenceField,
      "Describe two distinct contributions of at least five words each. A course project counts.",
      Math.min(2, unique.length) / 2,
      12,
      8,
    ],
    [
      "Action verbs",
      evidenceField,
      "Start each contribution with what you did, such as Built, Tested or Led.",
      unique.length ? active.length / unique.length : 0,
      10,
      7,
    ],
    [
      "Concrete outcome",
      evidenceField,
      "Add a real measure of scale or impact if available. Never invent a number.",
      measured,
      12,
      9,
    ],
  ]);
  const badField = Object.keys(blank).find((k) => placeholder.test(cv[k]));
  const repeated = bullets.find(
    (v, i) => bullets.findIndex((t) => keyLine(t) === keyLine(v)) !== i,
  );
  const long = unique.find((t) => terms(t).length > 40);
  const substantial =
    terms(
      [cv.education, cv.projects, cv.experience, cv.summary, cv.skills].join(
        " ",
      ),
    ).length >= 15;
  const locate = (t) =>
    t && cv.projects.includes(t) ? "projects" : evidenceField;
  group("Clarity & consistency", [
    [
      "Readable content",
      badField || evidenceField,
      badField
        ? "Remove unfinished placeholders or unreadable characters."
        : "Add at least 15 words across your main CV sections to check for incomplete text.",
      substantial && !badField,
      6,
      4,
    ],
    [
      "Distinct examples",
      locate(repeated),
      repeated
        ? "Remove the duplicate line starting “" + repeated.slice(0, 52) + "…”"
        : "Add two distinct contributions to check for repetition.",
      unique.length >= 2 && !repeated,
      6,
      4,
    ],
    [
      "Concise descriptions",
      locate(long),
      long
        ? "Split the line starting “" +
          long.slice(0, 48) +
          "…” into shorter statements."
        : "Add a contribution in 5–40 words.",
      unique.length > 0 && !long,
      6,
      4,
    ],
  ]);
  const proven = targeted
    ? target.hits.filter((s) => active.some((t) => hasSkill(t, s)))
    : [];
  const unproven = targeted
    ? target.hits.filter((s) => !proven.includes(s))
    : [];
  if (targeted)
    group("Job fit", [
      [
        "Skills found · " + target.hits.length + "/" + count,
        "skills",
        "Check the missing terms below. Include only skills you have used.",
        target.hits.length / count,
        18,
        18,
      ],
      [
        "Skills demonstrated · " + proven.length + "/" + count,
        evidenceField,
        unproven.length
          ? "Show how you used " +
            unproven.slice(0, 3).join(", ") +
            " in an action-led contribution."
          : "Demonstrate the requested skills with an action and a concrete task.",
        proven.length / count,
        12,
        12,
      ],
    ]);
  const fixes = groups
    .flatMap((g) => g.rows)
    .filter((r) => r.earned < r.max)
    .sort((a, b) => b.max - b.earned - (a.max - a.earned));
  return {
    targeted,
    groups,
    fixes,
    proven,
    unproven,
    target,
    score: groups.reduce((n, g) => n + g.earned, 0),
    tips: fixes.map((r) => r.tip),
  };
}
export function parseCV(text) {
  const cv = { ...blank };
  const groups = {
    summary:
      "summary|profile|objective|professional summary|career summary|personal statement|career objective|about me",
    skills:
      "skills|technical skills|core competencies|core skills|professional skills|technical expertise|technologies|key skills|skills and tools",
    experience:
      "experience|work experience|employment history|work history|work and internship experience|employment|professional experience|internships|relevant experience",
    education: "education|academics|academic background|qualifications",
    projects:
      "projects|personal projects|academic projects|key projects|project experience|selected projects|technical projects",
    certifications:
      "certifications|certificates|licenses|licenses and certifications|courses",
    languages: "languages|spoken languages",
    awards: "awards|achievements|honors|awards and achievements",
    additional:
      "additional|additional information|volunteering|extracurricular activities|interests",
  };
  const lines = text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let section = "",
    heading = [];
  for (const line of lines) {
    if (
      !section &&
      /^(?:resume|résumé|curriculum vitae|cv|contact(?: details| information)?)[: ]*$/i.test(
        line,
      )
    )
      continue;
    let found = false;
    for (const [key, pattern] of Object.entries(groups)) {
      const m = line.match(new RegExp("^(?:" + pattern + ")(?:\\s*:|$)", "i"));
      if (m) {
        section = key;
        found = true;
        const value = line.slice(m[0].length).trim();
        if (value) cv[key] += (cv[key] ? "\n" : "") + value;
        break;
      }
    }
    if (found) continue;
    if (section) cv[section] += (cv[section] ? "\n" : "") + line;
    else
      heading.push(
        line.replace(
          /^(?:name|e-?mail|mobile|tel|phone|location|portfolio|linkedIn)\s*:\s*/i,
          "",
        ),
      );
  }
  cv.email = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] || "";
  cv.phone =
    (heading.join("\n").match(/(?:\+?\d[\d ().-]{5,}\d)/g) || []).find(
      (t) =>
        !/^\d{4}\s*[-.]\s*\d{4}$/.test(t) && t.replace(/\D/g, "").length <= 15,
    ) || "";
  cv.links =
    heading
      .join(" ")
      .match(/(?:https?:\/\/|www\.|linkedin\.com|github\.com)[^\s|]+/gi)
      ?.join(" | ") || "";
  if (
    heading[0]?.includes("|") &&
    heading[0].includes("@") &&
    !heading[0].split("|")[0].includes("@")
  ) {
    const parts = heading
      .shift()
      .split("|")
      .map((s) => s.trim());
    if (/^[\p{L} .'’-]+$/u.test(parts[0])) cv.name = parts.shift();
    heading.unshift(parts.join(" | "));
  }
  if (
    !cv.name &&
    heading[0] &&
    heading[0].length < 70 &&
    !/[@|]|https?:|\d{5}/.test(heading[0])
  )
    cv.name = heading.shift();
  if (heading[0] && heading[0].length < 70 && !/[@|\d.:]/.test(heading[0]))
    cv.role = heading.shift();
  const contact = heading.find(
    (s) =>
      s.includes("|") &&
      (s.includes("@") ||
        s.includes("http") ||
        (cv.phone && s.includes(cv.phone))),
  );
  if (contact)
    cv.location =
      contact
        .split("|")
        .map((v) => v.trim())
        .find(
          (s) =>
            s &&
            !/@|https?:|www\.|linkedin\.com|github\.com/.test(s) &&
            s !== cv.phone,
        ) || "";
  const rest = heading
    .filter(
      (s) =>
        !s.includes("@") &&
        !/https?:|www\.|linkedin\.com|github\.com|\d{5}/.test(s) &&
        s !== cv.phone,
    )
    .join("\n");
  if (rest) cv.summary = [rest, cv.summary].filter(Boolean).join("\n");
  if (!cv.skills) cv.skills = skills(skillText(cv)).join(", ");
  return cv;
}

// Preserve the original quotation so people can verify every match.
export function skillEvidence(cv, job) {
  const lines = [
    "projects",
    "experience",
    "education",
    "certifications",
    "awards",
    "summary",
    "skills",
    "additional",
    "languages",
  ]
    .flatMap((section) =>
      (cv[section] || "")
        .split(/\n/)
        .map((line) => ({ section, line: line.trim() })),
    )
    .filter((x) => x.line)
    .slice(0, 350);
  const targets = requirementsFor(job);
  if (!targets.length) targets.push(...skills(cv.skills || ""));
  const index = lines;
  return targets.slice(0, 24).map((skill) => {
    const hits = index.filter((x) => hasSkill(x.line, skill));
    const work = hits.find(
      (x) =>
        ["projects", "experience"].includes(x.section) &&
        narrative(cleanLine(x.line)) &&
        action.test(cleanLine(x.line)),
    );
    const found = work || hits[0];
    return {
      skill,
      section: found?.section,
      line: found?.line,
      kind: work ? "In context" : found ? "Mentioned" : "No match",
    };
  });
}
