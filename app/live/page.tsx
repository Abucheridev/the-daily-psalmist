"use client";

import { useCallback, useEffect, useState } from "react";
import BrandLogo from "../components/brand-logo";

type LiveStatus = {
  live: boolean;
  scheduled?: boolean;
  title?: string;
  embedUrl?: string;
  watchUrl?: string;
  startedAt?: string;
  scheduledAt?: string;
  provider?: string;
};

function Countdown({ scheduledAt }: { scheduledAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = Math.max(0, new Date(scheduledAt).getTime() - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return (
    <div className="live-countdown" aria-live="off" aria-label={`Broadcast starts in ${days} days, ${hours} hours, ${minutes} minutes and ${seconds} seconds`}>
      <div className="live-countdown-heading">COUNTDOWN TO LIVE</div>
      <div className="live-countdown-units">
        {days > 0 && <div className="live-countdown-unit"><strong>{String(days).padStart(2, "0")}</strong><span>Days</span></div>}
        <div className="live-countdown-unit"><strong>{String(hours).padStart(2, "0")}</strong><span>Hours</span></div>
        <div className="live-countdown-unit"><strong>{String(minutes).padStart(2, "0")}</strong><span>Minutes</span></div>
        <div className="live-countdown-unit"><strong>{String(seconds).padStart(2, "0")}</strong><span>Seconds</span></div>
      </div>
      <p>Scheduled for {new Date(scheduledAt).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}</p>
    </div>
  );
}

export default function LivePage() {
  const [status, setStatus] = useState<LiveStatus>({ live: false });
  const [isAdmin, setIsAdmin] = useState(false);
  const [title, setTitle] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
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
    let scheduledIso: string | undefined;
    if (scheduledAt) {
      const parsed = new Date(scheduledAt);
      if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now()) { setMessage("Choose a future date and time for the scheduled broadcast."); return; }
      scheduledIso = parsed.toISOString();
    }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/live/youtube", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, youtubeUrl, scheduledAt: scheduledIso }) });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to publish the live broadcast.");
      setMessage(scheduledIso ? "Your broadcast has been scheduled and its countdown is now visible on Live News." : "Your YouTube Live broadcast is now displayed on The Daily Psalmist.");
      setYoutubeUrl("");
      setScheduledAt("");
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
      if (!response.ok) throw new Error(data.error || "Unable to remove the broadcast.");
      await refresh();
      setMessage("The broadcast has been removed from The Daily Psalmist. If it was live, remember to end the stream in YouTube Studio too.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to remove the broadcast.");
    } finally { setBusy(false); }
  }

  return (
    <main className="live-page">
      <header className="live-header"><a href="/" aria-label="The Daily Psalmist home"><BrandLogo /></a><nav><a href="/">Home</a><a href="/account">Reader account</a></nav></header>
      <section className="live-main">
        <p className="eyebrow">THE DAILY PSALMIST &middot; LIVE</p>
        <h1>Live News</h1>
        <p className="live-intro">Watch important developments as they happen, directly from our newsroom.</p>
        {status.scheduled && status.scheduledAt && status.embedUrl ? (
          <section className="live-player-panel live-scheduled-panel">
            <div className="live-status live-scheduled-status">UPCOMING BROADCAST</div>
            <h2>{status.title}</h2>
            <Countdown scheduledAt={status.scheduledAt} />
            <p className="live-note">The live player will appear here when the scheduled start time arrives. You can also <a href={status.watchUrl} target="_blank" rel="noreferrer">open the YouTube event</a>.</p>
          </section>
        ) : status.live && status.embedUrl ? (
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
            <p>Start or schedule the stream in YouTube Studio first, then paste its event link below. Scheduled broadcasts display a live countdown on this page.</p>
            {!status.live && !status.scheduled ? <>
              <label>Broadcast title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Breaking News — Nairobi" /></label>
              <label>YouTube Live event link<input value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} type="url" placeholder="https://www.youtube.com/live/..." /></label>
              <label>Scheduled start (optional)<input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} min={new Date(Date.now() + 60000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} /></label>
              <p className="live-note">Leave the schedule blank to publish an event that is already live. The time uses your device's local timezone.</p>
              <button className="live-start-button" type="button" onClick={publishBroadcast} disabled={busy}>{busy ? "Saving..." : scheduledAt ? "Schedule broadcast" : "Publish live on website"}</button>
            </> : <>
              <p className="live-note">The website is currently displaying: <strong>{status.title}</strong>{status.scheduledAt ? <> · Scheduled for {new Date(status.scheduledAt).toLocaleString()}</> : ""}</p>
              <button className="live-end-button" type="button" onClick={endBroadcast} disabled={busy}>{busy ? "Updating..." : status.scheduled ? "Cancel scheduled broadcast" : "Remove live broadcast from website"}</button>
            </>}
            {message && <p className="live-feedback" role="status">{message}</p>}
            <p className="live-note">Removing a scheduled event here only removes it from this website. Removing a live broadcast does not stop the stream on YouTube; end it separately in YouTube Studio.</p>
          </section>
        )}
      </section>
      <footer className="live-footer"><span>THE DAILY PSALMIST</span><span>Stories Beyond Headlines</span></footer>
    </main>
  );
}
