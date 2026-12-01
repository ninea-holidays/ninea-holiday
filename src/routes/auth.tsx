import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Ambience, SiteHeader } from "@/components/site-chrome";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Admin sign in — Ninea Holidays" },
      { name: "description", content: "Sign in to manage the Ninea Holidays website." },
      { property: "og:title", content: "Admin sign in — Ninea Holidays" },
      { property: "og:description", content: "Sign in to manage the Ninea Holidays website." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const field =
  "w-full rounded-xl bg-coal/70 px-4 py-3 text-[14px] text-glow ring-1 ring-hairline outline-none focus:ring-gold";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/admin" });
    });
  }, [navigate]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email")).trim();
    const password = String(fd.get("password"));
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return void toast.error(error.message);
      navigate({ to: "/admin" });
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });
      setBusy(false);
      if (error) return void toast.error(error.message);
      toast.success("Check your email to confirm your account, then sign in.");
      setMode("in");
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/auth",
    });
    if (result.error) return void toast.error("Google sign-in failed");
    if (result.redirected) return;
    navigate({ to: "/admin" });
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background font-sans text-glow">
      <Ambience />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-sm px-5 pt-16">
        <h1 className="font-script text-5xl text-gold">Admin</h1>
        <p className="mt-2 text-[13px] text-mist">
          {mode === "in" ? "Sign in to manage the website." : "Create your admin account."}
        </p>
        <button
          type="button"
          onClick={google}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full bg-[#FFFFFF] px-3 py-3 text-[14px] font-medium text-[#1F1F1F] ring-1 ring-[#747775]"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          Continue with Google
        </button>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <input name="email" type="email" required placeholder="Email" className={field} />
          <input name="password" type="password" required minLength={6} placeholder="Password" className={field} />
          <button
            disabled={busy}
            className="w-full rounded-full bg-glow py-3 text-[12px] uppercase tracking-[0.15em] text-ink disabled:opacity-60"
          >
            {mode === "in" ? "Sign in" : "Create account"}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          className="mt-4 text-[12px] text-mist underline underline-offset-4 hover:text-glow"
        >
          {mode === "in" ? "First time? Create your account" : "Already have an account? Sign in"}
        </button>
      </main>
    </div>
  );
}
