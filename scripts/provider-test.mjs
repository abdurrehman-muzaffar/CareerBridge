// Optional live check with fictional data. Never prints keys or credentials.
import { advice } from "../server/coach.mjs";
import { providers } from "../server/llm.mjs";
import assert from "node:assert/strict";
process.env.LOCAL_AI = "off";
const gemini = process.env.GEMINI_API_KEY,
  groq = process.env.GROQ_API_KEY;
assert(
  gemini && groq,
  "Set both keys before running the optional free quota check.",
);
for (const vendor of ["Gemini", "Groq"]) {
  process.env.GEMINI_API_KEY = vendor === "Gemini" ? gemini : "";
  process.env.GROQ_API_KEY = vendor === "Groq" ? groq : "";
  for (const task of ["cv", "interview"]) {
    const r = await advice({
      task,
      role: "Frontend Developer",
      query:
        task === "cv"
          ? "Improve my CV using my actual experience."
          : "How can I improve this answer?",
      description:
        "Build accessible React forms with validation and test error recovery.",
      evidence:
        task === "cv"
          ? "Skills: React, CSS\nProjects: Built a React registration form with accessible validation.\nTested error messages with keyboard-only input."
          : "Weakest question: How did you check accessibility? Candidate said: I tested my React form with the keyboard. Next step: explain the outcome.",
    });
    console.log(
      vendor,
      task,
      r.model,
      r.sources.map((s) => s.title),
      r.text.length,
    );
    if (
      !r.model.startsWith(vendor) ||
      !r.text ||
      !r.sources.some((s) => s.title === "Job posting")
    )
      process.exitCode = 1;
  }
}
