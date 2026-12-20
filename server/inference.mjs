import { fork } from "node:child_process";
import fs from "node:fs";
// The native CPU inference calls block their calling thread. Keep the HTTP event
// loop free for job searches, saves, health checks and other sessions.
export const available = [
  "onnx-community/Kokoro-82M-v1.0-ONNX/onnx/model_quantized.onnx",
  "Xenova/whisper-tiny.en/generation_config.json",
].every((file) => fs.existsSync("models/" + file));
function channel() {
  let worker,
    seq = 0;
  const pending = new Map();
  function request(op, args) {
    if (pending.size >= 8) return Promise.reject(Error("Model queue full"));
    if (!worker) {
      worker = fork(new URL(import.meta.url), ["--inference-child"], {
        execArgv: [],
        serialization: "advanced",
      });
      worker.on("message", ({ id, value, error }) => {
        const item = pending.get(id);
        if (item) {
          pending.delete(id);
          if (error) item.reject(Error(error));
          else item.resolve(value);
        }
        if (!pending.size) {
          worker.channel?.unref();
          worker.unref();
        }
      });
      worker.on("error", (err) =>
        console.warn("Inference worker:", err.message),
      );
      worker.on("exit", () => {
        for (const item of pending.values())
          item.reject(Error("Model process stopped"));
        pending.clear();
        worker = null;
      });
    }
    worker.ref();
    worker.channel?.ref();
    return new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      worker.send({ op, args, id });
    });
  }
  return request;
}
// Background synthesis must not hold up recognition or feedback.
const synth = channel(),
  request = channel();
export const speak = (...args) => synth("speak", args);
export const transcribe = (...args) => request("transcribe", args);
export const similarity = (...args) =>
  fs.existsSync("models/Xenova/all-MiniLM-L6-v2")
    ? request("similarity", args)
    : Promise.reject(Error("Use lexical retrieval"));
if (process.send && process.argv[2] === "--inference-child") {
  process.on("disconnect", () => process.exit(0));
  const models = await import("./offline/intelligence.mjs");
  let queue = Promise.resolve();
  process.on("message", ({ op, args, id }) => {
    queue = queue.then(async () => {
      try {
        const result = await models[op](...args);
        const value = op === "speak" ? new Uint8Array(result.toWav()) : result;
        process.send({ value, id });
      } catch (err) {
        process.send({ error: err.message, id });
      }
    });
  });
}
