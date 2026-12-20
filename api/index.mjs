import app from "../server/index.mjs";
export default function handler(req, res) {
  const url = new URL(req.url, "https://careerbridge.invalid");
  if (url.pathname === "/api/index" || url.pathname === "/api") {
    const suffix = url.searchParams.get("cbPath");
    if (suffix && /^[a-zA-Z0-9_.\/-]+$/.test(suffix)) {
      url.searchParams.delete("cbPath");
      req.url = "/api/" + suffix + url.search;
    }
  }
  return app(req, res);
}
