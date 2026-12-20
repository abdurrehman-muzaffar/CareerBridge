import React, { useState } from "react";
import { Modal, useApp, api } from "./common";
import { Invitation, ApplicationHistory } from "./Hiring";
import { Bell, CalendarDays, ArrowUpRight } from "lucide-react";
const last = (a) => a.history?.at(-1);
const unread = (a) =>
  !!last(a) &&
  last(a).at > a.readThrough &&
  last(a).label !== "Applied" &&
  !last(a).label.startsWith("Interview ·");
const pending = (a) =>
  a.meeting?.reply === "Pending" && a.meeting.start > Date.now();
const messages = {
  Applied: "The employer has your application.",
  Shortlisted: "You’re on the shortlist. A time hasn’t been scheduled yet.",
  Rejected: "The employer has decided not to proceed with this application.",
  Interviewing: "The employer moved you to the interview stage.",
  Offer:
    "The employer marked an offer. Confirm the terms with the hiring team.",
  Hired:
    "The employer marked you as hired. Confirm onboarding arrangements with them.",
};
export function InboxButton() {
  const { applications, session, signin } = useApp();
  const n = applications.filter(unread).length;
  return (
    <button
      className="inboxBell icon"
      disabled={session}
      aria-label="Application updates"
      title="Application updates"
      onClick={() => signin("updates")}
    >
      <Bell />
      {n > 0 && <b>{n}</b>}
    </button>
  );
}
export function UpdateBanner() {
  const { applications, session, signin } = useApp();
  const due = applications.filter(pending),
    news = applications.filter(unread);
  const a = due[0] || news[0];
  if (!a || session) return null;
  return (
    <div className="wrap">
      <button
        onClick={() => signin(due.length ? "invites" : "updates")}
        className="alert5"
      >
        <Bell />
        <span>
          <b>
            {due.length
              ? "Interview invitation · " + a.job.company
              : a.stage + " · " + a.job.company}
          </b>{" "}
          <span>{a.job.title}</span>
        </span>
        <strong>
          {due.length ? "Respond" : "View updates"} <ArrowUpRight />
        </strong>
      </button>
    </div>
  );
}
export function Updates({ initial }) {
  const { applications, reloadApplications, signin, go } = useApp();
  const [invites, select] = useState(initial),
    [error, fail] = useState("");
  const meetings = applications
    .filter((a) => a.meeting)
    .sort(
      (a, b) =>
        Number(a.meeting.start < Date.now()) -
          Number(b.meeting.start < Date.now()) ||
        a.meeting.start - b.meeting.start,
    );
  const list = invites
    ? meetings
    : applications
        .filter((a) => last(a))
        .sort((a, b) => last(b).at - last(a).at);
  const news = list.filter(unread);
  async function read(rows) {
    try {
      await api("applications/read", {
        rows: rows.slice(0, 500).map((a) => ({ id: a.id, at: last(a).at })),
      });
      await reloadApplications();
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <Modal title="Application updates" close={() => signin("")}>
      <div className="tabs row">
        <button
          className={!invites ? "current" : ""}
          onClick={() => select(false)}
        >
          Updates
        </button>
        <button
          className={invites ? "current" : ""}
          onClick={() => select(true)}
        >
          Interviews ({meetings.length})
        </button>
      </div>
      <div className="row spread buttons">
        <small>CareerBridge applications · {news.length} unread</small>
        {news.length > 0 && (
          <button className="link" onClick={() => read(news)}>
            Mark all read
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {!list.length && (
        <p>
          {invites
            ? "No invitations yet. When an employer shares a slot, respond here."
            : "Your application status and interviews will appear here when you apply through CareerBridge."}
        </p>
      )}
      {list.map((a) => (
        <section
          className={"stack notification5 " + (unread(a) ? "unread" : "")}
          key={a.id}
        >
          <div className="row spread buttons">
            <b>{a.job.company}</b>
            <span className="score">{a.stage}</span>
          </div>
          <h3>{a.job.title}</h3>
          <small>
            {last(a).label} · {new Date(last(a).at).toLocaleString()}
          </small>
          {!a.meeting && <p>{messages[a.stage]}</p>}
          <Invitation key={a.meeting?.invite || a.id} a={a} student />
          <ApplicationHistory a={a} />
          <div className="row buttons">
            {unread(a) && (
              <button className="link" onClick={() => read([a])}>
                Mark read
              </button>
            )}
            <button
              className="link"
              onClick={() => {
                signin("");
                go(3, a.job);
              }}
            >
              Practice this role
            </button>
          </div>
        </section>
      ))}
      <small>
        External job boards do not report decisions to CareerBridge. Track those
        applications under My jobs.
      </small>
    </Modal>
  );
}
