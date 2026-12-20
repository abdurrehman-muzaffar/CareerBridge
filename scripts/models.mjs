import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import checksums from "./model-checksums.json" with { type: "json" };
const hash = (b) => createHash("sha256").update(b).digest("hex");
for (const [key, expected] of Object.entries(checksums)) {
  const [owner, repo, ...segments] = key.split("/");
  const dest = path.join("models", key);
  const valid = await fs
    .readFile(dest)
    .then((bytes) => hash(bytes) === expected)
    .catch(() => false);
  if (valid) continue;
  await fs.mkdir(path.dirname(dest), { recursive: true });
  console.log("Downloading", key);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const url =
        "https://huggingface.co/" +
        owner +
        "/" +
        repo +
        "/resolve/main/" +
        segments.join("/");
      const res = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!res.ok) throw Error("HTTP " + res.status);
      const data = Buffer.from(await res.arrayBuffer());
      if (hash(data) !== expected)
        throw Error("Model integrity check failed for " + key);
      await fs.writeFile(dest + ".part", data);
      await fs.rename(dest + ".part", dest);
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      console.warn(error.message);
    }
  }
}
console.log("Voice and language models verified.");
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
async function validCoach(file) {
  const value = createHash("sha256");
  try {
    for await (const part of createReadStream(file)) value.update(part);
  } catch {
    return false;
  }
  return (
    value.digest("hex") ===
    "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e"
  );
}
if (
  process.env.LOCAL_AI !== "off" &&
  !(await validCoach("models/coach.gguf"))
) {
  const partial = "models/coach.gguf.part";
  for (let trial = 0; trial < 3; trial++) {
    try {
      console.log(
        "Downloading Qwen 2.5 1.5B Instruct for local coaching (about 1 GB)",
      );
      const result = await fetch(
        "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
        { signal: AbortSignal.timeout(900000) },
      );
      if (!result.ok) throw Error("HTTP " + result.status);
      await pipeline(result.body, createWriteStream(partial));
      if (!(await validCoach(partial))) throw Error("Invalid model checksum");
      await fs.rename(partial, "models/coach.gguf");
      break;
    } catch (e) {
      await fs.rm(partial, { force: true });
      if (trial === 2) {
        await fs.rm("models/coach.gguf", { force: true });
        console.warn(
          "Could not install Qwen. Reference guides remain available. Retry with npm run models.",
          e.message,
        );
      }
    }
  }
}
