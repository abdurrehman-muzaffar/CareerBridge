import { ApplicationHistory, Invitation } from "./Hiring";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Search,
  MapPin,
  BriefcaseBusiness,
  SlidersHorizontal,
  Plus,
  ChevronDown,
  ArrowUpRight,
  Bookmark,
  RotateCw,
  Building2,
  Clock3,
  Mic,
  FileText,
  Check,
  ArrowDownUp,
  GraduationCap,
  X,
  Globe2,
  ListChecks,
  CalendarDays,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { useApp, api, Modal, Logo, JobMeta, Save, Empty, age } from "./common";
import { Apply } from "./Access";
import { match, skills, keywords, skillText } from "./domain.js";
const stages = [
  "Interested",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
  "Withdrawn",
];
function Action({ job }: any) {
  const { go, data, track } = useApp(),
    tracked = data.tracked.some((t) => t.job.id === job.id);
  return (
    <div className="buttons row">
      {job.source === "CareerBridge" && <Apply job={job} />}
      {job.url && (
        <a
          className="primary"
          target="_blank"
          rel="noreferrer"
          href={job.url}
          onClick={() => track(job)}
        >
          {job.source === "JobUstad" ? "View notice" : "Apply now"}{" "}
          <ArrowUpRight />
        </a>
      )}
      <button className="outline" onClick={() => go(3, job)}>
        <Mic />
        Practice interview
      </button>
      <button
        className="outline"
        title="Track application"
        onClick={() => (tracked ? go(1, job) : track(job))}
      >
        {tracked ? <Check /> : <Plus />}
        {tracked ? "Tracked" : "Track"}
      </button>
    </div>
  );
}
function Detail({ job }: any) {
  const { go, data } = useApp();
  const [full, setFull] = useState(job.description ? job : null),
    [error, setError] = useState(""),
    [tab, setTab] = useState(0);
  const info = match(full || job, data.cv);
  useEffect(() => {
    if (!job.description)
      api("jobs/" + job.id)
        .then(setFull)
        .catch((e) => setError(e.message));
  }, [job.id]);
  const clean =
    full?.description
      ?.split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean) || [];
  return (
    <article className="card detail">
      <div className="row spread">
        <div className="row brandrow">
          <Logo company={job.company} />
          <div>
            <h3>{job.company}</h3>
            <small>
              {job.url &&
              [
                "Jobicy",
                "Remotive",
                "Arbeitnow",
                "JobUstad",
                "Working Nomads",
              ].includes(job.source) ? (
                <a href={job.url} target="_blank" rel="noreferrer">
                  Via {job.source}
                </a>
              ) : (
                job.source
              )}
              {job.cached ? " · Cached" : ""}
            </small>
          </div>
        </div>
        <Save job={job} />
      </div>
      <h2>{job.title}</h2>
      <JobMeta job={job} />
      {job.pay && <h4>{job.pay}</h4>}
      {job.deadline && <small>Apply by {job.deadline} UTC</small>}
      <Action job={full || job} />
      <div className="tabs row">
        {["Job description", "CV match"].map((s, i) => (
          <button
            key={s}
            className={tab === i ? "current" : ""}
            onClick={() => setTab(i)}
          >
            {s}
            {i === 1 && info.score !== null && (
              <span className="score">{info.score}%</span>
            )}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="prose">
          {job.source === "JobUstad" && (
            <p className="tip">
              This public bulletin can include several positions. Verify the
              employer, individual requirements and deadline in the original
              advertisement.
            </p>
          )}
          {job.requirements && (
            <>
              <h3>Required skills</h3>
              <p>{job.requirements}</p>
            </>
          )}
          {error ? (
            <p className="error">{error}</p>
          ) : !full ? (
            <p>Loading the employer’s description…</p>
          ) : !clean.length ? (
            <p>
              The employer shared only a listing. Open the source posting for
              full requirements before applying.
            </p>
          ) : (
            clean.map((s, i) =>
              s.length < 82 &&
              (!/[.?!]$/.test(s) || s.endsWith(":")) &&
              !/^[-•*]/.test(s) ? (
                <h3 key={i}>{s}</h3>
              ) : (
                <p key={i}>{s}</p>
              ),
            )
          )}
          {job.url && (
            <a className="link" href={job.url} target="_blank" rel="noreferrer">
              Source posting <ExternalLink />
            </a>
          )}
        </div>
      ) : (
        <div className="prose">
          <h3>
            {info.score === null
              ? "Check your CV against this role"
              : info.hits.length + " of " + job.skills.length + " skills found"}
          </h3>
          <p>
            We compare skills mentioned in the posting with your CV. This
            measures keyword coverage. Employers may weigh qualifications
            differently.
          </p>
          {!!info.hits.length && (
            <>
              <h4>On your CV</h4>
              <Tags items={info.hits} good />
            </>
          )}
          <h4>
            {info.score === null ? "Detected skills" : "Missing from your CV"}
          </h4>
          <Tags items={info.gaps} />
          {!job.skills.length && (
            <p>
              No supported skill terms detected. Review the original
              requirements.
            </p>
          )}
          <button className="primary" onClick={() => go(2, full || job)}>
            <FileText />
            Tailor my CV
          </button>
        </div>
      )}
    </article>
  );
}
export function Tags({ items, good = false }: any) {
  return (
    <div className="tags">
      {items.map((s) => (
        <span className={good ? "good" : ""} key={s}>
          {s}
        </span>
      ))}
    </div>
  );
}
function Listing({ job, current, open, score }: any) {
  return (
    <article
      className={"card listing " + (current ? "chosen" : "")}
      onClick={open}
    >
      <div className="row spread">
        <div className="row company">
          <Logo company={job.company} />
          <div>
            <button
              className="jobtitle"
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
            >
              {job.title}
            </button>
            <span>
              {job.company}
              {[
                "Jobicy",
                "Remotive",
                "Arbeitnow",
                "JobUstad",
                "Working Nomads",
              ].includes(job.source) && (
                <>
                  {" "}
                  ·{" "}
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Via {job.source}
                  </a>
                </>
              )}
            </span>
          </div>
        </div>
        <Save job={job} />
      </div>
      <div className="row sub">
        <MapPin />
        <span>{job.location || "See posting"}</span>
      </div>
      <div className="row spread">
        <Tags
          items={[
            ...new Set(
              [
                job.mode,
                job.type,
                job.level !== "Other" && job.level,
                ...job.skills,
              ].filter(Boolean),
            ),
          ].slice(0, 3)}
        />
        {score != null ? (
          <strong className="score">{score}% match</strong>
        ) : (
          <small>{job.cached ? "Cached" : age(job.date)}</small>
        )}
      </div>
    </article>
  );
}
const defaults = {
  type: "",
  level: "",
  mode: "",
  days: "",
  company: "",
  source: "",
};
const filterList = [
  [
    "type",
    "Job type",
    BriefcaseBusiness,
    ["Full-time", "Part-time", "Contract", "Internship"],
  ],
  ["mode", "Work mode", Globe2, ["Remote", "Hybrid", "On-site"]],
  [
    "level",
    "Experience",
    GraduationCap,
    ["Internship", "Entry level", "Mid-level", "Other", "Senior"],
  ],
  [
    "days",
    "Date posted",
    CalendarDays,
    ["Past 24 hours", "Past week", "Past month"],
  ],
] as const;
function Filter({ name, label, icon: Icon, choices, value, set }: any) {
  return (
    <label className={"filter row " + (value ? "filled" : "")}>
      <Icon />
      {value || label}
      <ChevronDown />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(name, e.target.value)}
      >
        <option value="">All {label.toLowerCase()}</option>
        {choices.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}
function Order({ order, setOrder }: any) {
  return (
    <label className="sort row">
      <ArrowDownUp />
      Sort by <strong>{order}</strong>
      <ChevronDown />
      <select
        aria-label="Sort by"
        value={order}
        onChange={(e) => setOrder(e.target.value)}
      >
        {["Recommended", "Newest", "Best match", "Company"].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}
function rank(job) {
  return (
    (job.level === "Entry level" || job.level === "Internship"
      ? 50
      : job.level === "Senior"
        ? -25
        : 0) +
    (/software engineer|product design|data analyst|front.end|back.end/i.test(
      job.title,
    )
      ? 25
      : 0) +
    (/new grad|intern\b/i.test(job.title) ? 6 : 0) +
    (job.title.length < 36 ? 2 : 0) +
    (/software engineer/i.test(job.title) ? 3 : 0) +
    (/new grad/i.test(job.title) ? 2 : 0)
  );
}
export function Jobs({ active }: any) {
  const { data, toast, go, add } = useApp();
  const [feed, setFeed] = useState<any>({ jobs: [] }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [filter, setFilter] = useState(defaults),
    [order, setOrder] = useState("Recommended"),
    [search, setSearch] = useState(["", ""]),
    [query, setQuery] = useState(["", ""]),
    [picked, pick] = useState(""),
    [sources, setSources] = useState(false),
    [more, setMore] = useState(false),
    [limit, setLimit] = useState(15),
    [mobile, setMobile] = useState(false);
  const anchor = useRef(null);
  const [local, setLocal] = useState(false);
  useEffect(() => {
    const refresh = () => {
      if (active && !document.hidden)
        api("community")
          .then((list) =>
            setFeed((old) => ({
              ...old,
              jobs: [
                ...list,
                ...old.jobs.filter((j) => j.source !== "CareerBridge"),
              ],
            })),
          )
          .catch(() => {});
    };
    const id = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, [active]);
  useEffect(() => {
    if (!feed.pending || !active) return;
    const id = setTimeout(() => {
      load();
    }, 5000);
    return () => clearTimeout(id);
  }, [feed, active]);
  async function load(force = false) {
    setLoading(true);
    try {
      const next = await api("jobs" + (force ? "?refresh=1" : ""));
      if (!next.jobs.length)
        throw Error("Feeds are unavailable. Try again or add a job manually.");
      setFeed(next);
      setError("");
      if (force)
        toast(
          next.count +
            " hiring boards · Updated " +
            new Date(next.updated).toLocaleTimeString(),
        );
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 600000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!active) {
      setMobile(false);
      setSources(false);
      setMore(false);
    }
  }, [active]);
  const companies = useMemo(
    () => [...new Set(feed.jobs.map((j) => j.company))].sort(),
    [feed],
  );
  const ranked = useMemo(() => {
    if (!active) return [];
    const cv = skillText(data.cv),
      known = skills(cv),
      terms = keywords(cv);
    return feed.jobs.map((j) => {
      const score =
        j.skills.length && cv.trim()
          ? Math.round(
              (j.skills.filter((s) => known.includes(s)).length /
                j.skills.length) *
                100,
            )
          : null;
      return {
        ...j,
        score,
        weight:
          rank(j) +
          (score || 0) * 0.7 +
          keywords(j.title).filter((w) => terms.includes(w)).length * 4,
      };
    });
  }, [feed, data.cv, active]);
  const jobs = useMemo(() => {
    const [q, l] = query.map((s) => s.toLowerCase().trim());
    const days = { "Past 24 hours": 1, "Past week": 7, "Past month": 30 }[
      filter.days
    ];
    const matches = ranked.filter(
      (j) =>
        (!local || j.source === "CareerBridge") &&
        (!q ||
          q
            .split(/\s+/)
            .every((word) =>
              [j.title, j.company, ...j.skills, j.type, j.level]
                .join(" ")
                .toLowerCase()
                .includes(word),
            )) &&
        (!l || (j.location + " " + j.mode).toLowerCase().includes(l)) &&
        (!days || Date.now() - Date.parse(j.date) <= days * 86400000) &&
        ["type", "mode", "level", "company", "source"].every(
          (k) => !filter[k] || j[k] === filter[k],
        ),
    );
    matches.sort((a, b) =>
      order === "Newest"
        ? Date.parse(b.date) - Date.parse(a.date)
        : order === "Company"
          ? a.company.localeCompare(b.company)
          : order === "Best match"
            ? (b.score ?? -1) - (a.score ?? -1) || b.weight - a.weight
            : b.weight - a.weight || Date.parse(b.date) - Date.parse(a.date),
    );
    // Diversify similarly ranked roles across employers on the first page.
    if (order === "Recommended") {
      const seen = new Set(),
        first = [],
        rest = [];
      for (const j of matches) {
        if (!seen.has(j.company) && j.weight >= matches[0].weight - 12) {
          seen.add(j.company);
          first.push(j);
        } else rest.push(j);
      }
      return [...first, ...rest];
    }
    return matches;
  }, [ranked, query, filter, order, local]);
  const selected = jobs.find((j) => j.id === picked) || jobs[0];
  function reset() {
    pick("");
    setLimit(15);
  }
  function apply(k, v) {
    setFilter((f) => ({ ...f, [k]: v }));
    reset();
  }
  function clear() {
    setLocal(false);
    setFilter(defaults);
    setSearch(["", ""]);
    setQuery(["", ""]);
    reset();
  }
  const filtered =
    local || Object.values(filter).some(Boolean) || query.some(Boolean);
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <h1>
            Find your next role<span>.</span>
          </h1>
          <p>Discover real jobs, match your CV, and practice for interviews.</p>
          <form
            className="search row"
            onSubmit={(e) => {
              e.preventDefault();
              reset();
              setQuery(search);
              if (innerWidth < 750) anchor.current.scrollIntoView();
            }}
          >
            <label>
              <Search />
              <input
                aria-label="Job title, skill or company"
                type="search"
                placeholder="Job title, skill, or company"
                value={search[0]}
                onChange={(e) => setSearch([e.target.value, search[1]])}
              />
            </label>
            <label>
              <MapPin />
              <input
                aria-label="Location"
                type="search"
                placeholder="City, country, or remote"
                value={search[1]}
                onChange={(e) => setSearch([search[0], e.target.value])}
              />
            </label>
            <button className="primary">Search jobs</button>
          </form>
        </div>
      </section>
      <div className="wrap jobs" ref={anchor}>
        <div className="row spread filterbar">
          <div className="row filters">
            {filterList.map(([key, label, icon, choices]) => (
              <Filter
                key={key}
                {...{
                  name: key,
                  label,
                  icon,
                  choices,
                  value: filter[key],
                  set: apply,
                }}
              />
            ))}
            <button
              className={"filter " + (filter.company ? "filled" : "")}
              onClick={() => setMore(true)}
            >
              <SlidersHorizontal />
              {filter.company || "All filters"}
            </button>
            {filtered && (
              <button className="link" onClick={clear}>
                Reset
              </button>
            )}
          </div>
          <div className="row tools">
            <a
              className="linkedin"
              target="_blank"
              rel="noreferrer"
              title="Open this search on LinkedIn"
              href={
                "https://www.linkedin.com/jobs/search/?keywords=" +
                encodeURIComponent(search[0]) +
                "&location=" +
                encodeURIComponent(search[1])
              }
            >
              <b>in</b> LinkedIn <ArrowUpRight />
            </a>
            <button className="plain" onClick={add}>
              <Plus />
              Add job
            </button>
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        {feed.failed?.length > 0 && (
          <p>
            Couldn’t refresh {feed.failed.join(", ")}. Older results are marked
            as cached.
          </p>
        )}
        <div className="quick row">
          <button className={!local && !query[1] ? "on" : ""} onClick={clear}>
            Explore all
          </button>
          <button
            className={!local && query[1] === "Pakistan" ? "on" : ""}
            onClick={() => {
              reset();
              setLocal(false);
              setFilter((f) => ({ ...f, source: "" }));
              setSearch([search[0], "Pakistan"]);
              setQuery([search[0], "Pakistan"]);
            }}
          >
            Pakistan{" "}
            <small>
              {feed.jobs.filter((j) => /pakistan/i.test(j.location)).length}
            </small>
          </button>
          <button
            className={local ? "on" : ""}
            onClick={() => {
              clear();
              setLocal(true);
            }}
          >
            On CareerBridge{" "}
            <small>
              {feed.jobs.filter((j) => j.source === "CareerBridge").length}
            </small>
          </button>
        </div>
        <div className="row buttons sourceBar">
          <label>
            Source
            <select
              aria-label="Job source"
              value={filter.source}
              onChange={(e) => {
                setLocal(false);
                apply("source", e.target.value);
              }}
            >
              <option value="">All sources</option>
              {Array.from(new Set<string>(feed.jobs.map((j) => j.source)))
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <button className="link" onClick={() => setSources(true)}>
            Feed status · {feed.count || 0}
          </button>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={
              "https://pk.indeed.com/jobs?q=" +
              encodeURIComponent(search[0]) +
              "&l=" +
              encodeURIComponent(search[1] || "Pakistan")
            }
          >
            Indeed Pakistan <ArrowUpRight />
          </a>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href="https://www.mustakbil.com/jobs/pakistan"
          >
            Mustakbil <ArrowUpRight />
          </a>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href="https://www.rozee.pk/"
          >
            Rozee <ArrowUpRight />
          </a>
        </div>
        {sources && (
          <Modal title="Job feed status" close={() => setSources(false)}>
            <p>
              Employer boards refresh every ten minutes. JobUstad, Working
              Nomads, Arbeitnow and Jobicy refresh hourly. Remotive refreshes
              every six hours and can delay listings. Verify availability on the
              original posting.
            </p>
            {feed.feeds?.map((f) => (
              <div key={f.label} className="row spread">
                <b>
                  {f.label} · {f.count}
                </b>
                <small>
                  {f.failed ? "Cached · " : ""}
                  {new Date(f.checked).toLocaleString()}
                </small>
              </div>
            ))}
          </Modal>
        )}
        <div className="row spread resultbar">
          <div className="row">
            <h2>
              {loading && !feed.count
                ? "Finding jobs…"
                : jobs.length.toLocaleString() + " jobs"}
            </h2>
            {feed.count > 0 && (
              <button
                className="live"
                title={
                  "Checked " +
                  new Date(feed.updated).toLocaleString() +
                  " · Refresh feeds"
                }
                onClick={() => load(true)}
                disabled={loading}
              >
                <i />
                {loading ? "Updating" : error ? "Previous results" : "Live"}
                <RotateCw className={loading ? "spin" : ""} />
              </button>
            )}
          </div>
          <Order {...{ order, setOrder }} />
        </div>
        {order === "Best match" && !skillText(data.cv).trim() && (
          <p>
            <button className="link" onClick={() => go(2)}>
              Add your CV
            </button>{" "}
            to rank jobs by skill coverage.
          </p>
        )}
        {selected ? (
          <div className="results">
            <div className="list">
              {jobs.slice(0, limit).map((j) => (
                <Listing
                  key={j.id}
                  job={j}
                  score={j.score}
                  current={j.id === selected.id}
                  open={() => {
                    pick(j.id);
                    if (innerWidth <= 820) setMobile(true);
                  }}
                />
              ))}
              {jobs.length > limit && (
                <button
                  className="outline"
                  onClick={() => setLimit(limit + 20)}
                >
                  Show more jobs <ChevronDown />
                </button>
              )}
            </div>
            <div className="desktopDetail">
              <Detail key={selected.id} job={selected} />
            </div>
            {active && mobile && (
              <Modal wide title="Job details" close={() => setMobile(false)}>
                <Detail key={selected.id} job={selected} />
              </Modal>
            )}
          </div>
        ) : loading ? (
          <div className="skeleton" />
        ) : (
          <Empty title="No openings found">
            <p>Try a broader search or check LinkedIn for more listings.</p>
            <div className="row">
              <button className="outline" onClick={clear}>
                Clear filters
              </button>
              <a
                target="_blank"
                rel="noreferrer"
                className="primary"
                href={
                  "https://www.linkedin.com/jobs/search/?keywords=" +
                  encodeURIComponent(query[0]) +
                  "&location=" +
                  encodeURIComponent(query[1])
                }
              >
                LinkedIn <ArrowUpRight />
              </a>
            </div>
          </Empty>
        )}
        <footer>
          Listings from employer boards on Greenhouse, Ashby, Workable and
          Lever. Availability can change.{" "}
          <a
            className="link"
            href={
              "https://www.linkedin.com/jobs/search/?keywords=" +
              encodeURIComponent(query[0]) +
              "&location=" +
              encodeURIComponent(query[1])
            }
            target="_blank"
            rel="noreferrer"
          >
            Search LinkedIn <ExternalLink />
          </a>
        </footer>
      </div>
      {more && (
        <Modal title="All filters" close={() => setMore(false)}>
          <div className="stack">
            {[...filterList, ["company", "Company", Building2, companies]].map(
              ([key, label, icon, choices]: any) => (
                <label key={key}>
                  {label}
                  <select
                    value={filter[key]}
                    onChange={(e) => apply(key, e.target.value)}
                  >
                    <option value="">Any</option>
                    {choices.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              ),
            )}
            <div className="row spread">
              <button className="link" onClick={clear}>
                Reset
              </button>
              <button className="primary" onClick={() => setMore(false)}>
                Show {jobs.length} jobs
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function MyJobs() {
  const {
    data,
    user,
    signin,
    go,
    add,
    change,
    applications,
    reloadApplications,
    toast,
  } = useApp();
  const [tab, setTab] = useState(
      applications.some((a) => a.meeting?.reply === "Pending") ||
        ((applications.length || data.tracked.length) && !data.saved.length)
        ? 1
        : 0,
    ),
    [open, setOpen] = useState<any>(null),
    [stage, setStage] = useState("");
  function update(t, patch) {
    change((d) => ({
      tracked: d.tracked.map((x) =>
        x.job.id === t.job.id ? { ...x, ...patch } : x,
      ),
    }));
  }
  const filtered = data.tracked.filter((t) => !stage || stage === t.stage);
  return (
    <div className="wrap section">
      <div className="row spread">
        <h1>My jobs</h1>
        {user.email && (
          <button className="outline" onClick={() => signin("invites")}>
            <CalendarDays />
            Interviews ({applications.filter((a) => a.meeting).length})
          </button>
        )}
        <button className="primary" onClick={add}>
          <Plus />
          Add job
        </button>
      </div>
      <div className="tabs row">
        <button className={!tab ? "current" : ""} onClick={() => setTab(0)}>
          Saved ({data.saved.length})
        </button>
        <button className={tab ? "current" : ""} onClick={() => setTab(1)}>
          Applications ({data.tracked.length + applications.length})
        </button>
      </div>
      {!tab ? (
        data.saved.length ? (
          <div className="tilegrid">
            {data.saved.map((job) => (
              <Listing
                key={job.id}
                job={job}
                score={match(job, data.cv).score}
                open={() => setOpen(job)}
              />
            ))}
          </div>
        ) : (
          <Empty title="Save your first job" icon={Bookmark}>
            <p>Use the bookmark on any opening to keep it here.</p>
            <button className="primary" onClick={() => go(0)}>
              Explore jobs
            </button>
          </Empty>
        )
      ) : (
        <>
          {applications.length > 0 && (
            <>
              <h3>Submitted through CareerBridge</h3>
              {applications.map((a) => (
                <div className="card panel" key={a.id}>
                  <div className="row spread">
                    <div>
                      <h3>{a.job.title}</h3>
                      <p>{a.job.company}</p>
                    </div>
                    <span className="score">{a.stage}</span>
                  </div>
                  <ApplicationHistory a={a} />
                  <Invitation key={a.meeting?.invite || a.id} a={a} student />
                  <div className="buttons row">
                    <button className="outline" onClick={() => go(3, a.job)}>
                      <Mic />
                      Practice interview
                    </button>
                    {a.stage !== "Withdrawn" && (
                      <button
                        className="plain"
                        onClick={async () => {
                          if (
                            confirm(
                              "Withdraw permanently and remove your submitted CV?",
                            )
                          )
                            try {
                              await api(
                                "applications/" + a.id + "/withdraw",
                                {},
                              );
                              await reloadApplications();
                            } catch (e) {
                              toast(e.message);
                            }
                        }}
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <h3>Personal tracker</h3>
            </>
          )}
          <p>
            Opening an application link adds an interested role here. Set it to
            Applied after submitting on the employer’s site.
          </p>
          <Filter
            name="stage"
            label="Status"
            icon={ListChecks}
            value={stage}
            choices={stages}
            set={(_, v) => setStage(v)}
          />
          {filtered.length ? (
            filtered.map((t) => (
              <article className="card panel tracker" key={t.job.id}>
                <div className="row spread">
                  <div className="row">
                    <Logo company={t.job.company} />
                    <div>
                      <button
                        className="jobtitle"
                        onClick={() => setOpen(t.job)}
                      >
                        {t.job.title}
                      </button>
                      <small>{t.job.company}</small>
                    </div>
                  </div>
                  <button
                    className="icon"
                    aria-label="Remove application"
                    onClick={() => {
                      if (confirm("Remove this application and notes?"))
                        change({
                          tracked: data.tracked.filter((x) => x !== t),
                        });
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
                <div className="pair">
                  <label>
                    Status
                    <select
                      value={t.stage}
                      onChange={(e) => update(t, { stage: e.target.value })}
                    >
                      {stages.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Follow-up date
                    <input
                      type="date"
                      value={t.date}
                      onChange={(e) => update(t, { date: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Notes
                  <textarea
                    placeholder="Contacts, deadlines, next steps…"
                    value={t.notes}
                    maxLength={2000}
                    onChange={(e) => update(t, { notes: e.target.value })}
                  />
                </label>
                <div className="buttons row">
                  <button className="outline" onClick={() => go(2, t.job)}>
                    <FileText />
                    Tailor CV
                  </button>
                  <button className="outline" onClick={() => go(3, t.job)}>
                    <Mic />
                    Practice interview
                  </button>
                </div>
              </article>
            ))
          ) : (
            <Empty title="No applications here yet">
              <button className="primary" onClick={() => go(0)}>
                Explore jobs
              </button>
            </Empty>
          )}
        </>
      )}
      {open && (
        <Modal wide title="Job details" close={() => setOpen(null)}>
          <Detail job={open} />
        </Modal>
      )}
    </div>
  );
}
