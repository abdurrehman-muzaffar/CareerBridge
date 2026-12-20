export const remoteStore = !!process.env.SUPABASE_URL;
if (process.env.VERCEL && !remoteStore)
  throw Error("Database configuration missing");
export async function rpc(operation, args = []) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, CAREERBRIDGE_DB_TOKEN } =
    process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !CAREERBRIDGE_DB_TOKEN)
    throw Error("Database not configured");
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/careerbridge", {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "content-type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(14000),
    body: JSON.stringify({
      operation,
      args,
      credential: CAREERBRIDGE_DB_TOKEN,
    }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (data.message === "Slot unavailable") throw Error("Slot unavailable");
    console.warn("Database operation", operation, response.status, data.code);
    throw Error("Database request failed");
  }
  return response.json();
}
