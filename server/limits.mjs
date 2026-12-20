import { rpc, remoteStore } from "./postgres.mjs";
import { createHash } from "node:crypto";
// Cross-instance budgets protect the free mail and inference allowances.
export async function budgets(req, res, next) {
  if (!remoteStore || req.method !== "POST") return next();
  const mail = req.path === "/code";
  const model = [
    "/coach",
    "/interview/plan",
    "/voice/speak",
    "/voice/listen",
  ].includes(req.path);
  if (!mail && !model) return next();
  const ip = createHash("sha256")
    .update(req.ip || "unknown")
    .digest("hex");
  const scope = mail ? "verification" : req.path;
  const hits = await rpc("quota", [scope + "-" + ip, mail ? 3600 : 600]);
  if (
    hits > (mail ? 6 : 45) ||
    (mail && (await rpc("quota", ["daily-email", 86400])) > 80)
  )
    return res
      .status(429)
      .json({ error: "Free service limit reached. Please try again later." });
  next();
}
