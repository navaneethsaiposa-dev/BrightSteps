import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const locales: Record<string, string> = {
  en: "en-IN", hi: "hi-IN", te: "te-IN", kn: "kn-IN", ta: "ta-IN",
};
const requestHistory = new Map<string, number[]>();
const voiceCache = new Map<string, { voices: Array<{ Locale?: string; ShortName?: string; Gender?: string }>; expiresAt: number }>();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (requestHistory.get(ip) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 25) return true;
  recent.push(now);
  requestHistory.set(ip, recent);
  return false;
}
function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
  })[character] || character);
}
async function getVoices(region: string, key: string) {
  const cached = voiceCache.get(region);
  if (cached && cached.expiresAt > Date.now()) return cached.voices;
  const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
    headers: { "Ocp-Apim-Subscription-Key": key },
  });
  if (!response.ok) throw new Error("Azure Speech could not list available voices for this region.");
  const voices = await response.json();
  if (!Array.isArray(voices)) throw new Error("Azure Speech returned an invalid voice list.");
  voiceCache.set(region, { voices, expiresAt: Date.now() + 30 * 60_000 });
  return voices;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const key = Deno.env.get("AZURE_SPEECH_KEY");
  const region = Deno.env.get("AZURE_SPEECH_REGION");
  if (!key || !region) return json({ error: "Azure Speech is not configured. Add AZURE_SPEECH_KEY and AZURE_SPEECH_REGION to Supabase Edge Function secrets." }, 503);
  if (!/^[a-z0-9-]{2,40}$/i.test(region)) return json({ error: "The Azure Speech region setting is invalid." }, 503);

  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) return json({ error: "Speech limit reached. Please wait one minute and try again." }, 429);

  try {
    const body = await req.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const language = String(body?.language || "");
    const locale = locales[language];
    if (!locale) {
      return json({
        error: language === "sa"
          ? "Cloud speech is not currently available for Sanskrit. Install a Sanskrit device voice to use speech in this language."
          : "Choose a supported BrightSteps speech language.",
      }, 422);
    }
    if (!text || text.length > 1200) return json({ error: "Speech text must contain between 1 and 1,200 characters." }, 400);

    const voices = await getVoices(region, key);
    const matches = voices.filter((voice) => voice.Locale === locale && voice.ShortName);
    if (!matches.length) return json({ error: `Azure Speech has no voice for ${locale} in the configured region.` }, 422);
    const voice = matches.find((item) => item.Gender === "Female") || matches[0];
    const ssml = `<speak version="1.0" xml:lang="${locale}"><voice name="${escapeXml(voice.ShortName || "")}"><prosody rate="-8%">${escapeXml(text)}</prosody></voice></speak>`;

    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "BrightSteps",
      },
      body: ssml,
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      return json({ error: `Azure Speech request failed (${response.status}). ${detail}` }, response.status);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return json({ audioBase64: btoa(binary), contentType: "audio/mpeg", locale, voice: voice.ShortName });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Speech synthesis failed." }, 502);
  }
});
