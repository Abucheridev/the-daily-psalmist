"use client";

import { useCallback, useEffect, useState } from "react";
import BrandLogo from "../components/brand-logo";

type LiveStatus = { live: boolean; title?: string; embedUrl?: string; watchUrl?: string; startedAt?: string; provider?: string };

export default function LivePage() {
  const [status, setStatus] = useState<LiveStatus>({ live: false });
  const [isAdmin, setIsAdmin] = useState(false);
  const [title, setTitle] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      if (response.ok) setStatus(await response.json());
    } catch {}
  }, []);

  useEffect(() => {
    void refresh();
    fetch("/api/auth/me").then(r => r.ok ? r.json() : null).then(data => setIsAdmin((data as any)?.user?.role === "admin")).catch(() => {});
    const timer = window.setInterval(refresh, 12000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function publishBroadcast() {
    if (title.trim().length < 5) { setMessage("Enter a broadcast title of at least 5 characters."); return; }
    if (!youtubeUrl.trim()) { setMessage("Paste the YouTube Live link."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/live/youtube", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, youtubeUrl }) });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to publish the live broadcast.");
      setMessage("Your YouTube Live broadcast is now displayed on The Daily Psalmist.");
      setYoutubeUrl("");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to publish the live broadcast.");
    } finally { setBusy(false); }
  }

  async function endBroadcast() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/live/end", { method: "POST" });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to end the website broadcast.");
      await refresh();
      setMessage("The live broadcast has been removed from The Daily Psalmist. Remember to end the stream in YouTube Studio too.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to end the broadcast.");
    } finally { setBusy(false); }
  }

  return (
    <main className="live-page">
      <header className="live-header"><a href="/" aria-label="The Daily Psalmist home"><BrandLogo /></a><nav><a href="/">Home</a><a href="/account">Reader account</a></nav></header>
      <section className="live-main">
        <p className="eyebrow">THE DAILY PSALMIST &middot; LIVE</p>
        <h1>Live News</h1>
        <p className="live-intro">Watch important developments as they happen, directly from our newsroom.</p>
        {status.live && status.embedUrl ? (
          <section className="live-player-panel">
            <div className="live-status"><span className="live-dot" /> LIVE NOW</div>
            <h2>{status.title}</h2>
            <iframe className="live-player-frame" src={status.embedUrl} title={status.title || "The Daily Psalmist live broadcast"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            <p className="live-note">Live coverage from The Daily Psalmist. If playback does not start, refresh this page or <a href={status.watchUrl} target="_blank" rel="noreferrer">watch on YouTube</a>.</p>
          </section>
        ) : (
          <section className="live-empty"><span className="live-empty-icon">&#9673;</span><h2>No live broadcast at the moment</h2><p>When our newsroom goes live, the broadcast will appear here.</p></section>
        )}
        {isAdmin && (
          <section className="live-admin-panel">
            <p className="eyebrow">NEWSROOM CONTROL</p><h2>YouTube Live Control</h2>
            <p>Start the stream in YouTube Studio first. When the broadcast is live, paste its share link below to display it here. This website does not send camera video to Cloudflare.</p>
            {!status.live ? <>
              <label>Broadcast title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Breaking News &mdash; Nairobi" /></label>
              <label>YouTube Live link<input value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} type="url" placeholder="https://www.youtube.com/live/..." /></label>
              <button className="live-start-button" type="button" onClick={publishBroadcast} disabled={busy}>{busy ? "Publishing..." : "Publish live on website"}</button>
            </> : <>
              <p className="live-note">The website is currently displaying: <strong>{status.title}</strong></p>
              <button className="live-end-button" type="button" onClick={endBroadcast} disabled={busy}>{busy ? "Updating..." : "Remove live broadcast from website"}</button>
            </>}
            {message && <p className="live-feedback" role="status">{message}</p>}
            <p className="live-note">Removing the broadcast here does not stop the stream on YouTube. End it separately in YouTube Studio.</p>
          </section>
        )}
      </section>
      <footer className="live-footer"><span>THE DAILY PSALMIST</span><span>Stories Beyond Headlines</span></footer>
    </main>
  );
}
