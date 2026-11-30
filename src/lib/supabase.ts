import type { SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily imports @supabase/supabase-js ONLY when VITE_SUPABASE_URL is configured,
 * saving ~45 kB gzip from the initial bundle when running on Neon Postgres or Local Mode!
 */
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return null;
  if (cachedClient) return cachedClient;
  const { createClient } = await import('@supabase/supabase-js');
  cachedClient = createClient(supabaseUrl!, supabaseAnonKey!, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return cachedClient;
}

export async function ensureAnonymousAuth() {
  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session) return sessionData.session;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    throw new Error(
      'Không thể đăng nhập ẩn danh trên Supabase. Hãy bật "Anonymous Sign-Ins" trong Supabase Auth Settings.'
    );
  }
  return data.session;
}
