import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() as string | undefined;
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim() as string | undefined;

let validUrl = false;
if (supabaseUrl) {
  try {
    const parsed = new URL(supabaseUrl);
    validUrl =
      (parsed.protocol === 'https:' ||
        (parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) &&
      Boolean(parsed.hostname);
  } catch {
    validUrl = false;
  }
}

const hasAnySupabaseSetting = Boolean(supabaseUrl || supabaseKey);
export const supabaseConfigError =
  hasAnySupabaseSetting && (!validUrl || !supabaseKey || supabaseKey.length < 10)
    ? 'Supabase configuration is incomplete or invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your deployment environment.'
    : null;

export const isSupabaseConfigured = validUrl && Boolean(supabaseKey && supabaseKey.length >= 10);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
