"use client";

import { useEffect, useState } from "react";
import BrandLogo from "../components/brand-logo";
import SiteHeader from "../components/site-header";
import SiteFooter from "../components/site-footer";

export default function VerifyEmailPage() {
  const [message, setMessage] = useState("Verifying your email address...");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!token) { setMessage("This verification link is incomplete. Request a new one from the sign-in page."); return; }
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ token }),
    }).then(async response => {
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Verification failed.");
      setSuccess(true);
      setMessage(result.message || "Your email is verified. You can now sign in.");
    }).catch(error => setMessage(error instanceof Error ? error.message : "Verification failed. Please try again."));
  }, []);

  return (
    <main className="account-shell">
      <SiteHeader />
      <a className="account-back" href="/">Back to The Daily Psalmist</a>
      <section className="account-card">
        <BrandLogo className="account-brand-lockup" />
        <p className="eyebrow">EMAIL VERIFICATION</p>
        <h1>{success ? "You're verified." : "Confirming your email."}</h1>
        <p className="account-intro" role="status">{message}</p>
        {success && <a className="account-dashboard-link" href="/account">Continue to sign in</a>}
      </section>
      <SiteFooter />
    </main>
  );
}
