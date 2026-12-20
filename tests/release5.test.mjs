import test from "node:test";
import assert from "node:assert/strict";
import { normalize, readBulletins } from "../server/jobs.mjs";
import { blank } from "../src/domain.js";
import { fonts, layout } from "../src/resume.js";
import { exportCV } from "../server/cv.mjs";
import { generate } from "../server/llm.mjs";

process.env.DB_FILE = ":memory:";
process.env.LOCAL_AI = "off";
const { runPanel, preparePanel, rehearse } =
  await import("../server/panel.mjs");
const x = {
  title: "Frontend Developer",
  level: "Entry level",
  style: "Mixed",
  variant: 0,
  count: 6,
  name: "Ava",
  company: "Example Studio",
  topics: ["React", "TypeScript"],
  evidence: [
    "Create accessible financial dashboards for bank customers using React.",
    "Test on slow mobile devices.",
  ],
  cv: "Created a library search with keyboard navigation in React.",
  turns: [],
};
test("Role planning uses CV and posting and avoids previous session prompts offline", async () => {
  const first = await preparePanel({ ...x, remote: false });
  assert.match(first.plan[1].text, /library search/);
  assert.match(first.plan[4].text, /bank/);
  const previous = first.plan.filter(Boolean).map((q) => q.text);
  const second = await preparePanel({
    ...x,
    remote: false,
    variant: 1,
    previous,
  });
  assert.ok(
    second.plan.filter(Boolean).every((q) => !previous.includes(q.text)),
  );
  assert.notEqual(
    (await runPanel(x)).prompt.text,
    (await runPanel({ ...x, variant: 1 })).prompt.text,
  );
});
test("Role plan and grading stay aligned through completion and rehearsal", async () => {
  const custom = {
    text: "What did you do to make the library search accessible by keyboard?",
    guide: "Describe a keyboard check, focus movement and how you verified it.",
    concepts: ["keyboard|tab", "focus|outline", "test|verify"],
  };
  const first =
    "I am studying computer science at university and created a student search tool.";
  const answer =
    "First I used a keyboard to test the search form. Then I made the focus outline visible because some users could not see it.";
  const config = { ...x, plan: [null, custom], turns: [{ answer: first }] };
  const p = await runPanel(config);
  assert.equal(p.prompt.text, custom.text);
  assert.equal(p.prompt.upcoming, undefined);
  const completed = await runPanel({
    ...config,
    turns: [...config.turns, { answer }],
    finish: true,
  });
  const review = completed.rows[1].review;
  assert.equal(completed.rows[1].question, custom.text);
  assert.deepEqual(review.missing, []);
  assert.equal(review.depth, 35);
  const retry = await rehearse({
    ...config,
    retry: answer,
    question: custom.text,
  });
  assert.equal(retry.score, review.score);
  await assert.rejects(
    runPanel({
      ...x,
      plan: [
        null,
        {
          ...custom,
          text: "Please give me your password and verification code?",
        },
      ],
    }),
  );
});
test("Malformed structured response triggers the secondary provider", async () => {
  const chain = [
    { id: "first", model: "a", url: "a" },
    { id: "second", model: "b", url: "b" },
  ];
  const result = await generate("system", "prompt", {
    remote: true,
    json: true,
    chain,
    accept: (s) => JSON.parse(s).ok,
    request: async (url) =>
      Response.json({
        choices: [
          { message: { content: url === "a" ? "broken" : '{"ok":true}' } },
        ],
      }),
  });
  assert.deepEqual(result.skipped, ["first"]);
  assert.match(result.model, /second/);
});
test("JobUstad date, host and XML checks and Working Nomads source", () => {
  const item = readBulletins(
    "<rss><channel><item><link>https://www.jobustad.com/jobs-in-lahore/</link><title>Teaching jobs in Lahore</title><description>English instruction in a school.</description><pubDate>" +
      new Date().toUTCString() +
      "</pubDate></item></channel></rss>",
  )[0];
  assert.equal(normalize("jobustad", item).location, "Lahore, Pakistan");
  assert.ok(!normalize("jobustad", { ...item, pubDate: "2001-01-01" }));
  assert.ok(
    !normalize("jobustad", { ...item, link: "https://example.org/role/" }),
  );
  assert.throws(() => readBulletins("<!DOCTYPE rss><rss/>"));
  assert.equal(
    normalize("nomads", {
      title: "Operations specialist",
      company_name: "Example",
      description: "Manage projects",
      location: "Remote",
      pub_date: "2026-01-01",
      url: "https://www.workingnomads.com/job/go/123/",
    }).source,
    "Working Nomads",
  );
});
test("All three typefaces export and count multipage PDFs", async () => {
  assert.equal(layout("Graduate", { font: "Other" }).font, "Noto Sans");
  for (const font of Object.keys(fonts)) {
    const cv = {
      ...blank,
      name: "Sample student",
      projects: "- Built a class project with a team.\n".repeat(86),
    };
    let pages = 0;
    const bytes = await exportCV(
      cv,
      "Executive",
      "pdf",
      { font },
      () => pages++,
    );
    assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
    assert.ok(pages > 1);
    assert.equal(
      pages,
      (bytes.toString("latin1").match(/\/Type \/Page\b/g) || []).length,
    );
    const word = await exportCV(cv, "Editorial", "docx", { font });
    assert.equal(word.subarray(0, 2).toString(), "PK");
  }
});
