import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let speech;
let cooldown = 0;
function backup(text, voice) {
  if (!speech) {
    speech = require("mespeak");
    speech.loadConfig(require("mespeak/src/mespeak_config.json"));
    speech.loadVoice(require("mespeak/voices/en/en-us.json"));
  }
  return Buffer.from(
    speech.speak(text.replace(/[<>\[\]]/g, " "), {
      rawdata: "buffer",
      speed: 155,
      pitch: voice === "am_michael" ? 38 : 54,
      variant: voice === "am_michael" ? "m3" : "f3",
    }),
  );
}
export function wave(samples, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF");
  h.writeUInt32LE(samples.length + 36, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(samples.length, 40);
  return Buffer.concat([h, samples]);
}
export async function hostedSpeech(text, voice, remote = true) {
  const key = process.env.GEMINI_API_KEY;
  const name = { af_heart: "Kore", am_michael: "Charon", bf_emma: "Aoede" }[
    voice
  ];
  if (
    remote &&
    key &&
    process.env.AI_LOCAL_ONLY !== "1" &&
    Date.now() >= cooldown
  ) {
    try {
      const r = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
        {
          method: "POST",
          headers: {
            "x-goog-api-key": key,
            "content-type": "application/json",
          },
          redirect: "error",
          signal: AbortSignal.timeout(10500),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text:
                      "Speak the following interview question verbatim in a natural, conversational tone. Do not answer it.\n" +
                      text,
                  },
                ],
              },
            ],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: name } },
              },
            },
          }),
        },
      );
      if (r.status === 429) cooldown = Date.now() + 90000;
      if (r.ok) {
        const data = (await r.json()).candidates?.[0]?.content?.parts?.[0]
          ?.inlineData?.data;
        if (data && data.length < 5100000)
          return { audio: wave(Buffer.from(data, "base64")), engine: "Gemini" };
      }
    } catch {}
  }
  return { audio: backup(text, voice), engine: "eSpeak" };
}
