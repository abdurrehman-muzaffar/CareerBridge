import {
  env,
  pipeline,
  StyleTextToSpeech2Model,
  AutoTokenizer,
} from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import path from "node:path";
env.localModelPath = path.resolve("models") + "/";
env.allowRemoteModels = false;
const voiceRepo = "onnx-community/Kokoro-82M-v1.0-ONNX";
let speech, asr, embed;
const opts = {
  dtype: "q8",
  device: "cpu",
  session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
};
export async function speak(text, voice = "af_heart") {
  speech ??= Promise.all([
    StyleTextToSpeech2Model.from_pretrained(voiceRepo, opts),
    AutoTokenizer.from_pretrained(voiceRepo),
  ]).then(([model, tokenizer]) => new KokoroTTS(model, tokenizer));
  return (await speech).generate(text, { voice, speed: 1.04 });
}
export async function transcribe(samples) {
  asr ??= pipeline(
    "automatic-speech-recognition",
    "Xenova/whisper-tiny.en",
    opts,
  );
  const result = await (
    await asr
  )(samples, {
    chunk_length_s: 27,
    stride_length_s: 3,
    return_timestamps: false,
  });
  return result.text.trim();
}
export async function similarity(answer, targets) {
  embed ??= pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", opts);
  const [a, ...b] = (
    await (
      await embed
    )([answer, ...targets], { pooling: "mean", normalize: true })
  ).tolist();
  return b.map((row) => row.reduce((n, v, i) => n + v * a[i], 0));
}
