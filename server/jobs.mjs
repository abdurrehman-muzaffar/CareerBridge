import { gzipSync, gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";
const lever = {
  educative: "Educative",
  palantir: "Palantir",
  zoox: "Zoox",
  finix: "Finix",
  shyftlabs: "ShyftLabs",
  trendyol: "Trendyol",
  coupa: "Coupa",
  saviynt: "Saviynt",
};
export function readBulletins(xml) {
  if (xml.length > 2500000 || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("Invalid feed");
  const rss = new XMLParser({
    processEntities: false,
    parseTagValue: false,
    isArray: (k) => k === "item",
  }).parse(xml);
  return rss?.rss?.channel?.item;
}
import { convert } from "html-to-text";
import * as he from "he";
import { skills } from "../src/domain.js";
const pakistan = {
  LouisDreyfusCompany: "Louis Dreyfus Company",
  Expeditors: "Expeditors",
  SikaAG: "Sika",
  JobsForHumanity: "Jobs for Humanity",
  DeliveryHero: "Delivery Hero",
  NielsenIQ: "NielsenIQ",
  AccorHotel: "Accor",
  SyngentaGroup: "Syngenta Group",
  AveryDennison: "Avery Dennison",
};
const aggregators = {
  jobustad: "JobUstad",
  nomads: "Working Nomads",
  arbeitnow: "Arbeitnow",
  jobicy: "Jobicy",
  remotive: "Remotive",
};
const workable = {
  jeeny: "Jeeny",
  creativechaos: "Creative Chaos",
  inbox: "Inbox Business Technologies",
  cequens: "CEQUENS",
};
const boards = {
  ...workable,
  ...pakistan,
  ...aggregators,
  deliveroo: "Deliveroo",
  monzo: "Monzo",
  turing: "Turing",
  ...lever,
  payoneer: "Payoneer",
  elastic: "Elastic",
  grafanalabs: "Grafana Labs",
  mozilla: "Mozilla",
  wikimedia: "Wikimedia Foundation",
  dropbox: "Dropbox",
  okta: "Okta",
  contentful: "Contentful",
  linear: "Linear",
  binance: "Binance",
  adyen: "Adyen",
  twilio: "Twilio",
  reddit: "Reddit",
  mongodb: "MongoDB",
  stripe: "Stripe",
  figma: "Figma",
  notion: "Notion",
  gomotive: "Motive",
  careem: "Careem",
  gitlab: "GitLab",
  canonical: "Canonical",
  airbnb: "Airbnb",
  duolingo: "Duolingo",
  discord: "Discord",
  cloudflare: "Cloudflare",
  databricks: "Databricks",
};
const cache = new Map();
let pending,
  attempt = 0,
  failed = [];
const plain = (content) =>
  convert(he.decode(content), {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  }).replace(/\n{3,}/g, "\n\n");
export function normalize(key, j) {
  if (pakistan[key] || aggregators[key]) {
    let id,
      title,
      company,
      url,
      location,
      content,
      date,
      remote,
      type,
      pay,
      expires;
    if (pakistan[key]) {
      if (
        j.active === false ||
        j.visibility !== "PUBLIC" ||
        j.location?.country?.toLowerCase() !== "pk"
      )
        return;
      id = j.id;
      title = j.name;
      company = pakistan[key];
      url = j.postingUrl;
      const sections = j.jobAd?.sections || {};
      content = [
        "jobDescription",
        "qualifications",
        "companyDescription",
        "additionalInformation",
      ]
        .map((k) => sections[k]?.text)
        .filter(Boolean)
        .join("<br>");
      // Some public postings supply only title, date and a canonical link.
      // Do not invent requirements or feed a placeholder into interview retrieval.
      if (!content && j.active !== true) return;
      if (
        key === "DeliveryHero" &&
        /foodpanda/i.test(sections.companyDescription?.text || "")
      )
        company = "foodpanda · Delivery Hero";
      location = [j.location.city?.replace(/,+$/, ""), "Pakistan"]
        .filter(Boolean)
        .join(", ");
      date = j.releasedDate;
      remote = j.location.remote;
      type = j.typeOfEmployment?.label;
    } else if (key === "jobustad") {
      url = j.link;
      id = new URL(url).pathname.split("/").filter(Boolean).pop();
      if (
        !/^[a-z0-9-]+$/i.test(id) ||
        Date.parse(j.pubDate) < Date.now() - 30 * 864e5
      )
        return;
      title = j.title;
      company = "JobUstad · Vacancy notice";
      date = j.pubDate;
      location = [
        title.match(
          /\b(?:Lahore|Karachi|Islamabad|Peshawar|Punjab|Sindh|Multan|Quetta|Faisalabad|Rawalpindi|Hyderabad|KPK|Balochistan|AJK)\b/i,
        )?.[0],
        "Pakistan",
      ]
        .filter(Boolean)
        .join(", ");
      content = j.description
        ?.replace(/<a\b[\s\S]*?<\/a>/gi, " ")
        .slice(0, 850);
    } else if (key === "nomads") {
      url = j.url;
      id = url.match(/\/go\/(\d+)/)?.[1];
      company = j.company_name;
      date = j.pub_date;
      location = j.location;
      content = j.description;
      remote = true;
      title = j.title;
    } else if (key === "arbeitnow") {
      id = j.slug;
      title = j.title;
      company = j.company_name;
      url = j.url;
      location = j.location || "Location not listed";
      content = j.description;
      date = new Date(j.created_at * 1000).toISOString();
      remote = j.remote;
    } else if (key === "jobicy") {
      id = j.id;
      title = j.jobTitle;
      company = j.companyName;
      url = j.url;
      location = j.jobGeo;
      content = j.jobDescription || j.jobExcerpt;
      date = j.pubDate;
      remote = true;
      type = j.jobType?.[0];
      expires = j.expiryDate;
    } else {
      id = j.id;
      title = j.title;
      company = j.company_name;
      url = j.url;
      location = j.candidate_required_location;
      content = j.description;
      date = j.publication_date + "Z";
      remote = true;
      type = j.job_type?.replaceAll("_", " ");
      pay = j.salary;
    }
    const host = pakistan[key]
      ? "jobs.smartrecruiters.com"
      : {
          jobustad: "www.jobustad.com",
          nomads: "www.workingnomads.com",
          arbeitnow: "www.arbeitnow.com",
          jobicy: "jobicy.com",
          remotive: "remotive.com",
        }[key];
    if (
      !id ||
      !title ||
      (!content && !pakistan[key]) ||
      !company ||
      !url ||
      new URL(url).hostname !== host ||
      !Number.isFinite(Date.parse(date))
    )
      return;
    const base = normalize("base", {
      id,
      title,
      absolute_url: url,
      location: { name: location || "Remote" },
      content,
      first_published: date,
      isRemote: remote,
      application_deadline: expires,
    });
    if (!base) return;
    const kind = ["Full-time", "Part-time", "Contract", "Internship"].find(
      (k) => k.toLowerCase() === type?.toLowerCase(),
    );
    return {
      ...base,
      id: key + "-" + id,
      company: he.decode(company),
      mode: j.location?.hybrid ? "Hybrid" : base.mode,
      type: kind || base.type,
      pay,
      expires,
      source: aggregators[key] || "SmartRecruiters",
    };
  }
  if (workable[key]) {
    const city = [j.city, j.country].filter(Boolean).join(", ");
    const result = normalize("base", {
      title: j.title,
      id: j.shortcode,
      location: { name: city },
      absolute_url: j.url,
      first_published: j.published_on,
      content: j.description || "",
      isRemote: j.telecommuting,
    });
    if (!result) return;
    return {
      ...result,
      id: key + "-" + j.shortcode,
      source: "Workable",
      company: boards[key],
      type: j.employment_type || result.type,
      level:
        result.level === "Other" && /entry|associate/i.test(j.experience)
          ? "Entry level"
          : result.level,
    };
  }
  if (lever[key]) {
    const result = normalize("base", {
      title: j.text,
      id: j.id,
      location: {
        name: [
          j.categories?.location,
          j.country === "PK" ? "Pakistan" : j.country,
        ]
          .filter(Boolean)
          .join(", "),
      },
      absolute_url: j.hostedUrl,
      first_published: new Date(j.createdAt).toISOString(),
      content: [
        j.description,
        ...(j.lists || []).map((x) => "<h3>" + x.text + "</h3>" + x.content),
        j.additional,
      ].join(" "),
      isRemote: j.workplaceType === "remote",
    });
    if (!result) return;
    return {
      ...result,
      id: key + "-" + j.id,
      source: "Lever",
      company: boards[key],
      type: j.categories?.commitment || result.type,
    };
  }
  const ash = ["notion", "linear"].includes(key),
    company = boards[key];
  const title = he.decode(j.title).trim(),
    location = ash
      ? [j.location, ...(j.secondaryLocations || []).map((x) => x.location)]
          .filter(Boolean)
          .join(" · ")
      : j.location.name;
  const url = ash ? j.jobUrl : j.absolute_url;
  if (
    !url?.startsWith("https://") ||
    j.isListed === false ||
    Date.parse(j.application_deadline) < Date.now()
  )
    return;
  const description = (ash ? j.descriptionPlain : plain(j.content)).trim();
  const date = ash ? j.publishedAt : j.first_published;
  const level = /\b(intern(ship)?|co-op|apprentice)\b/i.test(title)
    ? "Internship"
    : /\b(junior|graduate|entry|new grad|early career|associate|engineer I)\b/i.test(
          title,
        )
      ? "Entry level"
      : /\b(sr\.?|senior|lead|head|manager|director|principal|staff|vp)\b/i.test(
            title,
          )
        ? "Senior"
        : "Other";
  const mode = /hybrid/i.test(location + title)
    ? "Hybrid"
    : j.isRemote ||
        /remote|home based|distributed,|work from home/i.test(location + title)
      ? "Remote"
      : ash
        ? j.workplaceType === "Hybrid"
          ? "Hybrid"
          : "On-site"
        : /\bon[- ]site\b/i.test(location + title)
          ? "On-site"
          : "";
  const type =
    level === "Internship"
      ? "Internship"
      : /contract|temporary/i.test(title) || j.employmentType === "Contract"
        ? "Contract"
        : /part.time/i.test(title) || j.employmentType === "PartTime"
          ? "Part-time"
          : j.employmentType === "FullTime" ||
              /full[- ]time (role|position|job|employment)/i.test(description)
            ? "Full-time"
            : "";
  const requirements = description
    .split(
      /(?:what (?:you.ll bring|we.re looking for|we look for)|qualifications|requirements|who you are|we.d love to hear from you if)/i,
    )[1]
    ?.split(/(?:benefits|compensation|equal opportunity|working at)/i)[0];
  const topics = skills(
    title + " " + (requirements || description.slice(0, 4200)),
  );
  const tags = topics.length
    ? topics
    : skills(title + " " + description.slice(0, 4200));
  return {
    id: key + "-" + j.id,
    title,
    company,
    location,
    url,
    source: ash ? "Ashby" : "Greenhouse",
    date,
    level,
    mode,
    type,
    skills: tags,
    description,
  };
}
const seedPath = "server/boards.json.gz";
export function saveSeed() {
  writeFileSync(seedPath, gzipSync(JSON.stringify([...cache])));
}
if (process.env.VERCEL) {
  try {
    for (const [key, value] of JSON.parse(
      gunzipSync(readFileSync(seedPath)).toString(),
    )) {
      if (Date.now() - value.time < 86400000) cache.set(key, value);
    }
    attempt = Math.max(0, ...[...cache.values()].map((v) => v.time));
  } catch {}
}
export async function loadBoard(id) {
  const key = id.split("-")[0];
  if (Object.hasOwn(boards, key) && !cache.has(key))
    await update(key).catch(() => {});
}
async function update(key) {
  const interval = {
    jobustad: 3600000,
    nomads: 3600000,
    remotive: 21600000,
    jobicy: 3600000,
    arbeitnow: 3600000,
  }[key];
  const prev = cache.get(key);
  if (interval && prev && Date.now() - prev.time < interval) return;
  const endpoint = {
    jobustad: "https://www.jobustad.com/feed/",
    nomads: "https://www.workingnomads.com/api/exposed_jobs/",
    arbeitnow: "https://www.arbeitnow.com/api/job-board-api",
    jobicy: "https://jobicy.com/api/v2/remote-jobs?count=50",
    remotive: "https://remotive.com/api/remote-jobs?limit=100",
  };
  const smart =
    "https://api.smartrecruiters.com/v1/companies/" + key + "/postings";
  const url = pakistan[key]
    ? smart + "?country=pk&limit=50"
    : aggregators[key]
      ? endpoint[key]
      : workable[key]
        ? "https://apply.workable.com/api/v1/widget/accounts/" +
          (key === "inbox" ? "inbox-business-technologies" : key) +
          "?details=true"
        : lever[key]
          ? "https://api.lever.co/v0/postings/" + key + "?mode=json"
          : ["notion", "linear"].includes(key)
            ? "https://api.ashbyhq.com/posting-api/job-board/" + key
            : "https://boards-api.greenhouse.io/v1/boards/" +
              key +
              "/jobs?content=true";
  const r = await fetch(url, {
    signal: AbortSignal.timeout(process.env.VERCEL ? 12000 : 30000),
  });
  if (!r.ok) throw Error(String(r.status));
  const response =
    key === "jobustad" ? readBulletins(await r.text()) : await r.json();
  const jobs = Array.isArray(response)
    ? response
    : response.jobs || response.data || response.content;
  if (!Array.isArray(jobs)) throw Error("Unexpected format");
  const data = [];
  if (pakistan[key]) {
    const previous = new Map((prev?.data || []).map((j) => [j.id, j]));
    const queue = jobs.filter(
      (j) => /^\d+$/.test(j.id) && j.visibility === "PUBLIC",
    );
    await Promise.all(
      Array.from({ length: 2 }, async () => {
        while (queue.length) {
          const j = queue.shift(),
            old = previous.get(key + "-" + j.id);
          if (
            old &&
            old.date === j.releasedDate &&
            Date.now() - old.checkedAt < 3600000
          ) {
            data.push(old);
            continue;
          }
          try {
            const r = await fetch(smart + "/" + j.id, {
              signal: AbortSignal.timeout(process.env.VERCEL ? 5000 : 15000),
            });
            if ([404, 410].includes(r.status)) continue;
            if (!r.ok) throw Error();
            const item = normalize(key, await r.json());
            if (item) data.push({ ...item, checkedAt: Date.now() });
          } catch {
            if (old && Date.now() - old.checkedAt < 86400000)
              data.push({ ...old, cached: true });
          }
        }
      }),
    );
  } else
    for (const j of jobs) {
      try {
        const item = normalize(key, j);
        if (item) data.push(item);
      } catch {}
      if (data.length % 30 === 0)
        await new Promise((resolve) => setImmediate(resolve));
    }
  if (jobs.length && !data.length) throw Error("No usable records");
  cache.set(key, { key, data, time: Date.now() });
}
export function refresh(force = false) {
  if (pending) return pending;
  if (Date.now() - attempt < (force ? 30000 : 600000)) return;
  attempt = Date.now();
  pending = (async () => {
    const queue = [
        "stripe",
        "figma",
        "notion",
        "creativechaos",
        ...Object.keys(boards).filter(
          (k) => !["stripe", "figma", "notion", "creativechaos"].includes(k),
        ),
      ],
      errors = [];
    await Promise.all(
      Array.from({ length: process.env.VERCEL ? 8 : 4 }, async () => {
        while (queue.length) {
          const key = queue.shift();
          try {
            await update(key);
          } catch (e) {
            errors.push(boards[key]);
            console.warn("Feed unavailable", key, e.message);
          }
        }
      }),
    );
    failed = errors;
    pending = null;
  })();
  return pending;
}
export function listings() {
  const sources = [...cache.values()].filter(
    (s) => Date.now() - s.time < 86400000,
  );
  const seen = new Set();
  return {
    jobs: sources.flatMap((s) =>
      s.data
        .filter((j) => {
          if (Date.parse(j.expires) < Date.now() || seen.has(j.url))
            return false;
          seen.add(j.url);
          return true;
        })
        .map(({ description, checkedAt, ...j }) => ({
          ...j,
          cached: j.cached || failed.includes(boards[s.key]),
        })),
    ),
    feeds: sources.map((s) => ({
      label: boards[s.key],
      checked: s.time,
      count: s.data.length,
      failed: failed.includes(boards[s.key]),
    })),
    failed,
    count: sources.length,
    updated: Math.max(0, ...sources.map((s) => s.time)),
    pending: !!pending,
  };
}
export function detail(id) {
  return cache.get(id.split("-")[0])?.data.find((j) => j.id === id);
}
