"use client";

import { FormEvent, useEffect, useState } from "react";

type Mode = "login" | "register";
type User = { id: string; fullName: string; username: string; role: string; preferredLanguage: string };

export default function AccountPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async response => response.ok ? ((await response.json()) as { user: User }).user : null)
      .then(current => setSessionUser(current))
      .catch(() => setSessionUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    setSessionUser(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const data = new FormData(event.currentTarget);
    const payload = mode === "register" ? {
      fullName: String(data.get("fullName") || ""),
      username: String(data.get("username") || ""),
      email: String(data.get("email") || ""),
      password: String(data.get("password") || ""),
      preferredLanguage: String(data.get("language") || "en"),
    } : {
      login: String(data.get("login") || ""),
      password: String(data.get("password") || ""),
    };
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST", headers: { "content-type": "application/json" },
        credentials: "same-origin", body: JSON.stringify(payload),
      });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "We could not complete that request.");
      window.location.assign(["admin", "editor", "author"].includes(result.user.role) ? "/studio" : "/account");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Connection problem. Please try again.");
    } finally { setBusy(false); }
  }

  if (checkingSession) return <main className="account-shell"><p className="account-back">Loading your account…</p></main>;

  if (sessionUser) return (
    <main className="account-shell">
      <a className="account-back" href="/">← The Daily Psalmist</a>
      <section className="account-card">
        <div className="account-brand-mark">DP</div>
        <p className="eyebrow">READER ACCOUNT</p>
        <h1>Good to see you, {sessionUser.fullName.split(" ")[0]}.</h1>
        <p className="account-intro">You are signed in as <strong>@{sessionUser.username}</strong>. Your reader account is active.</p>
        <a className="account-dashboard-link" href="/">Explore the latest stories</a>
        <button className="account-signout" type="button" onClick={signOut}>Sign out</button>
      </section>
    </main>
  );

  return (
    <main className="account-shell">
      <a className="account-back" href="/">← The Daily Psalmist</a>
      <section className="account-card">
        <div className="account-brand-mark">DP</div>
        <p className="eyebrow">YOUR READER COMMUNITY</p>
        <h1>{mode === "login" ? "Welcome back." : "Join the conversation."}</h1>
        <p className="account-intro">{mode === "login"
          ? "Sign in to continue reading, save stories and take part in thoughtful conversations."
          : "Create a reader account to save stories and join conversations. New registrations are reader accounts only."}</p>
        <div className="account-tabs" role="tablist" aria-label="Account access">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>Sign in</button>
          <button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setMessage(""); }}>Create account</button>
        </div>
        <form className="account-form" onSubmit={submit}>
          {mode === "register" ? <>
            <label>Full name<input name="fullName" autoComplete="name" required minLength={2} maxLength={100} /></label>
            <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" placeholder="e.g. reader_ke" /></label>
            <label>Email <span>(optional)</span><input name="email" type="email" autoComplete="email" /></label>
            <label>Preferred language<select name="language" defaultValue="en"><option value="en">English</option><option value="sw">Kiswahili</option></select></label>
          </> : <label>Username or email<input name="login" autoComplete="username" required /></label>}
          <label>Password<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={12} maxLength={128} />{mode === "register" && <span className="field-hint">Use at least 12 characters.</span>}</label>
          {message && <p className="form-message" role="alert">{message}</p>}
          <button className="account-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create reader account"}</button>
        </form>
        <p className="account-footnote">Your password is never stored in your browser. Keep it private and do not reuse a password from another service.</p>
      </section>
    </main>
  );
}
