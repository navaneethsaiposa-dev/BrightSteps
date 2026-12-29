import { createClient, SupabaseClient } from '@supabase/supabase-js';

// The BrightSteps project. The publishable key is meant to be public: Row Level Security in
// supabase/schema.sql protects the data. Never put a secret or service_role key here.
const BRIGHTSTEPS_URL = 'https://xokqurtngrhfrdfhbkhj.supabase.co';
const BRIGHTSTEPS_KEY = 'sb_publishable_MzeN46ksNQcGY0dWteZjoA_B7TrJTCb';

// VITE_DEMO_MODE=true (npm run demo) and the tests use the browser-only database instead
const demoMode = import.meta.env.VITE_DEMO_MODE === 'true' || import.meta.env.MODE === 'test';

export const supabaseUrl: string = demoMode
  ? ''
  : (import.meta.env.VITE_SUPABASE_URL as string | undefined) || BRIGHTSTEPS_URL;
export const supabaseAnonKey: string = demoMode
  ? ''
  : (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || BRIGHTSTEPS_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 10
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
