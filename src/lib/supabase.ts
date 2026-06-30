import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const AUTH_STORAGE_KEY = getAuthStorageKey(supabaseUrl);

let browserClient: SupabaseClient | null = null;

interface StoredSupabaseSession {
  access_token?: string;
  expires_at?: number;
  user?: User;
}

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function createBrowserSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  if (browserClient) return browserClient;

  browserClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: true,
      persistSession: true,
      skipAutoInitialize: true,
      storageKey: AUTH_STORAGE_KEY ?? undefined,
    },
  });

  return browserClient;
}

export async function getCurrentSupabaseUser(): Promise<User | null> {
  return getStoredSupabaseUser();
}

export async function safeSupabaseSignOut() {
  const supabase = createBrowserSupabaseClient();
  if (!supabase) return;

  try {
    await supabase.auth.signOut();
  } catch {
    clearSupabaseSession();
  }
}

export function clearSupabaseSession() {
  if (typeof window === "undefined" || !AUTH_STORAGE_KEY) return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function getStoredSupabaseUser() {
  const session = getStoredSupabaseSession();
  if (!session) return null;
  return session.user ?? null;
}

function getStoredSupabaseSession() {
  if (typeof window === "undefined" || !AUTH_STORAGE_KEY) return null;

  const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;

  try {
    const session = JSON.parse(raw) as StoredSupabaseSession;
    const expiresAt = Number(session.expires_at ?? 0);
    const expiresSoon = !expiresAt || expiresAt <= Math.floor(Date.now() / 1000) + 30;

    if (!session.access_token || !session.user || expiresSoon) {
      clearSupabaseSession();
      return null;
    }

    return session;
  } catch {
    clearSupabaseSession();
    return null;
  }
}

function getAuthStorageKey(url: string | undefined) {
  if (!url) return null;
  try {
    return `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  } catch {
    return null;
  }
}
