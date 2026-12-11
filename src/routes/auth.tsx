import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import "@lovable.dev/cloud-auth-js/styles.css";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { friendlyAuthError, signUpOutcome } from "@/lib/auth-errors";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => pageHead("Sign in", "Sign in to AthleteOS to log training and track your performance."),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/dashboard" });
  },
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name || undefined } },
        });
        if (error) throw error;
        const outcome = signUpOutcome(data);
        if (outcome === "signed_in") navigate({ to: "/dashboard" });
        else if (outcome === "check_email") setSentTo(email);
        else {
          toast.error("An account with this email already exists. Sign in, use Google/Lovable if you joined that way, or reset your password.");
          setMode("signin");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSentTo(email);
      }
    } catch (err) {
      toast.error(friendlyAuthError(err, mode));
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "lovable") {
    let result: Awaited<ReturnType<typeof lovable.auth.signInWithOAuth>>;
    try {
      result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    } catch (err) {
      toast.error(friendlyAuthError(err, "signin"));
      return;
    }
    if (result.error) {
      toast.error(friendlyAuthError(result.error, "signin"));
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="bg-glow flex min-h-dvh flex-col px-5 pt-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/icons/icon-192.png" alt="" width={64} height={64} className="size-16 rounded-2xl shadow-glow" />
          <h1 className="mt-5 text-3xl font-bold">
            Athlete<span className="text-gradient-brand">OS</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Your training, measured honestly.</p>
        </div>

        {sentTo ? (
          <div className="panel p-6 text-center">
            <MailCheck className="mx-auto size-10 text-primary" />
            <p className="mt-3 font-semibold">Check your inbox</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "forgot"
                ? `We sent a password reset link to ${sentTo}.`
                : `We sent a confirmation link to ${sentTo}. Open it to activate your account.`}
            </p>
            <Button variant="ghost" className="mt-4" onClick={() => { setSentTo(null); setMode("signin"); }}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <div className="panel p-5">
            {mode !== "forgot" && (
              <>
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => oauth("google")}
                    className="google-button flex h-12 w-full items-center justify-center gap-2.5 rounded-xl px-3 text-sm font-medium"
                  >
                    <GoogleG />
                    Continue with Google
                  </button>
                  <button
                    type="button"
                    className="lovable-auth-button h-12 w-full rounded-xl"
                    onClick={() => oauth("lovable")}
                  >
                    Continue with Lovable
                  </button>
                </div>
                <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}

            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" className="h-12 rounded-xl" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required className="h-12 rounded-xl" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </div>
              {mode !== "forgot" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    {mode === "signin" && (
                      <button type="button" className="text-xs text-primary" onClick={() => setMode("forgot")}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    className="h-12 rounded-xl"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  />
                </div>
              )}
              <Button type="submit" variant="hero" size="xl" disabled={busy} className="mt-1 w-full">
                {busy && <Loader2 className="animate-spin" />}
                {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === "signin" ? (
                <>New here? <button className="font-semibold text-primary" onClick={() => setMode("signup")}>Create an account</button></>
              ) : (
                <>Have an account? <button className="font-semibold text-primary" onClick={() => setMode("signin")}>Sign in</button></>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function GoogleG() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}
