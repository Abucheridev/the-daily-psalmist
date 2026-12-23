"use client";

import { FormEvent, useEffect, useState } from "react";
import BrandLogo from "../components/brand-logo";
import SiteHeader from "../components/site-header";
import SiteFooter from "../components/site-footer";

type Mode = "login" | "register";
type AccountType = "reader" | "writer";
type User = { id: string; fullName: string; username: string; role: string; preferredLanguage: string };

export default function AccountPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [accountType, setAccountType] = useState<AccountType>("reader");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [resendMode, setResendMode] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);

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

  async function resendVerification() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST", headers: { "content-type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ email: verificationEmail }),
      });
      const result: any = await response.json();
      setMessage([result.message || result.error || "Please check your inbox.", result.emailDiagnostic ? "Email diagnostic: " + result.emailDiagnostic : ""].filter(Boolean).join(" "));
    } catch { setMessage("We could not send the request. Please try again."); }
    finally { setBusy(false); }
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
      accountType: String(data.get("accountType") || accountType),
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
      if (!response.ok) throw new Error([result.error || "We could not complete that request.", result.diagnostic ? "Diagnostic: " + result.diagnostic : ""].filter(Boolean).join(" "));
      if (mode === "register" && result.verificationPending) {
        const registeredEmail = String(data.get("email") || "");
        setVerificationEmail(registeredEmail);
        window.sessionStorage.setItem("dailyPsalmistVerificationEmail", registeredEmail);
        setMessage([result.message || "Check your inbox to verify your email address.", result.emailDiagnostic ? "Email diagnostic: " + result.emailDiagnostic : ""].filter(Boolean).join(" "));
        return;
      }
      window.location.assign(["admin", "editor", "author"].includes(result.user.role) ? "/studio" : "/account");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Connection problem. Please try again.";
      if (mode === "login" && errorMessage.toLowerCase().includes("verify") && String(data.get("login") || "").includes("@")) {
        const loginEmail = String(data.get("login") || "");
        setVerificationEmail(loginEmail);
        window.sessionStorage.setItem("dailyPsalmistVerificationEmail", loginEmail);
      }
      setMessage(errorMessage);
    } finally { setBusy(false); }
  }

  if (checkingSession) return <main className="account-shell"><SiteHeader /><p className="account-back">Loading your account...</p><SiteFooter /></main>;

  if (sessionUser) return (
    <main className="account-shell">
      <SiteHeader />
      <a className="account-back" href="/">Back to The Daily Psalmist</a>
      <section className="account-card">
        <BrandLogo className="account-brand-lockup" />
        <p className="eyebrow">{["author", "editor", "admin"].includes(sessionUser.role) ? "WRITER / EDITOR ACCOUNT" : "READER ACCOUNT"}</p>
        <h1>Good to see you, {sessionUser.fullName.split(" ")[0]}.</h1>
        <p className="account-intro">You are signed in as <strong>@{sessionUser.username}</strong>. {["author", "editor", "admin"].includes(sessionUser.role) ? "Your contributor account is active." : "Your reader account is active."}</p>
        {["author", "editor", "admin"].includes(sessionUser.role) ? <a className="account-dashboard-link" href="/studio">Open the editorial workspace</a> : <a className="account-dashboard-link" href="/">Explore the latest stories</a>}
        <button className="account-signout" type="button" onClick={signOut}>Sign out</button>
      </section>
      <SiteFooter />
    </main>
  );

  return (
    <main className="account-shell">
      <SiteHeader />
      <a className="account-back" href="/">Back to The Daily Psalmist</a>
      <section className="account-card">
        <BrandLogo className="account-brand-lockup" />
        <p className="eyebrow">THE DAILY PSALMIST COMMUNITY</p>
        <h1>{verificationEmail ? "Check your inbox." : mode === "login" ? "Welcome back." : accountType === "writer" ? "Join the newsroom." : "Join the conversation."}</h1>
        <p className="account-intro">{verificationEmail
          ? `A verification link has been requested for ${verificationEmail}. Open the email to activate your ${accountType === "writer" ? "Writer/Editor" : "Reader"} account.`
          : mode === "login"
            ? "Sign in to continue reading, save stories or work on your articles."
            : accountType === "writer"
              ? "Create a Writer/Editor account to start writing, editing and publishing your own stories. No application or manual approval is required."
              : "Create a reader account to save stories and join conversations."}</p>
        {!verificationEmail && !resendMode && <div className="account-tabs" role="tablist" aria-label="Account access">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>Sign in</button>
          <button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setMessage(""); }}>Create account</button>
        </div>}
        {!verificationEmail && !resendMode && <form className="account-form" onSubmit={submit}>
          {mode === "register" ? <>
            <label>Account type<select name="accountType" value={accountType} onChange={event => setAccountType(event.target.value as AccountType)}><option value="reader">Reader — read, save and comment</option><option value="writer">Writer / Editor — write and publish stories</option></select></label>
            <label>Full name<input name="fullName" autoComplete="name" required minLength={2} maxLength={100} /></label>
            <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" placeholder="Choose a username or nickname" /><span className="field-hint">You may use a nickname as your username. Your full name is used as your article byline.</span></label>
            <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Preferred language<select name="language" defaultValue="en"><option value="en">English</option><option value="sw">Kiswahili</option></select></label>
          </> : <label>Username or email<input name="login" autoComplete="username" required /></label>}
          <label>Password<div className="password-field"><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={12} maxLength={128} /><button className="password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button></div>{mode === "register" && <span className="field-hint">Use at least 12 characters.</span>}</label>
          {message && <p className="form-message" role="alert">{message}</p>}
          <button className="account-submit" type="submit" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Sign in" : accountType === "writer" ? "Create Writer/Editor account" : "Create reader account"}</button>
        </form>}
        {verificationEmail && <>
          {message && <p className="form-message" role="status">{message}</p>}
          <button className="account-submit" type="button" onClick={resendVerification} disabled={busy}>{busy ? "Please wait..." : "Resend verification email"}</button>
          <button className="account-signout" type="button" onClick={() => { setVerificationEmail(""); setResendMode(false); window.sessionStorage.removeItem("dailyPsalmistVerificationEmail"); setMode("login"); setMessage(""); }}>Back to sign in</button>
        </>}
        {!verificationEmail && resendMode && <form className="account-form" onSubmit={(event) => { event.preventDefault(); setVerificationEmail(resendEmail.trim()); setMessage(""); }}>
          <label>Email address<input type="email" name="resendEmail" autoComplete="email" required maxLength={254} value={resendEmail} onChange={(event) => setResendEmail(event.target.value)} /></label>
          {message && <p className="form-message" role="alert">{message}</p>}
          <button className="account-submit" type="submit">Continue</button>
          <button className="account-signout" type="button" onClick={() => { setResendMode(false); setResendEmail(""); setMessage(""); }}>Back to sign in</button>
        </form>}
        {!verificationEmail && !resendMode && mode === "login" && <button className="account-signout" type="button" onClick={() => { setResendMode(true); setResendEmail(""); setMessage(""); }}>Need to verify your email? Resend verification</button>}
        <p className="account-footnote">Your password is never stored in your browser. Keep it private and do not reuse a password from another service.</p>
      </section>
      <SiteFooter />
    </main>
  );
}
