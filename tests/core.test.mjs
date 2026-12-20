import test from "node:test";
import assert from "node:assert/strict";
import { skills, match, analyze, parseCV, blank } from "../src/domain.js";
import { normalize } from "../server/jobs.mjs";
import { exportCV, extract } from "../server/cv.mjs";
import { question, evaluate } from "../server/interview.mjs";
const cv = {
  ...blank,
  name: "Jaime Scott",
  role: "Software Engineer",
  email: "jamie@example.com",
  phone: "+92 311 2223333",
  location: "Islamabad, Pakistan",
  links: "https://example.com",
  skills: "Python, TypeScript, C++, Node.js",
  summary:
    "Computer engineering student with experience developing mobile apps and REST APIs.",
  education: "BS Computer Engineering | 2027",
  projects:
    "Search engine | Python\n- Built a search engine that served 100 users.\n- Tested it with 20 students.",
};
test("aliases and whole words", () => {
  assert.deepEqual(
    skills("JavaScript developer using nodejs, C++ and React.js").sort(),
    ["C++", "JavaScript", "Node.js", "React"],
  );
  assert.deepEqual(skills("I go to a familiar place"), []);
});
test("skill coverage counts each requested skill once", () => {
  const job = { title: "API engineer", skills: ["Node.js", "Docker"] };
  assert.equal(match(job, blank).score, null);
  assert.equal(match(job, cv).score, 50);
  assert.deepEqual(match(job, cv).gaps, ["Docker"]);
  assert.equal(match({ title: "Unknown", skills: [] }, cv).score, null);
  assert.equal(analyze(blank).score, 0);
  assert.ok(analyze(cv).score >= 90);
});
test("jobs require a safe source URL and respect closed deadlines", () => {
  const j = {
    id: 1,
    location: { name: "Remote" },
    title: "Backend Intern",
    absolute_url: "https://company.test/apply",
    content: "&lt;p&gt;Requirements: Python, Redis&lt;/p&gt;",
  };
  assert.equal(
    normalize("stripe", { ...j, absolute_url: "javascript:bad" }),
    undefined,
  );
  assert.equal(
    normalize("stripe", { ...j, application_deadline: "2000-01-01" }),
    undefined,
  );
  const job = normalize("stripe", j);
  assert.equal(job.level, "Internship");
  assert.equal(job.mode, "Remote");
  assert.ok(job.skills.includes("Redis"));
});
for (const type of ["pdf", "docx"])
  test("round trip " + type, async () => {
    const data = await exportCV(cv, "Ocean", type);
    const parsed = parseCV(await extract(data));
    for (const k of [
      "name",
      "role",
      "location",
      "phone",
      "links",
      "email",
      "education",
      "summary",
      "skills",
    ])
      assert.equal(parsed[k], cv[k]);
    assert.match(parsed.projects, /100 users/);
  });
test("target role, level, prior response and scoring", async () => {
  const params = {
    title: "Embedded engineer",
    topics: ["RTOS"],
    company: "Acme",
    style: "Technical",
    level: "Senior",
    turns: [],
  };
  const p = question(params);
  assert.match(p.text, /sensor/);
  assert.match(p.text, /scale/);
  const good =
    "First I would measure the interrupt latency and compare it to the sample interval. I would add a circular buffer because the CPU might be busy. Then I would test under load and monitor buffer overflow.";
  const follow = question({
    ...params,
    turns: [{ answer: good + " I use RTOS." }],
  });
  assert.match(follow.text, /RTOS/);
  const strong = await evaluate(p, good, 24),
    weak = await evaluate(p, "I like tea.", 0);
  assert.ok(strong.score > weak.score + 40);
  assert.ok(strong.score <= 100);
  assert.ok((await evaluate(p, good, 24, [{ answer: good }])).score <= 10);
  const redirect = question({ ...params, turns: [{ answer: "I like tea" }] });
  assert.match(redirect.text, /interrupt/);
  assert.equal(weak.wpm, null);
  assert.match(
    question({ ...params, title: "Frontend developer" }).text,
    /search page/,
  );
});
