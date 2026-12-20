import test from "node:test";
import assert from "node:assert/strict";
import { blank } from "../src/domain.js";
import { templates, sectionTitles, layout, tailor } from "../src/resume.js";
import { normalize } from "../server/jobs.mjs";
import { blocks } from "../server/cv.mjs";
import { advice } from "../server/coach.mjs";
process.env.DB_FILE = ":memory:";
process.env.LOCAL_AI = "off";
const { panelQuestion } = await import("../server/panel.mjs");

test("all CV layouts preserve every section once, honor sizing and keep headings with body", () => {
  const cv = {
    ...blank,
    name: "Tester",
    ...Object.fromEntries(
      Object.keys(sectionTitles).map((k) => [k, "Value " + k]),
    ),
  };
  for (const theme of Object.keys(templates)) {
    const options = { spacing: "Compact", paper: "Letter" },
      t = layout(theme, options),
      list = blocks(cv, theme, options);
    assert.equal(t.width, 612);
    assert.equal(t.body, 10);
    assert.deepEqual(
      list.filter((x) => x.rule).map((x) => x.text),
      t.order.map((k) => sectionTitles[k].toUpperCase()),
    );
    for (const k of Object.keys(sectionTitles))
      assert.equal(list.filter((v) => v.text === "Value " + k).length, 1);
  }
  assert.equal(layout("bad", { spacing: "Relaxed" }).body, 11.5);
});
test("tailoring prioritizes true evidence and keeps the original unchanged", () => {
  const cv = {
    ...blank,
    skills: "Python, SQL, React",
    projects:
      "Game | Python\n- Wrote a game.\n\nDashboard | SQL\n- Joined two tables with SQL.",
  };
  const t = tailor(cv, {
    title: "Analyst",
    company: "Example",
    skills: ["SQL", "Tableau"],
  });
  assert.match(t.projects, /^Dashboard/);
  assert.match(t.summary, /Joined two/);
  assert.match(t.skills, /^SQL/);
  assert.doesNotMatch(JSON.stringify(t), /Tableau/);
  assert.equal(cv.summary, "");
  assert.match(cv.projects, /^Game/);
});
test("public Pakistan feed rejects foreign, private, inactive and wrong-host postings", () => {
  const j = {
    name: "Analyst",
    id: "123",
    location: { city: "Lahore", country: "pk" },
    visibility: "PUBLIC",
    active: true,
    releasedDate: "2026-01-01",
    postingUrl: "https://jobs.smartrecruiters.com/Example/123",
  };
  const job = normalize("NielsenIQ", j);
  assert.equal(job.location, "Lahore, Pakistan");
  assert.equal(job.description, "");
  for (const change of [
    { location: { country: "us" } },
    { visibility: "PRIVATE" },
    { active: false },
    { postingUrl: "https://example.org/123" },
  ])
    assert.ok(!normalize("NielsenIQ", { ...j, ...change }));
});
test("portfolio interview honors focus skill, and responds constructively to uncertainty", () => {
  const config = {
    title: "Analytics intern",
    topics: ["SQL"],
    practiceSkill: "Python",
    count: 6,
    style: "Mixed",
    variant: 0,
    level: "Internship",
    name: "Alex",
    company: "Example",
    evidence: [],
    turns: [{ answer: "I study computing." }],
  };
  assert.match(panelQuestion(config).text, /Python/);
  config.turns.push({ answer: "I have no experience." });
  assert.match(panelQuestion(config).text, /smaller task/);
});
test("server routes coaching automatically and respects both processing overrides", async () => {
  const orig = global.fetch;
  let calls = 0;
  try {
    process.env.GEMINI_API_KEY = "fictional";
    process.env.GROQ_API_KEY = "";
    global.fetch = async (url, opts) => {
      calls++;
      assert.doesNotMatch(opts.body, /abc@example.com/);
      return Response.json({
        choices: [
          { message: { content: "Use CV Studio." }, finish_reason: "stop" },
        ],
      });
    };
    const request = {
      task: "help",
      query: "How can I edit my CV? abc@example.com",
    };
    const result = await advice(request);
    assert.match(result.model, /Gemini/);
    await advice({ ...request, remote: false });
    process.env.AI_LOCAL_ONLY = "1";
    await advice(request);
    assert.equal(calls, 1);
  } finally {
    global.fetch = orig;
  }
});
