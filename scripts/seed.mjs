import { refresh, saveSeed, listings } from "../server/jobs.mjs";
await refresh();
const { count, jobs } = listings();
console.log("Public job sources", count, "postings", jobs.length);
saveSeed();
import { cpSync } from "node:fs";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "dist/vision", {
  recursive: true,
  filter: (path) => !path.includes("mask_tracker"),
});
