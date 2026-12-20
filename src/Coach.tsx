import React, { useState, useEffect, useRef } from "react";
import {
  MessageCircleQuestion,
  Send,
  Sparkles,
  BookOpen,
  Check,
  X,
  Headphones,
  Bot,
  ChevronRight,
} from "lucide-react";
import { api, useApp, Modal } from "./common";
export function Privacy() {
  const { data } = useApp();
  if (data.localOnly)
    return (
      <small>
        Previous privacy preference retained. Your text stays on this server.
      </small>
    );
  return (
    <small>
      AI coaching may share relevant excerpts with Gemini or Groq. Leave out
      sensitive information.
    </small>
  );
}
export function Answer({ result }: any) {
  if (!result) return null;
  return (
    <div className="reply">
      <small>
        {result.model || "Related guides"}{" "}
        {result.skipped?.length
          ? " · Unavailable: " + result.skipped.join(", ")
          : ""}
      </small>
      {result.text && <p>{result.text}</p>}
      {result.sources?.length > 0 && (
        <details open={!result.text}>
          <summary>Sources ({result.sources.length})</summary>
          {result.sources.map((s, i) => (
            <div key={i}>
              <strong>{s.title}</strong>
              <p>{s.text}</p>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
export function CoachCard({
  request,
  auto = false,

  label = "Get AI feedback",
  onApply,
  saved,
  onSave,
}: any) {
  const { data } = useApp();
  const [reply, setReply] = useState<any>(saved),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const runId = useRef(0);
  async function ask() {
    const id = ++runId.current;
    setError("");
    setBusy(true);
    setReply(null);
    try {
      const r = await api("coach", {
        ...request,
        remote: data.localOnly ? false : undefined,
      });
      if (runId.current === id) {
        setReply(r);
        onSave?.(r);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      if (runId.current === id) setBusy(false);
    }
  }
  useEffect(() => {
    if (auto && !saved) ask();
  }, []);
  return (
    <div className="stack insight">
      <div className="row">
        <Sparkles />
        <h3>
          {request.task === "interview"
            ? "Coach’s debrief"
            : request.task === "answer"
              ? "Answer coaching"
              : request.task === "rewrite"
                ? "Bullet editor"
                : "CV coaching"}
        </h3>
      </div>
      {busy ? (
        <p className="thinking">
          Reviewing your evidence and relevant guidance… You can keep reading.
        </p>
      ) : (
        <>
          <Answer result={reply} />
          {error && <p className="error">{error}</p>}
          {reply?.text && reply.model !== "Reference guide" && onApply && (
            <button className="outline" onClick={() => onApply(reply.text)}>
              Review this edit
            </button>
          )}
          <div className="buttons row">
            <button className="link" onClick={() => ask()}>
              {reply ? "Refresh feedback" : label}
              <ChevronRight />
            </button>
          </div>
          <Privacy />
        </>
      )}
    </div>
  );
}
function HelpChat({ close }) {
  const { user, data, page, go, signin } = useApp(),
    [query, setQuery] = useState(""),
    [messages, setMessages] = useState<any[]>([]),
    [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);
  async function ask(q) {
    if (!q.trim() || busy) return;
    const input = {
      query: q,
      task: "help",
      remote: data.localOnly ? false : undefined,
      history:
        "Workspace " +
        user.role +
        " · Screen " +
        (user.role === "employer"
          ? "Hiring"
          : ["Find jobs", "My jobs", "CV Studio", "AI Interview", "Progress"][
              page
            ]) +
        " " +
        messages
          .slice(-1)
          .map((m) => m.q + " " + (m.a?.text || ""))
          .join(" ")
          .slice(-550),
    };
    setBusy(true);
    setQuery("");
    setMessages([...messages, { q }]);
    try {
      const refs = await api("coach", { ...input, referencesOnly: true });
      setMessages([...messages, { q, a: refs }]);
      const a = await api("coach", input);
      setMessages([...messages, { q, a }]);
    } catch (e) {
      setMessages([
        ...messages,
        { q, a: { text: e.message, model: "Help unavailable" } },
      ]);
    } finally {
      setBusy(false);
    }
  }
  const prompts =
    user.role === "employer"
      ? [
          "How do I post a job?",
          "How do I reschedule a student interview?",
          "How do I shortlist candidates?",
          "How can I reset my password?",
        ]
      : [
          "Where can I see interview invitations?",
          "My microphone isn’t working",
          "How do I export my CV?",
          "How do I find jobs in Pakistan?",
          "How do I register an employer account?",
        ];
  return (
    <Modal title="CareerBridge help" close={close}>
      <div className="helpHistory stack">
        <div className="row">
          <span className="botIcon">
            <Bot />
          </span>
          <div>
            <h3>How can I help?</h3>
            <small>Ask about your account, jobs, CV or interview.</small>
          </div>
        </div>
        {user.role !== "employer" && (
          <div className="row buttons helpLinks">
            {user.email && (
              <button
                className="link"
                onClick={() => {
                  close();
                  signin("invites");
                }}
              >
                My invitations
              </button>
            )}
            {[
              "Find jobs",
              "My jobs",
              "CV Studio",
              "AI Interview",
              "Progress",
            ].map(
              (name, i) =>
                i !== page && (
                  <button
                    key={i}
                    className="link"
                    onClick={() => {
                      close();
                      go(i);
                    }}
                  >
                    {name}
                  </button>
                ),
            )}
          </div>
        )}
        {!messages.length &&
          prompts.map((q) => (
            <button className="suggest" key={q} onClick={() => ask(q)}>
              {q}
              <ChevronRight />
            </button>
          ))}
        {messages.map(({ q, a }, i) => (
          <div className="stack" key={i}>
            <div className="bubble">{q}</div>
            <Answer result={a} />
          </div>
        ))}
        {busy && <small className="thinking">Reading the help guides…</small>}
        <div ref={bottom} />
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(query);
        }}
      >
        <input
          aria-label="Ask for help"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a question…"
          maxLength={800}
        />
        <button
          className="primary"
          aria-label="Send question"
          disabled={busy || !query.trim()}
        >
          <Send />
        </button>
      </form>
      <Privacy />
      <small>
        AI can make mistakes. Never send passwords or verification codes.
      </small>
    </Modal>
  );
}
export function Help() {
  const [open, setOpen] = useState(false),
    { session } = useApp();
  if (session) return null;
  return (
    <>
      <button
        className="helpButton"
        aria-label="Help center"
        onClick={() => setOpen(true)}
      >
        <MessageCircleQuestion />
        <span>Help</span>
      </button>
      {open && <HelpChat close={() => setOpen(false)} />}
    </>
  );
}
