import { existsSync } from "node:fs";
const localFile = "models/coach.gguf";
const localAvailable = () =>
  existsSync(localFile) && process.env.LOCAL_AI !== "off";
let modelPromise,
  waiting = 0,
  queue = Promise.resolve();
async function local(system, prompt, limit) {
  if (!localAvailable() || waiting >= 3) throw Error("Local model unavailable");
  waiting++;
  const run = queue.then(async () => {
    const { getLlama, LlamaChatSession } = await import("./offline/qwen.mjs");
    modelPromise ??= getLlama({ gpu: false, build: "never" }).then((l) =>
      l.loadModel({
        modelPath: localFile,
        defaultContextFlashAttention: false,
      }),
    );
    const model = await modelPromise;
    const ctx = await model.createContext({ contextSize: 4096, threads: 3 });
    try {
      const session = new LlamaChatSession({
        contextSequence: ctx.getSequence(),
        systemPrompt: system,
      });
      return await session.prompt(prompt, {
        temperature: 0.17,
        maxTokens: limit,
        signal: AbortSignal.timeout(100000),
        repeatPenalty: { lastTokens: 70, penalty: 1.12 },
      });
    } finally {
      await ctx.dispose();
    }
  });
  queue = run
    .catch(() => {})
    .finally(() => {
      waiting--;
    });
  return run;
}
const cool = new Map();
export function providers() {
  const env = process.env;
  return [
    {
      id: "Gemini",
      model: env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      key: env.GEMINI_API_KEY,
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    },
    {
      id: "Groq",
      model: env.GROQ_MODEL || "openai/gpt-oss-120b",
      key: env.GROQ_API_KEY,
      url: "https://api.groq.com/openai/v1/chat/completions",
    },
  ].filter((p) => p.key);
}
export const localReady = localAvailable;
export async function generate(
  system,
  prompt,
  {
    limit = 220,
    timeout = 13000,
    json = false,
    accept = () => true,
    remote = false,
    request = fetch,
    chain = providers(),
    fallback = local,
  } = {},
) {
  const skipped = [];
  if (remote)
    for (const { id, key, url, model } of chain) {
      if (cool.get(id) > Date.now()) {
        skipped.push(id);
        continue;
      }
      try {
        const groqOss = id === "Groq" && model.startsWith("openai/gpt-oss-");
        const r = await request(url, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            ...(json ? { response_format: { type: "json_object" } } : {}),
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
            // Groq includes internal processing in the token cap on these models.
            max_tokens: groqOss ? Math.max(768, limit) : limit,
            ...(groqOss
              ? { reasoning_effort: "low", include_reasoning: false }
              : {}),
            temperature: 0.2,
          }),
          signal: AbortSignal.timeout(timeout),
        });
        if (!r.ok) {
          if (r.status === 429)
            cool.set(
              id,
              Date.now() +
                Math.max(60, Number(r.headers.get("retry-after")) || 0) * 1000,
            );
          throw Error("Provider failed");
        }
        const choice = (await r.json()).choices?.[0];
        const text =
          choice?.finish_reason === "length"
            ? null
            : choice?.message?.content?.trim();
        if (text && accept(text))
          return { text, model: id + " · " + model, skipped };
      } catch {}
      skipped.push(id);
    }
  try {
    const text = (await fallback(system, prompt, limit))?.trim();
    if (text && accept(text))
      return { text, model: "Qwen 2.5 · local", skipped };
  } catch {
    skipped.push("Qwen");
  }
  return { text: "", model: "Reference guide", skipped };
}
