import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  blank,
  match,
  parseCV,
  skillEvidence,
} from "../src/domain.js";
import { exportCV, inspectExport } from "../server/cv.mjs";
import { groundedEdit } from "../server/coach.mjs";
import { generate } from "../server/llm.mjs";

const cv = {
  ...blank,
  name: "Amina Test",
  role: "Full stack developer",
  email: "amina@example.test",
  phone: "+92 300 1234567",
  summary:
    "Software engineering student building accessible booking tools for university study groups.",
  skills: "React, TypeScript, Node.js",
  projects:
    "Booking tool | 2025\n- Built a React registration form in TypeScript for 30 students.\n- Tested Node.js validation with empty and duplicate submissions.",
  education: "BS Computer Science | 2027",
};
const job = {
  title: "Developer",
  skills: ["Node.js", "nodejs", "React", "TypeScript"],
};
test("ATS totals stay between zero and 100 with or without a job", () => {
  for (const target of [null, job, { title: "Research fellow", skills: [] }]) {
    for (const input of [blank, cv, { ...blank, projects: cv.projects }]) {
      const r = analyze(input, target);
      assert.equal(
        r.groups.reduce((n, g) => n + g.max, 0),
        100,
      );
      assert.equal(
        r.groups.reduce((n, g) => n + g.earned, 0),
        r.score,
      );
      assert.ok(r.score >= 0 && r.score <= 100);
    }
    assert.equal(analyze(blank, target).score, 0);
    assert.equal(analyze(cv, target).score, 100);
  }
  assert.equal(analyze(cv, { title: "Not specified" }).targeted, false);
  assert.equal(analyze(cv, job).groups.at(-1).max, 30);
});
test("Role evidence counts unique skills, ignores contact text and distinguishes lists from demonstrated skills", () => {
  const sparse = {
    ...blank,
    name: "Java",
    role: "Python",
    email: "sql@example.test",
    links: "https://github.com/docker",
    skills: "React,React,React",
  };
  const r = analyze(sparse, {
    title: "Developer",
    skills: ["Java", "SQL", "Python", "Docker", "React"],
  });
  assert.deepEqual(r.target.hits, ["React"]);
  assert.deepEqual(r.unproven, ["React"]);
  assert.deepEqual(r.proven, []);
  assert.deepEqual(match(job, cv).hits, ["Node.js", "React", "TypeScript"]);
  assert.deepEqual(
    match({ ...job, skills: [], requirements: "Python and React" }, cv).gaps,
    ["Python"],
  );
  assert.equal(analyze(cv, { ...job, skills: ["Rust"] }).score, 70);
  const d = { ...cv, projects: "A web tool | React, Node.js, TypeScript" };
  assert.equal(analyze(d, job).groups.at(-1).earned, 18);
  assert.ok(skillEvidence(d, job).every((t) => t.kind === "Mentioned"));
  assert.equal(analyze(cv, job).proven.length, 3);
});
test("Actionable fixes cover duplicated bullets, dates, malformed contacts and placeholders", () => {
  const bad = {
    ...cv,
    education: "University degree",
    email: "broken@",
    phone: "ok",
    summary: "[Your summary]",
    projects:
      "- Created a prototype for community groups.\n• created a prototype for community groups",
  };
  const report = analyze(bad, job);
  for (const label of [
    "Distinct examples",
    "Education year",
    "Email",
    "Phone or portfolio",
    "Readable content",
  ])
    assert.ok(
      report.fixes.some((f) => f.label === label),
      label,
    );
  assert.ok(report.fixes.every((f) => Object.hasOwn(blank, f.field)));
  assert.ok(analyze(cv, job).score > report.score);
});
test("CV parser ignores date ranges and recognizes common headings, without inferring skills from email", () => {
  const parsed = parseCV(
    "Curriculum Vitae\nAmina Test | sql@example.test\nCareer Summary: Graduate\nKEY PROJECTS\nBuilt a registration form with React.\nWORK HISTORY\n2021 - 2025",
  );
  assert.equal(parsed.phone, "");
  assert.equal(parsed.email, "sql@example.test");
  assert.equal(parsed.name, "Amina Test");
  assert.equal(parsed.skills, "React");
  assert.match(parsed.projects, /form/);
  assert.equal(parsed.experience, "2021 - 2025");
});
for (const format of ["pdf", "docx"])
  test(
    "Verify actual export and detect omitted content in " + format,
    async () => {
      const file = await exportCV(cv, "Editorial", format, {
        font: "Source Serif 4",
      });
      const audit = await inspectExport(
        { ...cv, certifications: "Food safety credential" },
        file,
      );
      assert.deepEqual(audit.missing, ["Certifications"]);
      assert.match(audit.text, /Amina Test/);
    },
  );
test("Invalid CV advice falls through to the next provider and unsafe offline rewrites stay hidden", async () => {
  const source = "Built a keyboard navigable form using React.";
  const unsafe = "Built a WCAG 2.1 certified React app.";
  const accept = (t) => groundedEdit("cv", source, t);
  assert.equal(accept(unsafe), false);
  assert.equal(
    groundedEdit("rewrite", source, "Built an accessible Angular form."),
    false,
  );
  assert.equal(groundedEdit("rewrite", source, "Served 3 teams."), false);
  const chain = [
    { id: "primary", url: "a" },
    { id: "backup", url: "b" },
  ];
  const request = async (url) =>
    Response.json({
      choices: [
        {
          message: {
            content:
              url === "a"
                ? unsafe
                : "Show how you verified keyboard navigation.",
          },
        },
      ],
    });
  const advice = await generate("", "", {
    accept,
    chain,
    request,
    remote: true,
  });
  assert.deepEqual(advice.skipped, ["primary"]);
  assert.match(advice.model, /backup/);
  const offline = await generate("", "", {
    accept,
    chain: [],
    fallback: async () => unsafe,
  });
  assert.equal(offline.text, "");
});
