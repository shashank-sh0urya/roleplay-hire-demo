import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useSmartHireAuth } from "@/components/smart-hire-auth-provider";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Account sign-in | SmartHire AI" },
      { name: "description", content: "Sign in or create a SmartHire account to manage real profiles, openings, and applications." },
      { property: "og:title", content: "Account sign-in | SmartHire AI" },
      { property: "og:description", content: "Sign in or create a SmartHire account to manage real profiles, openings, and applications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const account = useSmartHireAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [role, setRole] = useState<"candidate" | "recruiter">("candidate");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      if (mode === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim(), requested_role: role },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice("Check your email to confirm your account. You can sign in after confirmation.");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      account.setMode("real");
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign in right now.");
    } finally {
      setBusy(false);
    }
  }

  async function socialSignIn(provider: "google" | "lovable") {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (result.redirected) return;
      account.setMode("real");
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start sign-in.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-screen">
    <section className="auth-panel">
      <Link to="/" className="auth-brand"><span className="brand-mark">SH</span><span><strong>SmartHire</strong><small>AI career studio</small></span></Link>
      {account.user ? <>
        <p className="eyebrow">ACCOUNT CONNECTED</p>
        <h1>Welcome back</h1>
        <p className="auth-copy">Signed in as {account.user.email}.</p>
        <Button asChild className="w-full"><Link to="/">Open your workspace</Link></Button>
        <Button variant="outline" className="w-full" onClick={() => void account.signOut()}>Sign out</Button>
      </> : <>
        <p className="eyebrow">REAL SMART HIRE ACCOUNT</p>
        <h1>{mode === "sign-in" ? "Sign in" : "Create your account"}</h1>
        <p className="auth-copy">Real profiles, openings, applications, and interviews stay separate from the sample workspace.</p>
        <div className="auth-social-actions">
          <Button variant="outline" disabled={busy} onClick={() => void socialSignIn("google")}>Continue with Google</Button>
          <Button variant="outline" disabled={busy} onClick={() => void socialSignIn("lovable")}>Continue with Lovable</Button>
        </div>
        <div className="auth-divider"><span>or use email</span></div>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {mode === "sign-up" && <>
            <Field label="Full name"><Input autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} /></Field>
            <Field label="Account type"><select className="real-select" value={role} onChange={(event) => setRole(event.target.value as "candidate" | "recruiter")}><option value="candidate">Candidate</option><option value="recruiter">Recruiter</option></select></Field>
          </>}
          <Field label="Email"><Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
          <Field label="Password"><Input type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}</Button>
        </form>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        <p className="auth-switch">{mode === "sign-in" ? "New to SmartHire?" : "Already have an account?"} <button type="button" onClick={() => { setNotice(""); setMode(mode === "sign-in" ? "sign-up" : "sign-in"); }}>{mode === "sign-in" ? "Create account" : "Sign in"}</button></p>
      </>}
      <Button asChild variant="ghost" className="auth-demo-link"><Link to="/">Continue with the sample workspace</Link></Button>
    </section>
  </main>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="real-field"><Label>{label}</Label>{children}</div>;
}