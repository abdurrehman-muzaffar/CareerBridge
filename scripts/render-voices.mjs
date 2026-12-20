// Rebuild only the shared, non-personalized opening and closing clips with Kokoro.
import { greeting, goodbye, hosts } from "../src/greeting.js";
import { speak } from "../server/inference.mjs";
import { execFileSync } from "node:child_process";
for (const [voice, name] of Object.entries(hosts)) {
  for (const [file, text] of [
    ["welcome", greeting(name)],
    ["close", goodbye],
  ]) {
    const wav = await speak(text, voice);
    execFileSync(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-y",
        "-i",
        "pipe:0",
        "-b:a",
        "80k",
        "public/voices/" + voice + "-" + file + ".mp3",
      ],
      { input: wav },
    );
    console.log(file, voice);
  }
}
