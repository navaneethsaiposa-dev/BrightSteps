import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedLanguages = new Set(["te", "kn", "ta", "hi", "sa", "en"]);
const recentRequests = new Map<string, number[]>();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (recentRequests.get(key) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 20) return true;
  recent.push(now);
  recentRequests.set(key, recent);
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("GOOGLE_CLOUD_API_KEY");
  if (!apiKey) return json({ error: "Google Translation is not configured. Add GOOGLE_CLOUD_API_KEY to Supabase Edge Function secrets." }, 503);

  const clientKey = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(clientKey)) return json({ error: "Translation limit reached. Please wait one minute and try again." }, 429);

  try {
    const body = await req.json();
    const target = String(body?.target || "");
    const texts = body?.texts;
    if (!allowedLanguages.has(target)) return json({ error: "Choose a supported BrightSteps language." }, 400);
    if (!Array.isArray(texts) || texts.length < 1 || texts.length > 80) return json({ error: "Send between 1 and 80 text items per request." }, 400);
    if (texts.some((item: unknown) => typeof item !== "string" || item.length > 1200)) return json({ error: "Each text item must contain at most 1,200 characters." }, 400);
    const totalCharacters = texts.reduce((sum: number, item: string) => sum + item.length, 0);
    if (totalCharacters > 8000) return json({ error: "The translation request is too large." }, 413);
    if (target === "en") return json({ translations: texts });

    const response = await fetch("https://translation.googleapis.com/language/translate/v2", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ q: texts, source: "en", target, format: "text" }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return json({ error: String(result?.error?.message || "Google Translation request failed.").slice(0, 400) }, response.status);
    const translations = result?.data?.translations?.map((item: { translatedText?: string }) => item.translatedText || "");
    if (!Array.isArray(translations) || translations.length !== texts.length) return json({ error: "Google returned an incomplete translation." }, 502);
    return json({ translations });
  } catch {
    return json({ error: "Could not translate this content. Please try again." }, 500);
  }
});