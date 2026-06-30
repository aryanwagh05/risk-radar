"use client";

import { FormEvent, useEffect, useState } from "react";
import { LogIn, LogOut, Mail, ShieldCheck } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { createBrowserSupabaseClient, getCurrentSupabaseUser, safeSupabaseSignOut } from "@/lib/supabase";

export function AuthPanel() {
  const supabase = createBrowserSupabaseClient();
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    getCurrentSupabaseUser().then((currentUser) => {
      if (!cancelled) setUser(currentUser);
    });

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !email.trim()) return;
    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: window.location.origin + "/dashboard",
        },
      });

      setMessage(error ? error.message : "Check your email for a secure sign-in link.");
    } catch {
      setMessage("Could not reach Supabase Auth. Your portfolio still works locally.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    await safeSupabaseSignOut();
    setUser(null);
    setMessage("Signed out.");
  }

  if (!supabase) {
    return (
      <div className="rounded-lg border border-amber-300/20 bg-amber-300/10 p-5 text-sm leading-6 text-amber-50">
        Supabase is ready in code, but project env values are not set. Add `NEXT_PUBLIC_SUPABASE_URL` and
        `NEXT_PUBLIC_SUPABASE_ANON_KEY` to enable real accounts and cloud portfolio sync.
      </div>
    );
  }

  if (user) {
    return (
      <div className="rounded-lg border border-emerald-300/20 bg-emerald-300/10 p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-emerald-200" size={20} />
          <div>
            <p className="font-semibold text-white">Signed in</p>
            <p className="text-sm text-emerald-50">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/[0.07] px-4 py-2 text-sm font-semibold text-[#f7f4ee] hover:bg-white/[0.1]"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={signIn} className="rounded-lg bg-white/[0.045] p-5">
      <div className="flex items-center gap-3">
        <Mail className="text-[#bfdcf8]" size={20} />
        <div>
          <h2 className="text-lg font-semibold text-white">Sign in to sync</h2>
          <p className="text-sm text-slate-400">Send a secure link to keep your portfolio with your account.</p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-lg bg-white/[0.07] px-4 py-3 text-sm text-[#f7f4ee] outline-none placeholder:text-[#8d928f] focus:bg-white/[0.1]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#bfdcf8] px-4 py-3 text-sm font-semibold text-[#111827] hover:bg-[#d8eaff] disabled:opacity-70"
        >
          <LogIn size={16} />
          Send link
        </button>
      </div>
      {message ? <p className="mt-3 text-sm text-[#bfdcf8]">{message}</p> : null}
    </form>
  );
}
