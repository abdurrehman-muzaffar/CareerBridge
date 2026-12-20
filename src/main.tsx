import { Updates, InboxButton, UpdateBanner } from "./Updates";
import { Help } from "./Coach";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BriefcaseBusiness,
  Bookmark,
  FileText,
  AudioLines,
  ChartNoAxesCombined,
  ChevronDown,
  UserRound,
  Menu,
  Check,
  Plus,
  LogOut,
  Download,
  Upload,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "./style.css";
import "./upgrade.css";
import "./v4.css";
import "./v5.css";
import { Access, Employer } from "./Access";
import { AppContext, api, download, Modal, useApp } from "./common";
import { blank, skills } from "./domain.js";
import { Jobs, MyJobs } from "./Jobs";
import Studio from "./Studio";
import Interview from "./Interview";
import Progress from "./Progress";
const pages = [
  ["Find jobs", BriefcaseBusiness],
  ["My jobs", Bookmark],
  ["CV Studio", FileText],
  ["AI Interview", AudioLines],
  ["Progress", ChartNoAxesCombined],
] as const;
const initial = {
  cv: blank,
  saved: [],
  tracked: [],
  reports: [],
  target: null,
  theme: "Classic",
  versions: [],
};
const guest = () => {
  try {
    return {
      ...initial,
      ...JSON.parse(localStorage.getItem("cb-work") || "{}"),
      cv: {
        ...blank,
        ...JSON.parse(localStorage.getItem("cb-work") || "{}").cv,
      },
    };
  } catch {
    return initial;
  }
};
function Profile({ close, user, setUser, status }: any) {
  const { data, go, logout, setData } = useApp();
  return (
    <Modal title="My student profile" close={close}>
      <h3>{user.email}</h3>

      <p>{status}</p>
      <button
        className="outline"
        disabled={status === "Saving…"}
        onClick={logout}
      >
        <LogOut />
        Sign out
      </button>
      <hr />
      <button
        className="plain"
        onClick={() => {
          close();
          go(2);
        }}
      >
        <FileText />
        Edit profile in CV Studio
      </button>
      <button
        className="plain"
        onClick={() =>
          download(
            new Blob([JSON.stringify(data, null, 2)], {
              type: "application/json",
            }),
            "CareerBridge-workspace.json",
          )
        }
      >
        <Download />
        Download my data
      </button>
      {!user?.email && (
        <button
          className="plain"
          onClick={() => {
            if (confirm("Clear all guest data from this browser?")) {
              setData(initial);
              close();
              go(0);
            }
          }}
        >
          Clear guest data
        </button>
      )}
    </Modal>
  );
}
function Custom({ close }: any) {
  const { setTarget, toggle, page, go } = useApp();
  function create(e) {
    e.preventDefault();
    const form: any = Object.fromEntries(new FormData(e.currentTarget));
    const job = {
      ...form,
      id: "custom-" + crypto.randomUUID(),
      skills: skills(form.title + " " + form.description),
      source: "Added by you",
    };
    setTarget(job);
    toggle(job);
    close();
    if (page !== 2) go(1);
  }
  return (
    <Modal title="Add a job" close={close}>
      <p>
        Paste a posting from LinkedIn or any employer. You can match your CV,
        practice and track it in My jobs.
      </p>
      <form onSubmit={create} className="stack">
        <label>
          Job title
          <input name="title" maxLength={160} required />
        </label>
        <label>
          Company
          <input name="company" maxLength={100} required />
        </label>
        <div className="pair">
          <label>
            Location
            <input name="location" />
          </label>
          <label>
            Experience
            <select name="level">
              {["Internship", "Entry level", "Other", "Senior"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Posting URL (optional)
          <input
            type="url"
            name="url"
            pattern="https://.*"
            placeholder="https://…"
          />
        </label>
        <label>
          Job description
          <textarea
            required
            rows={7}
            minLength={20}
            maxLength={20000}
            name="description"
          />
        </label>
        <button className="primary">Save job</button>
      </form>
    </Modal>
  );
}
function App() {
  const [page, setPage] = useState(0),
    [menu, setMenu] = useState(false),
    [user, setAccount] = useState<any>(null),
    [modal, setModal] = useState(""),
    [data, setData] = useState<any>(guest),
    [notice, setNotice] = useState(""),
    [status, setStatus] = useState(""),
    [session, setSession] = useState(false);
  const timer = useRef<any>(null),
    queue = useRef(Promise.resolve()),
    revision = useRef(0),
    [show, setShow] = useState<any>(null);
  function toast(message) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 3500);
  }
  function setUser(u) {
    fetchId.current++;
    setApplications([]);
    revision.current = u.revision || 0;
    setAccount(u);
  }
  useEffect(() => {
    api("me")
      .then((u) => {
        if (u.email)
          setData({ ...initial, ...u.state, cv: { ...blank, ...u.state.cv } });
        setUser(u);
      })
      .catch(() => {
        setUser({});
        toast("Using this browser only. Server unreachable.");
      });
  }, []);
  useEffect(() => {
    if (!user || user.role === "employer") return;
    if (!user.email) {
      try {
        localStorage.setItem("cb-work", JSON.stringify(data));
        setStatus("Saved in this browser");
      } catch {
        setStatus("Storage full. Download your data in My profile.");
      }
      return;
    }
    if (
      JSON.stringify(data) === JSON.stringify({ ...initial, ...user.state }) &&
      revision.current === user.revision
    ) {
      setStatus("Synced");
      return;
    }
    setStatus("Saving…");
    const id = setTimeout(() => {
      queue.current = queue.current
        .then(async () => {
          const result = await api(
            "me",
            { state: data, revision: revision.current },
            "PUT",
          );
          revision.current = result.revision;
          setStatus("Synced");
        })
        .catch((e) => setStatus("Sync failed. " + e.message));
    }, 350);
    return () => clearTimeout(id);
  }, [data, user]);
  useEffect(() => {
    const prevent = (e) => {
      if (session || status === "Saving…") {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [session, status]);
  function change(fn) {
    setData((d) => ({ ...d, ...(typeof fn === "function" ? fn(d) : fn) }));
  }
  function go(n, job = null) {
    if (session && page === 3) {
      if (
        n === 3 ||
        !confirm("End this practice session? Unfinished answers will be lost.")
      )
        return;
      setSession(false);
    }
    if (job) change({ target: job });
    setPage(n);
    setMenu(false);
    setShow(null);
    window.scrollTo(0, 0);
  }
  function toggle(job) {
    const on = data.saved.some((j) => j.id === job.id);
    change((d) => ({
      saved: on ? d.saved.filter((j) => j.id !== job.id) : [job, ...d.saved],
    }));
    toast(on ? "Removed from saved jobs" : "Saved to My jobs");
  }
  function track(job) {
    if (!data.tracked.some((t) => t.job.id === job.id))
      change((d) => ({
        tracked: [
          {
            job,
            stage: "Interested",
            notes: "",
            date: new Date().toISOString().slice(0, 10),
          },
          ...d.tracked,
        ],
      }));
    toast("Application in My jobs");
  }
  const [applications, setApplications] = useState<any[]>([]);
  const fetchId = useRef(0);
  async function reloadApplications() {
    if (user?.role === "student") {
      const n = ++fetchId.current;
      const fresh = await api("applications");
      if (n === fetchId.current) setApplications(fresh);
    }
  }
  useEffect(() => {
    if (user?.role !== "student") {
      setApplications([]);
      return;
    }
    const refresh = () => reloadApplications().catch(() => {});
    refresh();
    const id = setInterval(() => {
      if (!document.hidden) refresh();
    }, 10000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      fetchId.current++;
      window.removeEventListener("focus", refresh);
    };
  }, [user]);
  function success(account, registered) {
    setUser(account);
    setData({
      ...initial,
      ...account.state,
      cv: { ...blank, ...account.state.cv },
    });
    if (registered && account.role === "student")
      localStorage.removeItem("cb-work");
    setModal("");
    setMenu(false);
    go(0);
    toast(registered ? "Account created" : "Signed in");
  }
  async function logout() {
    try {
      await queue.current;
      await api("logout", {});
      setModal("");
      setUser({});
      setData(guest());
      go(0);
    } catch (e) {
      toast(e.message);
    }
  }
  const value = {
    user,
    signin: setModal,
    logout,
    applications,
    reloadApplications,
    session,
    page,
    data,
    setData,
    go,
    change,
    toast,
    track,
    toggle,
    show,
    setShow,
    add: () => setModal("custom"),
    setTarget: (target) => change({ target }),
    setSession,
    status,
  };
  if (!user) return <div className="loading">Opening CareerBridge…</div>;
  return (
    <AppContext.Provider value={value}>
      {user.role === "employer" ? (
        <Employer />
      ) : (
        <>
          <header>
            <div className="wrap row spread top">
              <button className="brand" onClick={() => go(0)}>
                <img src="/bridge.svg" alt="" />
                CareerBridge
              </button>
              <nav className={menu ? "open" : ""}>
                {pages.map(([name, Icon], i) => (
                  <button
                    key={name}
                    className={page === i ? "selected" : ""}
                    onClick={() => go(i)}
                  >
                    <Icon />
                    {name}
                  </button>
                ))}
              </nav>
              <div className="row">
                {user.email && <InboxButton />}
                {!user.email ? (
                  <div className="doors">
                    <button
                      className="plain"
                      disabled={session}
                      onClick={() => setModal("employer")}
                    >
                      Employers
                    </button>
                    <button
                      className="primary"
                      disabled={session}
                      onClick={() => setModal("student")}
                    >
                      Student login
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={session}
                    aria-label="My profile"
                    className="profile"
                    onClick={() => setModal("profile")}
                  >
                    <span aria-hidden="true" className="avatar">
                      {data.cv.name?.trim().slice(0, 1).toUpperCase() || (
                        <UserRound />
                      )}
                    </span>
                    <span>
                      {user.email
                        ? data.cv.name.split(" ")[0] || "Account"
                        : "My profile"}
                    </span>
                    <ChevronDown size={15} />
                  </button>
                )}
                <button
                  className="mobile icon"
                  aria-label="Menu"
                  onClick={() => setMenu(!menu)}
                >
                  <Menu />
                </button>
              </div>
            </div>
          </header>
          {/(failed|full)/.test(status) && (
            <div role="alert" className="error">
              {status}
            </div>
          )}
          <main>
            {user.email && <UpdateBanner />}
            {user.email && (modal === "updates" || modal === "invites") && (
              <Updates initial={modal === "invites"} />
            )}
            <div hidden={page !== 0}>
              <Jobs active={page === 0} />
            </div>
            {page === 1 ? (
              <MyJobs />
            ) : page === 2 ? (
              <Studio />
            ) : page === 3 ? (
              <Interview />
            ) : page === 4 ? (
              <Progress />
            ) : null}
          </main>
          {modal === "profile" && (
            <Profile
              close={() => setModal("")}
              {...{ user, setUser, status }}
            />
          )}
          {modal === "custom" && <Custom close={() => setModal("")} />}
          {["student", "employer"].includes(modal) && (
            <Access role={modal} success={success} close={() => setModal("")} />
          )}
        </>
      )}
      {!session && (
        <div
          style={{
            textAlign: "center",
            padding: "26px 16px 70px",
            fontSize: 14,
          }}
        >
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
            Privacy policy
          </a>
        </div>
      )}
      <Help />
      {notice && (
        <div role="status" className="toast">
          <Check />
          {notice}
        </div>
      )}
    </AppContext.Provider>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
