import { speak, transcribe, similarity } from "../server/inference.mjs";
import assert from "node:assert/strict";
const text =
  "Tell me about a software project you built with your team. What was your biggest challenge?";
const wav = await speak(text);
const audio = new Float32Array(
  wav.buffer,
  wav.byteOffset + 44,
  (wav.byteLength - 44) / 4,
);
const data = Float32Array.from(
  { length: Math.floor(audio.length / 1.5) },
  (_, i) => audio[Math.floor(i * 1.5)],
);
const result = await transcribe(data);
console.log(result);
assert.match(result, /software project/i);
const scores = await similarity(result, [text, "Making a pizza in Italy"]);
assert.ok(scores[0] > scores[1]);
console.log("Speech, transcription, and semantic comparison passed.");
