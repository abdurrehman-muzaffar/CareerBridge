import { waitUntil } from "@vercel/functions";
import { remoteStore } from "./postgres.mjs";
import { budgets } from "./limits.mjs";
import { hostedSpeech } from "./speech.mjs";
import { fastTranscript } from "./whisper.mjs";
import { coaching } from "./coach.mjs";
import express from "express";
import multer from "multer";
import helmet from "helmet";
import compression from "compression";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { refresh, listings, detail, loadBoard } from "./jobs.mjs";
import { runPanel, rehearse, preparePanel } from "./panel.mjs";
import { speak, available, transcribe } from "./inference.mjs";
import { account, localJobs } from "./store.mjs";
import { extract, exportCV, inspectExport } from "./cv.mjs";
import { blank } from "../src/domain.js";
import path from "node:path";
const app = express(),
  dev = process.argv.includes("--dev");
app.disable("x-powered-by");
if (process.env.VERCEL) app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: dev
      ? {
          useDefaults: false,
          directives: {
            "connect-src": [
              "'self'",
              "ws://localhost:*",
              "ws://127.0.0.1:*",
              "https://accounts.google.com",
            ],
          },
        }
      : {
          directives: {
            "script-src": ["'self'", "'wasm-unsafe-eval'"],
            ...(process.env.GOOGLE_CLIENT_ID
              ? {
                  "script-src": [
                    "'self'",
                    "'wasm-unsafe-eval'",
                    "https://accounts.google.com",
                  ],
                  "connect-src": ["'self'", "https://accounts.google.com"],
                  "frame-src": ["'self'", "https://accounts.google.com"],
                }
              : {}),
            "media-src": ["'self'", "blob:"],
            "upgrade-insecure-requests": null,
          },
        },
    strictTransportSecurity: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  }),
  compression(),
);
app.use(
  "/api",
  (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET" && req.headers["x-careerbridge"] !== "1")
      return res.sendStatus(403);
    next();
  },
  express.json({ limit: "4mb" }),
);
app.use(
  "/vision",
  express.static("node_modules/@mediapipe/tasks-vision/wasm", {
    immutable: true,
    maxAge: "1d",
  }),
);
app.use("/api", budgets);
app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    version: "7.0.0",
    storage: remoteStore ? "postgres" : "sqlite",
  }),
);
account(app);
coaching(app);
app.get("/api/community", async (req, res) =>
  res.json((await localJobs()).map(({ description, ...j }) => j)),
);
app.get("/api/jobs", async (req, res) => {
  const running = refresh(req.query.refresh === "1");
  if (running) {
    if (!listings().count)
      await Promise.race([
        running,
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    if (process.env.VERCEL) waitUntil(running);
  }
  const feed = listings();
  res.json({
    ...feed,
    jobs: [
      ...(await localJobs()).map(({ description, ...j }) => j),
      ...feed.jobs,
    ],
  });
});
app.get("/api/jobs/:id", async (req, res) => {
  if (
    process.env.VERCEL &&
    !detail(req.params.id) &&
    !req.params.id.startsWith("cb-")
  )
    await loadBoard(req.params.id);
  const job = req.params.id.startsWith("cb-")
    ? (await localJobs()).find((j) => j.id === req.params.id)
    : detail(req.params.id);
  if (!job)
    return res
      .status(404)
      .json({ error: "Listing unavailable. Refresh your search." });
  res.json(job);
});
app.get("/api/voice", (req, res) =>
  res.json({
    available: available || !!process.env.GROQ_API_KEY,
    fast: process.env.AI_LOCAL_ONLY !== "1" && !!process.env.GROQ_API_KEY,
  }),
);
app.use(
  ["/api/voice", "/api/interview", "/api/cv"],
  rateLimit({ limit: 90, windowMs: 60000 }),
);
app.post(
  "/api/interview/plan",
  rateLimit({ limit: 12, windowMs: 60000 }),
  async (req, res) => res.json(await preparePanel(req.body)),
);
app.post("/api/interview/rehearse", async (req, res) =>
  res.json(await rehearse(req.body)),
);
app.post("/api/interview", async (req, res) =>
  res.json(await runPanel(req.body)),
);
let processing = 0;
async function voiceTask(fn, res) {
  if (processing >= 3)
    return res
      .status(429)
      .json({ error: "The voice engine is busy. Try again in a moment." });
  processing++;
  try {
    await fn();
  } finally {
    processing--;
  }
}
app.post("/api/voice/speak", async (req, res) => {
  const { text, voice } = z
    .object({
      text: z.string().min(1).max(650),
      voice: z.enum(["af_heart", "am_michael", "bf_emma"]),
    })
    .parse(req.body);
  await voiceTask(async () => {
    if (!available) {
      const { audio, engine } = await hostedSpeech(
        text,
        voice,
        req.body.remote !== false,
      );
      return res.set("X-Speech-Engine", engine).type("wav").send(audio);
    }
    const audio = await speak(text, voice);
    res.type("wav").send(Buffer.from(audio));
  }, res);
});
app.post(
  "/api/voice/listen",
  express.raw({ type: "application/octet-stream", limit: "4mb" }),
  async (req, res) => {
    if (
      !Buffer.isBuffer(req.body) ||
      req.body.length % 2 ||
      req.body.length < 8000
    )
      return res.status(400).json({ error: "Please record a longer answer." });
    const audio = Float32Array.from(
      new Int16Array(new Uint8Array(req.body).buffer),
      (v) => v / 32768,
    );
    await voiceTask(async () => {
      if (
        process.env.AI_LOCAL_ONLY !== "1" &&
        req.query.fast !== "0" &&
        process.env.GROQ_API_KEY
      ) {
        try {
          return res.json({
            text: await fastTranscript(req.body, process.env.GROQ_API_KEY),
            engine: "Groq Whisper",
          });
        } catch {
          if (!available)
            try {
              return res.json({
                text: await fastTranscript(
                  req.body,
                  process.env.GROQ_API_KEY,
                  fetch,
                  "whisper-large-v3",
                ),
                engine: "Groq Whisper",
              });
            } catch {}
        }
      }
      if (!available)
        return res
          .status(503)
          .json({
            error: "Transcription unavailable. Type your answer or retry.",
          });
      res.json({ text: await transcribe(audio), engine: "Local Whisper" });
    }, res);
  },
);
app.post(
  "/api/cv/import",
  multer({ limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single("file"),
  async (req, res) => {
    try {
      const text = await extract(req.file.buffer);
      if (text.length < 20) throw Error();
      res.json({ text });
    } catch {
      res.status(422).json({
        error:
          "No readable text. Use an unlocked, text-based PDF, DOCX or TXT, or paste the text instead.",
      });
    }
  },
);
app.post("/api/cv/export", async (req, res) => {
  const cv = z
    .object(
      Object.fromEntries(
        Object.keys(blank).map((k) => [k, z.string().max(45000)]),
      ),
    )
    .parse(req.body.cv);
  const format = z.enum(["pdf", "docx"]).parse(req.body.format);
  let pages = 0;
  const data = await exportCV(
    cv,
    req.body.theme,
    format,
    req.body.formatting,
    () => pages++,
  );
  if (req.body.inspect === true)
    return res.json(await inspectExport(cv, data, pages));
  if (format === "pdf" && req.body.checkOnly === true)
    return res.json({ pages });
  res.attachment("CareerBridge-CV." + format).send(data);
});
app.use("/api", (req, res) => res.sendStatus(404));
if (process.env.SOURCE_ARCHIVE)
  app.get("/download/project.zip", (req, res) =>
    res.download(path.resolve(process.env.SOURCE_ARCHIVE), "CareerBridge.zip"),
  );
if (dev) {
  const { createServer } = await import("vite");
  app.use(
    (await createServer({ server: { middlewareMode: true } })).middlewares,
  );
} else if (!process.env.VERCEL) app.use(express.static("dist"));
app.use((err, req, res, next) => {
  if (err instanceof z.ZodError)
    return res.status(400).json({
      error:
        "Check your input. " +
        err.issues[0].path.join(" ") +
        " " +
        err.issues[0].message,
    });
  console.warn(err.message);
  res.status(err.status || 422).json({
    error:
      err.code === "LIMIT_FILE_SIZE"
        ? "Upload a file under 5 MB."
        : "Unable to complete this request. Try again.",
  });
});
export default app;
if (!process.env.VERCEL)
  app.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => {
    console.log("CareerBridge running");
    refresh();
    setInterval(() => refresh(), 600000).unref();
  });
