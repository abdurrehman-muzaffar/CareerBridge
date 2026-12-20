// Convert 16 kHz little-endian mono PCM into a WAV in memory.
export async function fastTranscript(
  pcm,
  key,
  request = fetch,
  model = "whisper-large-v3-turbo",
) {
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(16000, 24);
  header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  const form = new FormData();
  form.append(
    "file",
    new Blob([header, pcm], { type: "audio/wav" }),
    "answer.wav",
  );
  form.append("model", model);
  form.append("language", "en");
  const r = await request(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      redirect: "error",
      headers: { Authorization: "Bearer " + key },
      body: form,
      signal: AbortSignal.timeout(9500),
    },
  );
  if (!r.ok) throw Error("Remote transcription unavailable");
  const s = (await r.json()).text?.trim();
  if (!s || s.length > 6000) throw Error("Retry locally");
  return s;
}
