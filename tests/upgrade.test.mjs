import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { generate } from "../server/llm.mjs";
import { retrieve } from "../server/coach.mjs";
import { exportCV, extract } from "../server/cv.mjs";
import { parseCV, blank } from "../src/domain.js";
process.env.DB_FILE = ":memory:";
const { account, localJobs } = await import("../server/store.mjs");
const { runPanel, panelQuestion } = await import("../server/panel.mjs");
test("email code ownership, role enforcement, listing publication, isolation and withdrawal", async () => {
  const app = express();
  app.use(express.json());
  let code;
  account(app, async (value) => {
    code = value.code;
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const call = (route, body, cookie = "", method = body ? "POST" : "GET") =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + route, {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  async function join(role, email) {
    const data = {
      email,
      role,
      company: "Bridge Test",
      password: "test-pass-string",
      register: true,
    };
    await call("code", data);
    assert.equal((await call("auth", { ...data, code: "000000" })).status, 400);
    const r = await call("auth", { ...data, code });
    assert.equal(r.status, 200);
    assert.equal((await call("auth", { ...data, code })).status, 400);
    assert.equal(
      (
        await call("auth", {
          ...data,
          role: role === "student" ? "employer" : "student",
          register: false,
        })
      ).status,
      401,
    );
    return r.headers.get("set-cookie").split(";")[0];
  }
  try {
    const company = await join("employer", "a@example.org"),
      other = await join("employer", "b@example.org"),
      student = await join("student", "c@example.org");
    const listing = {
      title: "Frontend developer",
      location: "Lahore, Pakistan",
      description:
        "Work with our product team to deliver accessible interfaces using React and JavaScript.",
      requirements: "JavaScript, React",
      mode: "Hybrid",
      type: "Full-time",
      level: "Entry level",
      state: "Draft",
    };
    assert.equal((await call("employer/jobs", listing, student)).status, 403);
    assert.equal(
      (
        await call(
          "me",
          { revision: 0, state: { role: "student" } },
          company,
          "PUT",
        )
      ).status,
      403,
    );
    const { id } = await (await call("employer/jobs", listing, company)).json();
    assert.ok(id);
    assert.equal((await localJobs()).length, 0);
    const job = { ...listing, id, state: "Published" };
    assert.equal((await call("employer/jobs", job, other)).status, 404);
    await call("employer/jobs", job, company);
    assert.equal((await localJobs())[0].id, id);
    const application = {
      id,
      cv: { ...blank, name: "Student", skills: "React" },
      note: "Interest",
    };
    assert.equal(
      (await call("applications", application, company)).status,
      403,
    );
    assert.equal(
      (await call("applications", application, student)).status,
      200,
    );
    assert.equal(
      (await call("applications", application, student)).status,
      409,
    );
    const remote = await (await call("employer", undefined, other)).json();
    assert.equal(remote.applications.length, 0);
    const [row] = await (await call("applications", undefined, student)).json();
    const route = "applications/" + row.id;
    assert.equal(
      (await call(route, { stage: "Offer" }, other, "PUT")).status,
      404,
    );
    await call(route, { stage: "Shortlisted" }, company, "PUT");
    assert.equal(
      (await (await call("applications", undefined, student)).json())[0].stage,
      "Shortlisted",
    );
    const meeting = {
      start: Date.now() + 86400000,
      minutes: 45,
      mode: "Video",
      place: "https://example.org/meeting",
      agenda: "Portfolio review",
    };
    const update = (patch) => call(route, patch, company, "PUT");
    const latest = async () =>
      (await (await call("applications", undefined, student)).json()).find(
        (x) => x.id === row.id,
      );
    assert.equal(
      (await update({ meeting: { ...meeting, place: "javascript:alert(0)" } }))
        .status,
      400,
    );
    assert.equal(
      (await update({ meeting, notes: "internal review" })).status,
      200,
    );
    const invited = await latest();
    assert.equal(invited.stage, "Interviewing");
    assert.equal(invited.notes, undefined);
    assert.equal(invited.meeting.reply, "Pending");
    assert.equal(
      (await update({ version: row.updated, notes: "stale" })).status,
      409,
    );
    const response = { reply: "Accepted", invite: invited.meeting.invite };
    assert.equal((await call(route + "/respond", response, other)).status, 403);
    assert.equal(
      (await call(route + "/respond", response, student)).status,
      200,
    );
    const reviewed = await (await call("employer", undefined, company)).json();
    assert.equal(reviewed.applications[0].meeting.reply, "Accepted");
    assert.equal(reviewed.applications[0].notes, "internal review");
    const second = await join("student", "d@example.org");
    assert.equal(
      (await call(route + "/respond", response, second)).status,
      404,
    );
    await call("applications", application, second);
    const otherApp = (
      await (await call("applications", undefined, second)).json()
    )[0];
    const propose = () =>
      call("applications/" + otherApp.id, { meeting }, company, "PUT");
    assert.equal((await propose()).status, 409);
    await call(
      route + "/respond",
      {
        ...response,
        reply: "Change requested",
        message: "Please suggest tomorrow.",
      },
      student,
    );
    assert.equal((await propose()).status, 200);
    await update({ meeting: { ...meeting, start: meeting.start + 3600000 } });
    assert.equal(
      (await call(route + "/respond", response, student)).status,
      409,
    );
    await update({ meeting: null });
    assert.equal((await latest()).stage, "Shortlisted");
    await update({ meeting: { ...meeting, start: meeting.start + 3600000 } });
    await update({ stage: "Offer" });
    assert.equal((await latest()).meeting, null);
    await update({ stage: "Hired" });
    assert.equal((await latest()).stage, "Hired");
    const labels = (await latest()).history.map((x) => x.label);
    for (const value of [
      "Applied",
      "Interview scheduled",
      "Interview rescheduled",
      "Interview · Change requested",
      "Offer",
      "Hired",
    ])
      assert.ok(labels.includes(value), value);
    assert.equal(
      (
        await call(
          "applications/" + otherApp.id,
          { stage: "Rejected" },
          company,
          "PUT",
        )
      ).status,
      200,
    );
    const otherReview = (
      await (await call("employer", undefined, company)).json()
    ).applications.find((v) => v.id === otherApp.id);
    assert.equal(otherReview.history.at(-1).label, "Rejected");
    await call(route + "/withdraw", {}, student);
    const details = await (await call("employer", undefined, company)).json();
    const withdrawn = details.applications.find((v) => v.id === row.id);
    assert.deepEqual(withdrawn.cv, {});
    assert.equal(withdrawn.notes, "");
    assert.equal(withdrawn.meeting, null);
    assert.equal((await update({ stage: "Offer" })).status, 404);
    await call("employer/jobs", { ...job, state: "Closed" }, company);
    assert.equal((await localJobs()).length, 0);
  } finally {
    server.close();
  }
});
test("fallback skips a throttled provider, then falls back locally", async () => {
  const chain = [
    { id: "test-1", url: "first", key: "a" },
    { id: "test-2", url: "second", key: "b" },
  ];
  const request = async (url) =>
    url === "first"
      ? new Response("", { status: 429 })
      : Response.json({ choices: [{ message: { content: "Two" } }] });
  const answer = await generate("a", "b", { chain, request, remote: true });
  assert.equal(answer.text, "Two");
  assert.deepEqual(answer.skipped, ["test-1"]);
  const local = await generate("a", "b", {
    chain,
    request: async () => {
      throw Error();
    },
    remote: true,
    fallback: async () => "Local",
  });
  assert.equal(local.text, "Local");
});
test("panel has introduction, grounded follow-up and closing at every length", async () => {
  for (const count of [6, 10, 14])
    for (const style of ["Mixed", "Technical", "Behavioral"]) {
      const x = {
        title: "Frontend Engineer",
        level: "Entry level",
        name: "Ava",
        company: "Studio",
        variant: 0,
        topics: ["React"],
        evidence: [
          "Develop accessible user interfaces in React for a library.",
        ],
        style,
        count,
        turns: [],
      };
      const prompts = [];
      for (let i = 0; i < count; i++) {
        const p = panelQuestion(x);
        prompts.push(p);
        x.turns.push({
          answer:
            "I chose React to build our library interface. I measured page performance and improved it by 25 percent.",
        });
      }
      assert.match(prompts[0].text, /Ava/);
      assert.match(prompts.find((p) => p.label === "Follow-up").text, /React/);
      assert.match(
        prompts.find((p) => p.label === "Job brief").text,
        /library/,
      );
      assert.equal(prompts.at(-1).label, "Your questions");
      assert.equal(new Set(prompts.map((p) => p.text)).size, count);
    }
});
test("retrieve relevant advice and compare before generating", async () => {
  const [source] = await retrieve("microphone problem", [
    ["CV", "Write better skills"],
    ["Microphone", "Set microphone permissions."],
  ]);
  assert.equal(source.title, "Microphone");
});
for (const type of ["pdf", "docx"])
  test("extended CV sections " + type, async () => {
    const cv = {
      ...blank,
      name: "Muhammad Ali",
      role: "Engineering Student",
      certifications: "Cloud Essentials",
      awards: "Dean list",
      languages: "English and Urdu",
    };
    const parsed = parseCV(await extract(await exportCV(cv, "Classic", type)));
    for (const k of ["certifications", "awards", "languages"])
      assert.equal(parsed[k], cv[k]);
  });
test("concise closing questions are assessed separately from storytelling", async () => {
  const { evaluate } = await import("../server/interview.mjs");
  const x = {
    title: "Developer",
    company: "Test",
    topics: ["JavaScript"],
    count: 6,
    style: "Mixed",
    variant: 0,
    evidence: [],
    turns: Array(5).fill({ answer: "Some text" }),
  };
  const p = panelQuestion(x);
  const review = await evaluate(
    p,
    "How does your team measure success in the first month?",
    6,
  );
  assert.ok(review.score >= 85);
});
test("a follow-up is never synthesized before the candidate responds", async () => {
  const x = {
    title: "Mobile Developer",
    style: "Mixed",
    level: "Entry level",
    count: 10,
    variant: 0,
    topics: ["Flutter"],
    company: "Lab",
    turns: [],
  };
  const start = await runPanel(x);
  assert.ok(start.prompt.upcoming);
  x.turns.push({ answer: "I develop Flutter apps." });
  assert.equal(start.prompt.upcoming, (await runPanel(x)).prompt.text);
  x.turns.push({ answer: "I enjoy building accessible apps." });
  assert.equal((await runPanel(x)).prompt.upcoming, undefined);
  x.turns.push({
    answer: "I built a Flutter application where I measured the improvement.",
  });
  const follow = await runPanel(x);
  assert.match(follow.prompt.text, /baseline/);
  assert.equal(follow.rows, undefined);
});
test("low-level local default and Groq fallback when the primary reply is incomplete", async () => {
  const chain = [
    { id: "Truncated", model: "test", url: "first" },
    { id: "Groq", model: "openai/gpt-oss-120b", url: "second" },
  ];
  const calls = [];
  const request = async (url, { body }) => {
    calls.push(JSON.parse(body));
    return Response.json({
      choices: [
        {
          finish_reason: url === "first" ? "length" : "stop",
          message: { content: url === "first" ? "partial" : "complete" },
        },
      ],
    });
  };
  const fallback = async () => "private";
  const local = await generate("help", "question", {
    chain,
    request,
    fallback,
  });
  assert.equal(calls.length, 0);
  assert.equal(local.text, "private");
  const result = await generate("help", "question", {
    chain,
    request,
    fallback,
    remote: true,
  });
  assert.equal(result.text, "complete");
  assert.equal(calls[1].include_reasoning, false);
  assert.deepEqual(result.skipped, ["Truncated"]);
});
test("Grounded skill evidence and CV excerpts distinguish mention from a project", async () => {
  const { skillEvidence } = await import("../src/domain.js");
  const { advice } = await import("../server/coach.mjs");
  const cv = {
    ...blank,
    skills: "JavaScript, Python",
    projects: "Built accessible React forms that recover from network errors.",
  };
  assert.deepEqual(
    skillEvidence(cv, { skills: ["React", "Python", "SQL"] }).map(
      (x) => x.kind,
    ),
    ["In context", "Mentioned", "No match"],
  );
  const r = await advice({
    task: "cv",
    role: "Web developer",
    query: "Recommend improvements",
    description: "Build accessible React forms with keyboard navigation.",
    evidence: cv.projects + " Contact test@example.com",
    referencesOnly: true,
  });
  assert.ok(r.sources.find((s) => s.title === "CV excerpt"));
  assert.ok(r.sources.find((s) => s.title === "Job posting"));
  assert.ok(!JSON.stringify(r).includes("test@example.com"));
});
test("Fast voice uploads mono WAV with the selected free-tier model", async () => {
  const { fastTranscript } = await import("../server/whisper.mjs");
  const answer = await fastTranscript(
    Buffer.alloc(32000),
    "test",
    async (_, opts) => {
      const file = opts.body.get("file");
      assert.equal(file.size, 32044);
      assert.equal(opts.body.get("model"), "whisper-large-v3-turbo");
      const data = Buffer.from(await file.arrayBuffer());
      assert.equal(data.readUInt32LE(24), 16000);
      return Response.json({ text: "Spoken answer." });
    },
  );
  assert.equal(answer, "Spoken answer.");
});
