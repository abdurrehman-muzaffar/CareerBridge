import React, { createContext, useContext, useEffect, useRef } from "react";
import {
  X,
  Bookmark,
  MapPin,
  BriefcaseBusiness,
  Clock3,
  GraduationCap,
  Building2,
  Globe2,
} from "lucide-react";
export const AppContext = createContext<any>({});
export const useApp = () => useContext(AppContext);
export async function api(
  path: string,
  body?: any,
  method?: string,
  binary = false,
) {
  const raw = body instanceof FormData || body instanceof ArrayBuffer;
  const r = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "X-CareerBridge": "1",
      ...(body instanceof ArrayBuffer
        ? { "Content-Type": "application/octet-stream" }
        : !raw && body
          ? { "Content-Type": "application/json" }
          : {}),
    },
    body: raw ? body : JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "Request failed. Please try again.",
    );
  return binary ? r.blob() : r.json();
}
export function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
export function Modal({ title, close, children, wide = false }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialogBody">
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
const brands = {
  Stripe: ["#6659ff", "s"],
  Notion: ["#fff", "N"],
  Discord: ["#5865f2", "D"],
  Motive: ["#1b2427", "M"],
  Careem: ["#00d965", "C"],
  Duolingo: ["#59c708", "d"],
  Canonical: ["#dd4917", "C"],
  Databricks: ["#fff", "D"],
  Cloudflare: ["#ff9412", "C"],
};
export function Logo({ company }: any) {
  const [bg, letter] = brands[company] || ["#fff", company?.[0] || ""];
  const figma = (
    <svg width="62%" height="72%" viewBox="0 0 32 46">
      <path fill="#f24e1e" d="M16 0H8a8 8 0 000 16h8Z" />
      <path fill="#ff7262" d="M16 0h8a8 8 0 010 16h-8Z" />
      <path fill="#a259ff" d="M16 16H8a8 8 0 000 16h8Z" />
      <circle cx="24" cy="24" r="8" fill="#1abcfe" />
      <path fill="#0acf83" d="M16 32H8a8 8 0 108 8Z" />
    </svg>
  );
  return (
    <span
      aria-hidden
      className={"logo " + company}
      style={{
        background: company === "Figma" ? "#1c1b1d" : bg,
        color: bg === "#fff" ? "#1a1d26" : "white",
      }}
    >
      {company === "Databricks" ? (
        <svg
          viewBox="0 0 32 32"
          stroke="#ff3621"
          fill="none"
          strokeWidth="2.2"
          strokeLinejoin="round"
        >
          <path d="M2 9L16 2l14 7-14 7L2 9Zm0 5v3l14 7 14-7v-3l-14 7-14-7Zm0 7v2l14 7 14-7v-2" />
        </svg>
      ) : company === "Figma" ? (
        figma
      ) : company === "GitLab" ? (
        <svg viewBox="0 0 32 32" width="74%">
          <path d="M1 19L6 2l4 11h12l4-11 5 17-15 12Z" fill="#fc6d26" />
          <path d="M10 13h12l-6 18Z" fill="#e24329" />
        </svg>
      ) : company === "Airbnb" ? (
        <svg width="72%" viewBox="0 0 40 40">
          <path
            d="M20 29C-5 5 45 5 20 29S5 17 14 6Q20-3 26 6C35 17 45 53 20 29Z"
            stroke="#ff4860"
            strokeWidth="3"
            fill="none"
          />
        </svg>
      ) : company === "Notion" ? (
        <b>N</b>
      ) : (
        letter || <Building2 />
      )}
    </span>
  );
}
export function age(date) {
  if (!date) return "";
  const days = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(date)) / 86400000),
  );
  return days > 0 ? days + "d ago" : "Today";
}
export function Save({ job }: any) {
  const { data, toggle } = useApp(),
    on = data.saved.some((j) => j.id === job.id);
  return (
    <button
      className={"icon save " + (on ? "active" : "")}
      onClick={(e) => {
        e.stopPropagation();
        toggle(job);
      }}
      aria-label={on ? "Unsave job" : "Save job"}
      title={on ? "Unsave job" : "Save job"}
    >
      <Bookmark fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function JobMeta({ job }: any) {
  return (
    <div className="metadata row">
      <span>
        <MapPin />
        {job.location || "See posting"}
      </span>
      {job.mode && (
        <span>
          <Globe2 />
          {job.mode}
        </span>
      )}
      {job.type && (
        <span>
          <BriefcaseBusiness />
          {job.type}
        </span>
      )}
      {job.level !== "Other" && job.level !== job.type && (
        <span>
          <GraduationCap />
          {job.level}
        </span>
      )}
      {job.date && (
        <span>
          <Clock3 />
          {age(job.date)}
        </span>
      )}
    </div>
  );
}
export function Empty({
  icon: Icon = BriefcaseBusiness,
  title,
  children,
}: any) {
  return (
    <div className="card empty">
      <Icon size={32} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Ring({ score }: any) {
  return (
    <div
      className="ring"
      style={{
        background: "conic-gradient(var(--accent) " + score + "%,#eeedea 0)",
      }}
    >
      <strong>{score}%</strong>
    </div>
  );
}
