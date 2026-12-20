import { greeting, goodbye } from "./greeting.js";
import { Host } from "./Host";
import React, { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  Mic,
  AudioLines,
  Volume2,
  Repeat2,
  Send,
  Square,
  Keyboard,
  Headphones,
  Pause,
  Check,
  Play,
  CircleStop,
  RefreshCw,
} from "lucide-react";
import { api, useApp, Modal } from "./common";
import { Target } from "./Studio";
import { Tags } from "./Jobs";
import { Camera } from "./Camera";
import { Privacy } from "./Coach";
import { Voice, deviceVoice } from "./audio";
import { Report } from "./Progress";
import { skills } from "./domain.js";
const voices = {
  instant: "Alex · Instant device voice",
  af_heart: "Ava · US English",
  am_michael: "Michael · US English",
  bf_emma: "Emma · UK English",
};
export default function Interview() {
  const { data, change, go, setSession } = useApp();
  const [job, setJob] = useState(data.target),
    [focus, setFocus] = useState(data.target?.practiceSkill || ""),
    [replaying, replay] = useState(false),
    [title, setTitle] = useState(data.cv.role || ""),
    [description, setDescription] = useState(""),
    [level, setLevel] = useState(
      job?.level === "Other" ? "Entry level" : job?.level || "Entry level",
    ),
    [style, setStyle] = useState("Mixed"),
    [count, setCount] = useState(10),
    [voice, setVoice] = useState("af_heart"),
    [mode, setMode] = useState("Voice"),
    [auto, setAuto] = useState(true);
  const [phase, setPhase] = useState(""),
    [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    [prompt, setPrompt] = useState<any>(null),
    [turns, setTurns] = useState<any[]>([]),
    [answer, setAnswer] = useState(""),
    [finish, setFinish] = useState<any>(null),
    [meter, setMeter] = useState([0, 0]),
    [seconds, setSeconds] = useState(0),
    [ready, setReady] = useState(true),
    [delay, setDelay] = useState(0),
    [end, setEnd] = useState(false),
    [speaking, setSpeaking] = useState(false);
  const planTask = useRef<Promise<any>>(null),
    [planner, setPlanner] = useState("");
  const engine = useRef(new Voice()).current,
    token = useRef(0),
    audioCache = useRef(null),
    config = useRef<any>({});
  const [camera, setCamera] = useState(false),
    [prep, setPrep] = useState(0),
    [remaining, setRemaining] = useState(0),
    [confidence, rate] = useState(0),
    [asr, setAsr] = useState(false),
    [instant, setInstant] = useState(false),
    [pace, setPace] = useState(2.2);
  engine.remote = !data.localOnly;
  const voiceChosen = useRef(false);
  useEffect(() => {
    const update = () => {
      const ok = !!deviceVoice();
      setInstant(ok);
      if (!voiceChosen.current && !config.current.title)
        setVoice(ok ? "instant" : "af_heart");
    };
    update();
    window.speechSynthesis?.addEventListener("voiceschanged", update);
    return () =>
      window.speechSynthesis?.removeEventListener("voiceschanged", update);
  }, []);
  const [useProject, setUseProject] = useState(true);
  const role = job?.title || title,
    topics = job?.skills || skills(title + " " + description);
  useEffect(() => {
    api("voice")
      .then((r) => {
        setReady(r.available);
        setAsr(r.fast);
        if (!r.available) setMode("Text");
      })
      .catch(() => setReady(false));
    return () => {
      token.current++;
      engine.dispose();
    };
  }, []);
  function stop() {
    token.current++;
    engine.stop();
    replay(false);
    setDelay(0);
    setSpeaking(false);
  }
  function textMode() {
    stop();
    setPhase("review");
    setStatus("Type or edit your answer");
  }
  async function playAnswer() {
    stop();
    if (replaying || !audioCache.current) return;
    const id = token.current;
    replay(true);
    try {
      await engine.replay(audioCache.current, () => token.current === id);
    } catch {
      setError("Playback unavailable. Your transcript is still here.");
    } finally {
      if (token.current === id) replay(false);
    }
  }
  async function preview() {
    stop();
    const id = token.current;
    setSpeaking(true);
    setError("");
    try {
      await engine.play(
        greeting(voices[voice].split(" ")[0]),
        voice,
        () => id === token.current,
        () => {},
      );
    } catch {
      setError(
        "Could not load the voice. Check your connection or switch to text.",
      );
    } finally {
      if (id === token.current) setSpeaking(false);
    }
  }
  async function record() {
    stop();
    const id = token.current;
    const valid = () => id === token.current;
    setPhase("request");
    setStatus("Allow microphone access");
    setError("");
    setMeter([0, 0]);
    try {
      await engine.listen(
        auto,
        (sec, volume) => {
          setMeter([sec, volume]);
          setPhase("listening");
          setStatus("Listening");
        },
        async (buffer, duration) => {
          if (!valid()) return;
          if (!buffer) {
            textMode();
            setError(
              "No speech detected. Check your microphone and try again.",
            );
            return;
          }
          audioCache.current = buffer;
          setSeconds(duration);
          await recognize(buffer, id);
        },
        valid,
        pace,
      );
      if (valid()) {
        setPhase("listening");
        setStatus("Listening");
      }
    } catch (e) {
      if (valid()) {
        textMode();
        setError(
          "Microphone unavailable. Check site permissions or type your answer.",
        );
      }
    }
  }
  async function recognize(buffer, id) {
    setPhase("processing");
    setStatus("Transcribing your answer…");
    setError("");
    try {
      const { text, engine: source } = await api(
        "voice/listen" + (data.localOnly ? "?fast=0" : ""),
        buffer,
      );
      if (id !== token.current) return;
      setAnswer(text);
      setPhase("review");
      setStatus("Check your transcript · " + source);
      if (!text) setError("No words recognized. Try speaking again.");
      else if (auto && mode === "Voice") setDelay(pace > 3 ? 6 : 3);
    } catch (e) {
      if (id === token.current) {
        setPhase("review");
        setStatus("Check your answer");
        setError("Transcription failed. Retry or type your answer.");
      }
    }
  }
  async function ask(p, listen = true) {
    stop();
    setPrompt(p);
    setError("");
    if (mode === "Text") {
      textMode();
      return;
    }
    const id = token.current;
    setPhase("speaking");
    setStatus("Preparing voice…");
    try {
      await engine.play(
        p.text,
        voice,
        () => id === token.current,
        () => {
          setStatus("Interviewer speaking");
          if (p.upcoming) engine.prepare(p.upcoming, voice).catch(() => {});
        },
      );
      if (id !== token.current) return;
      if (listen && prep) {
        setPhase("prepare");
        setRemaining(prep);
        setStatus("Think time · Mic off");
      } else if (listen) await record();
      else textMode();
    } catch (e) {
      if (id === token.current) {
        textMode();
        setError(
          "Could not play the question. Read it above, then record or type.",
        );
      }
    }
  }
  useEffect(() => {
    if (phase !== "prepare" || end) return;
    if (!remaining) {
      record();
      return;
    }
    const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining, phase, end]);
  async function begin() {
    if (!role.trim()) return;
    stop();
    const id = token.current;
    if (job !== data.target) change({ target: job });
    setSession(true);
    setPhase("processing");
    setError("");
    setStatus("Preparing your interview…");
    config.current = {
      practiceSkill: focus,
      title: role.trim().slice(0, 220),
      company: job?.company || "",
      topics,
      count,
      name: voices[voice].split(" ")[0],
      jobId: job?.id || "",
      description: (job?.description || description).slice(0, 28000),
      project: useProject
        ? data.cv.projects.split("\n")[0].split("|")[0].trim().slice(0, 72)
        : "",
      style,
      level,
      variant: data.reports.filter((r) => r.title === role).length,
    };
    if (mode === "Voice")
      engine
        .init()
        .then(() => engine.prepare(greeting(config.current.name), voice))
        .catch(() => {});
    try {
      const r = await api("interview", {
        ...config.current,
        turns: [],
        planning: true,
      });
      if (id === token.current) {
        config.current.evidence = r.evidence;
        config.current.topics = r.topics;
        setPlanner("Preparing role questions…");
        const active = config.current;
        planTask.current = api("interview/plan", {
          ...active,
          remote: !data.localOnly,
          cv: [
            data.cv.skills,
            useProject ? data.cv.projects : "",
            data.cv.experience,
            data.cv.summary,
          ]
            .join("\n")
            .slice(0, 11000),
          previous: data.reports
            .filter((v) => v.title === role)
            .slice(0, 3)
            .flatMap((v) => v.turns.map((t) => t.question.slice(0, 650)))
            .slice(0, 42),
        })
          .then((p) => {
            if (active !== config.current) return;
            active.plan = p.plan;
            active.planner = p.model;
            active.examples = p.examples;
            active.generated = p.generated;
            setPlanner(p.model + " · " + p.examples.length + " CV excerpts");
            if (mode === "Voice" && p.upcoming && engine.ctx)
              engine.prepare(p.upcoming, voice).catch(() => {});
          })
          .catch(() => {
            if (active === config.current) setPlanner("Practice library");
          });
        ask(r.prompt);
      }
    } catch (e) {
      if (id === token.current) {
        setError(e.message);
        setPhase("");
        setSession(false);
      }
    }
  }

  async function send(early = false) {
    if (!early && (!answer.trim() || phase !== "review")) return;
    stop();
    setEnd(false);
    const id = token.current;
    const updated = early ? turns : [...turns, { answer, seconds }];
    const last = early || updated.length === count;
    setPhase("processing");
    setStatus(
      last ? "Analyzing your interview…" : "Preparing the next question…",
    );
    setError("");
    try {
      if (!turns.length) await planTask.current;
      if (id !== token.current) return;
      const r = await api("interview", {
        ...config.current,
        turns: updated,
        finish: early,
      });
      if (id !== token.current) return;
      if (last) {
        const { description, project, ...rest } = config.current;
        const result = {
          ...rest,
          confidence,
          id: crypto.randomUUID(),
          date: new Date().toISOString(),
          turns: r.rows,
          score: Math.round(
            r.rows.reduce((s, t) => s + t.review.score, 0) / r.rows.length,
          ),
        };
        setSession(false);
        setCamera(false);
        audioCache.current = null;
        setFinish(result);
        setPhase("");
        change((d) => ({ reports: [result, ...d.reports].slice(0, 40) }));
        window.scrollTo(0, 0);
        if (mode === "Voice")
          engine
            .play(
              goodbye,
              voice,
              () => token.current === id,
              () => {},
            )
            .catch(() => {});
      } else {
        setTurns(updated);
        setAnswer("");
        setSeconds(0);
        audioCache.current = null;
        ask(r.prompt);
      }
    } catch (e) {
      if (id === token.current) {
        setError(e.message);
        setPhase("review");
        setStatus("Try submitting again");
      }
    }
  }
  useEffect(() => {
    if (!delay || end) return;
    const handle = setTimeout(
      () => (delay === 1 ? send() : setDelay(delay - 1)),
      1000,
    );
    return () => clearTimeout(handle);
  }, [delay, end]);
  function reset() {
    stop();
    setSession(false);
    setPhase("");
    setAnswer("");
    setError("");
    setTurns([]);
    setCamera(false);
    setFinish(null);
    setEnd(false);
    config.current = {};
    setPlanner("");
    setPrompt(null);
    audioCache.current = null;
    setSeconds(0);
  }
  if (finish)
    return (
      <div className="wrap section">
        <Report report={finish} auto />
        <div className="buttons row">
          <button className="primary" onClick={reset}>
            <RefreshCw />
            Practice again
          </button>
          <button className="outline" onClick={() => go(4)}>
            See progress
          </button>
        </div>
      </div>
    );
  if (phase)
    return (
      <div className="wrap section practice">
        <div className="row spread">
          <div>
            <div className="liveBadge">
              ● &nbsp; Practice call &nbsp; / &nbsp;{" "}
              {prompt?.label || "Connecting"}
            </div>
            <h2>{role}</h2>
            <p>{[job?.company, style, level].filter(Boolean).join(" · ")}</p>
          </div>
          <button
            className="outline"
            disabled={phase === "processing"}
            onClick={() => {
              setDelay(0);
              if (phase !== "processing") {
                textMode();
                setEnd(true);
              }
            }}
          >
            End interview
          </button>
        </div>
        <div className="steps">
          {Array.from({ length: count }, (_, i) => (
            <i key={i} className={i <= turns.length ? "passed" : ""} />
          ))}
        </div>
        <div className={"roomGrid" + (camera ? " withVideo" : "")}>
          <div className="stack">
            <Host
              engine={engine}
              voice={voice}
              live
              phase={phase}
              status={status}
              level={meter[1]}
            />
            <Camera on={camera} toggle={setCamera} />
            {planner && <small className="planLabel">{planner}</small>}
            {!!turns.length && (
              <details className="panel card">
                <summary>
                  Interview notes · {turns.length} answers recorded
                </summary>
                {turns.map((t, i) => (
                  <p key={i}>
                    <b>Q{i + 1}</b> · {t.answer.slice(0, 150)}
                    {t.answer.length > 150 ? "…" : ""}
                  </p>
                ))}
              </details>
            )}
          </div>
          <div className="stack">
            <div className="card panel question">
              <small className="kicker">
                QUESTION {turns.length + 1} OF {count} · {prompt?.label}
              </small>
              <h2>{prompt?.text || "Getting your interview ready…"}</h2>
              {prompt?.guide && (
                <details
                  className="thinkGuide"
                  key={turns.length}
                  onToggle={(e) => {
                    if (e.currentTarget.open) setDelay(0);
                  }}
                >
                  <summary>Thinking prompt</summary>
                  <p>{prompt.guide}</p>
                </details>
              )}
              <div className="roomStatus" role="status">
                {status}{" "}
                {phase === "listening" && Math.floor(meter[0]) + "s / 105s"}
              </div>
            </div>{" "}
            <div className="card panel">
              {error && <p className="error">{error}</p>}
              {phase === "review" ? (
                <>
                  <div className="row spread">
                    <h3>Your answer</h3>
                    {!!delay && (
                      <button className="link" onClick={() => setDelay(0)}>
                        <Pause />
                        Pause auto-submit ({delay})
                      </button>
                    )}
                  </div>
                  {audioCache.current && (
                    <button className="link" onClick={playAnswer}>
                      {replaying ? (
                        <>
                          <CircleStop />
                          Stop playback
                        </>
                      ) : (
                        <>
                          <Play />
                          Listen to my recording
                        </>
                      )}
                    </button>
                  )}
                  <textarea
                    aria-label="Your answer"
                    autoFocus={!delay && innerWidth > 820}
                    maxLength={6000}
                    rows={6}
                    placeholder="Type your answer or use the microphone…"
                    value={answer}
                    onFocus={() => setDelay(0)}
                    onChange={(e) => {
                      setDelay(0);
                      setAnswer(e.target.value);
                      setSeconds(0);
                    }}
                  />
                  <div className="row spread buttons">
                    <div className="row buttons">
                      {ready && (
                        <>
                          <button
                            className="outline"
                            onClick={() => {
                              if (
                                !answer ||
                                confirm(
                                  "Replace this answer with a new recording?",
                                )
                              )
                                record();
                            }}
                          >
                            <Mic />
                            Record
                          </button>
                          <button
                            className="outline"
                            onClick={() => {
                              if (mode === "Text") {
                                previewQuestion();
                              } else ask(prompt, false);
                            }}
                          >
                            <Volume2 />
                            Repeat
                          </button>
                        </>
                      )}
                      {error && audioCache.current && (
                        <button
                          className="link"
                          onClick={() =>
                            recognize(audioCache.current, token.current)
                          }
                        >
                          Retry transcription
                        </button>
                      )}
                    </div>
                    <button
                      className="primary"
                      disabled={!answer.trim()}
                      onClick={() => send()}
                    >
                      Submit answer <ArrowRight />
                    </button>
                  </div>
                </>
              ) : phase !== "processing" ? (
                <div className="center stack">
                  {phase === "prepare" && (
                    <>
                      <h3>Microphone starts in {remaining}s</h3>
                      <button className="primary" onClick={record}>
                        Answer now
                      </button>
                      <button className="outline" onClick={textMode}>
                        Take a longer break
                      </button>
                    </>
                  )}
                  {phase === "speaking" && (
                    <button className="outline" onClick={textMode}>
                      Pause and think
                    </button>
                  )}
                  {phase === "listening" && (
                    <>
                      <p>
                        {auto
                          ? "Pause for " +
                            pace +
                            " seconds to finish. You’ll have " +
                            (pace > 3 ? 6 : 3) +
                            " seconds to pause and edit."
                          : "Finish recording to review your transcript."}
                      </p>
                      <button
                        className="primary"
                        onClick={() => engine.stopInput?.()}
                      >
                        <Square />
                        Finish answer
                      </button>
                    </>
                  )}
                  <button className="plain" onClick={textMode}>
                    <Keyboard />
                    Type instead
                  </button>
                </div>
              ) : (
                <p>{status}</p>
              )}
            </div>
          </div>
        </div>
        {end && (
          <Modal title="End this interview?" close={() => setEnd(false)}>
            <p>
              {turns.length
                ? "You can review your submitted answers now or discard the session."
                : "Submit at least one answer to get feedback."}
            </p>
            {turns.length > 0 && (
              <button className="primary" onClick={() => send(true)}>
                Finish and review {turns.length} answers
              </button>
            )}
            <div className="row">
              <button className="outline" onClick={() => setEnd(false)}>
                Continue
              </button>
              <button className="primary" onClick={reset}>
                Discard session
              </button>
            </div>
          </Modal>
        )}
      </div>
    );
  async function previewQuestion() {
    stop();
    const id = token.current;
    setPhase("speaking");
    setStatus("Preparing voice…");
    try {
      await engine.play(
        prompt.text,
        voice,
        () => id === token.current,
        () => setStatus("Interviewer speaking"),
      );
    } catch {
      setError("Audio unavailable.");
    } finally {
      if (id === token.current) textMode();
    }
  }
  return (
    <div className="wrap section">
      <div>
        <h1>AI Interview</h1>
        <p>
          Practice a full conversation, from introductions to your questions for
          the team.
        </p>
      </div>
      <div className="workspace setup">
        <div className="card panel">
          <h2>Set up your interview</h2>
          <small>
            Questions use the job brief, selected CV excerpts and recent
            practice. Follow-ups depend on your answers.
          </small>
          <Target
            job={job}
            setJob={(j) => {
              setJob(j);
              setFocus(j?.practiceSkill || "");
              if (j && j.level !== "Other") setLevel(j.level);
            }}
          />
          {!job && (
            <>
              <label>
                Role
                <input
                  value={title}
                  maxLength={160}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Frontend engineer"
                />
              </label>
              <label>
                Job description (optional)
                <textarea
                  value={description}
                  maxLength={18000}
                  rows={4}
                  placeholder="Paste the requirements to personalize your questions…"
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </>
          )}
          {!!topics.length && <Tags items={topics.slice(0, 10)} />}
          {(topics.length > 0 || job?.practiceSkill) && (
            <label>
              Portfolio question focus
              <select value={focus} onChange={(e) => setFocus(e.target.value)}>
                <option value="">Choose automatically</option>
                {Array.from(
                  new Set<string>(
                    [job?.practiceSkill, ...topics].filter(Boolean),
                  ),
                ).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
          <div className="pair">
            <label>
              Level
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {["Internship", "Entry level", "Mid-level", "Senior"].map(
                  (l) => (
                    <option key={l}>{l}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Interview type
              <select value={style} onChange={(e) => setStyle(e.target.value)}>
                {["Mixed", "Technical", "Behavioral"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="pair">
            <label>
              Length
              <select value={count} onChange={(e) => setCount(+e.target.value)}>
                <option value={6}>Screening · 6 questions</option>
                <option value={10}>Full interview · 10</option>
                <option value={14}>Deep dive · 14</option>
              </select>
            </label>
            <label>
              Format
              <select
                aria-label="Format"
                value={mode}
                onChange={(e) => {
                  stop();
                  setMode(e.target.value);
                }}
              >
                <option disabled={!ready}>Voice</option>
                <option>Text</option>
              </select>
            </label>
          </div>
          {!focus && data.cv.projects.trim() && (
            <label className="check">
              <input
                type="checkbox"
                checked={useProject}
                onChange={(e) => setUseProject(e.target.checked)}
              />
              Use relevant CV project examples
            </label>
          )}
          {mode === "Voice" && (
            <label className="check">
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => setAuto(e.target.checked)}
              />
              Hands-free with silence detection
            </label>
          )}
          {mode === "Voice" && auto && (
            <label>
              Time to think
              <select value={pace} onChange={(e) => setPace(+e.target.value)}>
                <option value="2.2">Conversational · 2.2s pause</option>
                <option value="4">Relaxed · 4s pause</option>
              </select>
            </label>
          )}
          {mode === "Voice" && (
            <label>
              Preparation before each answer
              <select value={prep} onChange={(e) => setPrep(+e.target.value)}>
                <option value={0}>Start listening immediately</option>
                <option value={5}>5 seconds to plan</option>
                <option value={10}>10 seconds to plan</option>
              </select>
            </label>
          )}
          <label>
            How confident do you feel?
            <select value={confidence} onChange={(e) => rate(+e.target.value)}>
              <option value={0}>Skip self-rating</option>
              {[
                "Nervous",
                "Unsure",
                "Getting there",
                "Ready",
                "Very confident",
              ].map((t, i) => (
                <option key={t} value={i + 1}>
                  {i + 1} · {t}
                </option>
              ))}
            </select>
          </label>
          <div>
            <b>Interview privacy</b>
            {mode === "Voice" && asr && !data.localOnly && (
              <p>
                Groq Whisper transcribes answers. Gemini may read questions
                aloud. Camera video stays on this device.
              </p>
            )}
            <Privacy />
          </div>
          <button disabled={!role.trim()} className="primary" onClick={begin}>
            Start interview <ArrowRight />
          </button>
        </div>
        <div className="stack">
          <div className="previewRoom">
            <Host
              voice={voice}
              engine={engine}
              status={
                speaking
                  ? "Testing voice…"
                  : mode === "Voice"
                    ? "Voice interview"
                    : "Written interview"
              }
            />
            <div className="devicePanel">
              {mode === "Voice" && (
                <div className="row center">
                  <select
                    aria-label="Voice"
                    value={voice}
                    onChange={(e) => {
                      stop();
                      voiceChosen.current = true;
                      setVoice(e.target.value);
                    }}
                  >
                    {Object.entries(voices)
                      .filter(([k]) => instant || k !== "instant")
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                  <button
                    className="outline"
                    onClick={speaking ? stop : preview}
                  >
                    {speaking ? <Square /> : <Volume2 />}
                    {speaking ? "Stop" : "Test voice"}
                  </button>
                </div>
              )}
            </div>
            {mode === "Text" && <p>Write your answers at your own pace.</p>}
          </div>
          {error && <p className="error">{error}</p>}
          {!ready && (
            <p className="error">
              Voice models unavailable. Run npm run models and restart the
              server to enable audio.
            </p>
          )}
          <div className="card panel">
            <Camera on={camera} toggle={setCamera} />
            <h3>Your interview plan</h3>
            <div className="runlist">
              {[
                "Introduction",
                "Experience",
                "Role scenarios",
                "Your questions",
                "Review",
              ].map((s, i) => (
                <span key={s}>
                  {i + 1}. {s}
                </span>
              ))}
            </div>
            <p>
              Use headphones and a quiet room for English voice practice. Allow
              microphone access when prompted. The first question may take a few
              seconds.
            </p>
            <p>
              CareerBridge discards audio after processing. Completed
              transcripts and coaching scores are saved to your workspace.
            </p>
            <p>
              Feedback uses role relevance, topic coverage and answer structure.
              It can miss valid approaches and cannot certify technical
              correctness.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
