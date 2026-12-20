import { skills, requirementsFor } from "./domain.js";
export const fonts = {
  "Noto Sans": "noto-sans",
  "Source Serif 4": "source-serif-4",
  "IBM Plex Sans": "ibm-plex-sans",
};
export const templates = {
  Classic: {
    accent: "202633",
    note: "General applications · skills first",
    order: ["summary", "skills", "experience", "projects", "education"],
  },
  Graduate: {
    accent: "204888",
    note: "Internships · education and projects first",
    order: ["summary", "education", "projects", "skills", "experience"],
    bar: true,
  },
  Ocean: {
    accent: "126461",
    note: "Experienced roles · centered header, work first",
    order: ["summary", "experience", "skills", "projects", "education"],
    center: true,
  },
  Ember: {
    accent: "9F411F",
    note: "Portfolio roles · project highlights first",
    order: ["summary", "projects", "experience", "skills", "education"],
    bar: true,
  },
  Executive: {
    accent: "19374A",
    note: "Leadership · achievements and professional experience",
    order: [
      "summary",
      "experience",
      "awards",
      "education",
      "certifications",
      "skills",
      "projects",
    ],
    bar: true,
    center: true,
  },
  Technical: {
    accent: "005951",
    note: "Engineering · skills, certifications and hands-on work",
    order: [
      "skills",
      "certifications",
      "projects",
      "experience",
      "education",
      "summary",
    ],
    bar: true,
  },
  Editorial: {
    accent: "6B303F",
    note: "Writing and communications · portfolio and awards",
    order: [
      "summary",
      "projects",
      "awards",
      "experience",
      "languages",
      "education",
      "skills",
    ],
    center: true,
  },
  Research: {
    accent: "463267",
    note: "Research roles · academic and project history",
    order: [
      "education",
      "summary",
      "projects",
      "experience",
      "awards",
      "skills",
    ],
    center: true,
  },
};
export const sectionTitles = {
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
export function layout(theme, format = {}) {
  const template = Object.hasOwn(templates, theme)
    ? templates[theme]
    : templates.Classic;
  const compact = format?.spacing === "Compact",
    roomy = format?.spacing === "Relaxed",
    letter = format?.paper === "Letter";
  return {
    ...template,
    font: Object.hasOwn(fonts, format?.font) ? format.font : "Noto Sans",
    order: [...new Set([...template.order, ...Object.keys(sectionTitles)])],
    margin: compact ? 38 : roomy ? 55 : 47,
    body: compact ? 10 : roomy ? 11.5 : 10.5,
    gap: compact ? 1 : roomy ? 4 : 2,
    heading: compact ? 11 : 12,
    name: compact ? 21 : 25,
    width: letter ? 612 : 595.28,
    height: letter ? 792 : 841.89,
  };
}
export function entryHeading(k, s) {
  return (
    ["education", "experience", "projects"].includes(k) &&
    /^[^•*-].{0,150}\s[|–]\s/.test(s.trim())
  );
}
export function tailor(cv, job) {
  const targets = requirementsFor(job);
  const priority = (t) => skills(t).filter((x) => targets.includes(x)).length;
  const parts = cv.skills
    .split(/[,;•|\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
  const projects = cv.projects.split(/\n\s*\n/);
  const sortable =
    projects.length > 1 &&
    projects.every((x) => entryHeading("projects", x.split("\n")[0]));
  const byRelevance = (a, b) => priority(b) - priority(a);
  const result = {
    ...cv,
    role: job.title,
    skills: parts.sort(byRelevance).join(", "),
    projects: sortable ? projects.sort(byRelevance).join("\n\n") : cv.projects,
  };
  const bullets = [cv.experience, cv.projects]
    .join("\n")
    .split("\n")
    .filter((x) => /^\s*[-•*]/.test(x) && x.length < 270)
    .sort(byRelevance);
  const proof = bullets
    .find((x) => priority(x) > 0)
    ?.replace(/^\s*[-•*]\s*/, "");
  if (proof && !cv.summary.trim())
    result.summary =
      "Targeting " + job.title + " at " + job.company + ". " + proof;
  return result;
}
