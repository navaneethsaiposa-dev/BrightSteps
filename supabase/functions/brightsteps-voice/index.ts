import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function readDefaultKey(envName: string): string | undefined {
  const raw = Deno.env.get(envName);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.default || Object.values(parsed || {})[0] as string | undefined;
  } catch {
    return raw;
  }
}

function providerError(payload: any): string {
  const detail = payload?.detail;
  if (typeof detail === "string") return detail;
  if (detail?.message) return String(detail.message);
  if (detail?.status) return String(detail.status);
  return payload?.message || "ElevenLabs request failed. Check the sample, API key permissions, and account quota.";
}

async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign in is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || readDefaultKey("SUPABASE_PUBLISHABLE_KEYS");
  const secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("ELEVENLABS_API_KEY");
  if (!supabaseUrl || !publishableKey) return json({ error: "Supabase authentication is not configured." }, 503);
  if (!secretKey) { return json({ error: "Supabase server-side secret key is not configured." }, 503); }
  if (!apiKey) return json({ error: "ElevenLabs is not connected. Add ELEVENLABS_API_KEY to Supabase Edge Function secrets." }, 503);

  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const body = await req.formData();
    const action = String(body.get("action") || "");
    const consent = body.get("voiceOwnerConsent") === "true";

    if (action === "clone") {
      if (!consent) return json({ error: "The adult voice owner must explicitly authorize this upload and clone." }, 403);
      const file = body.get("audio");
      const voiceName = String(body.get("voiceName") || "").trim();
      if (!(file instanceof File) || !file.type.startsWith("audio/")) return json({ error: "Upload a supported audio recording." }, 400);
      if (!voiceName || voiceName.length > 60) return json({ error: "Enter a voice name (maximum 60 characters)." }, 400);
      if (file.size === 0 || file.size > 5 * 1024 * 1024) return json({ error: "The audio sample must be between 1 byte and 5 MB." }, 413);

      const providerForm = new FormData();
      providerForm.append("name", voiceName);
      providerForm.append("description", "BrightSteps personal learning voice; created with adult voice-owner authorization.");
      providerForm.append("files[]", file, file.name || "voice-sample");
      const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {
        method: "POST",
        headers: { "xi-api-key": apiKey },
        body: providerForm,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return json({ error: providerError(result) }, response.status);
      const voiceId = String(result.voice_id || "");
      if (!voiceId) return json({ error: "ElevenLabs did not return a voice ID." }, 502);

      const { error: saveError } = await admin.from("brightsteps_voice_clones").insert({
        voice_id: voiceId,
        user_id: user.id,
        voice_name: voiceName,
        voice_owner_consent_at: new Date().toISOString(),
      });
      if (saveError) {
        await fetch(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(voiceId)}`, {
          method: "DELETE", headers: { "xi-api-key": apiKey },
        }).catch(() => undefined);
        return json({ error: "The clone was created but could not be saved to your BrightSteps account. Please retry." }, 500);
      }
      return json({ voiceId, name: voiceName, requiresVerification: Boolean(result.requires_verification) });
    }

    const voiceId = String(body.get("voiceId") || "").trim();
    if (!voiceId || !/^[a-zA-Z0-9_-]{5,100}$/.test(voiceId)) return json({ error: "A valid saved voice is required." }, 400);
    const { data: ownedVoice, error: lookupError } = await admin.from("brightsteps_voice_clones")
      .select("voice_id").eq("voice_id", voiceId).eq("user_id", user.id).maybeSingle();
    if (lookupError) return json({ error: "Could not verify ownership of this voice." }, 500);
    if (!ownedVoice) return json({ error: "This voice does not belong to your BrightSteps account." }, 404);

    if (action === "speak") {
      if (!consent) return json({ error: "The voice owner must authorize use of this cloned voice." }, 403);
      const text = String(body.get("text") || "").trim();
      const languageCode = String(body.get("languageCode") || "en");
      const supportedLanguages = new Set(["en", "hi", "kn", "ta", "te"]);
      if (!supportedLanguages.has(languageCode)) return json({ error: "This BrightSteps AI voice route currently supports English, Hindi, Kannada, Tamil and Telugu. Use a device voice for other languages." }, 422);
      if (!text || text.length > 1200) return json({ error: "Enter text between 1 and 1200 characters." }, 400);
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json", "Accept": "audio/mpeg" },
        body: JSON.stringify({ text, model_id: "eleven_v3", language_code: languageCode }),
      });
      if (!response.ok) {
        const errorText = await response.text();
        return json({ error: errorText.slice(0, 500) || "ElevenLabs speech generation failed." }, response.status);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return json({ audioBase64: btoa(binary), contentType: "audio/mpeg" });
    }

    if (action === "delete") {
      const response = await fetch(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(voiceId)}`, {
        method: "DELETE", headers: { "xi-api-key": apiKey },
      });
      if (!response.ok) return json({ error: "ElevenLabs could not delete this voice. Please try again in the provider dashboard." }, response.status);
      const { error: deleteError } = await admin.from("brightsteps_voice_clones").delete()
        .eq("voice_id", voiceId).eq("user_id", user.id);
      if (deleteError) return json({ error: "ElevenLabs deleted the voice, but BrightSteps could not remove its saved record." }, 500);
      return json({ deleted: true });
    }

    return json({ error: "Unknown action." }, 400);
  } catch {
    return json({ error: "The voice request could not be completed. Please try again." }, 500);
  }
}

Deno.serve(handle);
