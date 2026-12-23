"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BrandLogo from "../components/brand-logo";

type LiveStatus = { live: boolean; title?: string; playbackUrl?: string; startedAt?: string };

export default function LivePage() {
  const [status, setStatus] = useState<LiveStatus>({ live: false });
  const [isAdmin, setIsAdmin] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [broadcasting, setBroadcasting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const previewRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const publishRef = useRef<{ pc: RTCPeerConnection; stream: MediaStream; sessionUrl: string } | null>(null);
  const playbackRef = useRef<RTCPeerConnection | null>(null);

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

  useEffect(() => {
    if (!status.live || !status.playbackUrl || !playerRef.current) return;
    let cancelled = false;
    const pc = new RTCPeerConnection();
    playbackRef.current = pc;
    const stream = new MediaStream();
    playerRef.current.srcObject = stream;
    pc.addTransceiver("video", { direction: "recvonly" });
    pc.addTransceiver("audio", { direction: "recvonly" });
    pc.ontrack = event => { if (!cancelled) stream.addTrack(event.track); };
    (async () => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const response = await fetch(status.playbackUrl!, { method: "POST", headers: { "Content-Type": "application/sdp" }, body: offer.sdp });
      if (!response.ok) throw new Error("The live player could not connect yet.");
      const answer = await response.text();
      if (!cancelled) await pc.setRemoteDescription({ type: "answer", sdp: answer });
    })().catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Live playback is temporarily unavailable."); });
    return () => { cancelled = true; pc.close(); playbackRef.current = null; if (playerRef.current) playerRef.current.srcObject = null; };
  }, [status.live, status.playbackUrl]);

  async function startBroadcast() {
    if (title.trim().length < 5) { setMessage("Enter a broadcast title of at least 5 characters."); return; }
    setBusy(true); setMessage("");
    let stream: MediaStream | null = null;
    let pc: RTCPeerConnection | null = null;
    try {
      const created = await fetch("/api/admin/live/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title }) });
      const input: any = await created.json();
      if (!created.ok) throw new Error(input.error || "Unable to prepare the live broadcast.");
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (previewRef.current) previewRef.current.srcObject = stream;
      setCameraReady(true);
      pc = new RTCPeerConnection();
      stream.getTracks().forEach(track => pc!.addTransceiver(track, { direction: "sendonly" }));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const response = await fetch(input.publishUrl, { method: "POST", headers: { "Content-Type": "application/sdp" }, body: offer.sdp });
      if (!response.ok) throw new Error("Cloudflare Stream rejected the broadcast connection (" + response.status + ").");
      const answer = await response.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
      const sessionUrl = new URL(response.headers.get("Location")!, input.publishUrl).toString();
      const activated = await fetch("/api/admin/live/activate", { method: "POST" });
      if (!activated.ok) throw new Error("The broadcast connected, but the website could not mark it live.");
      publishRef.current = { pc, stream, sessionUrl };
      setBroadcasting(true);
      setMessage("You are live. Keep this page open while broadcasting.");
      await refresh();
    } catch (error) {
      if (pc) pc.close();
      stream?.getTracks().forEach(track => track.stop());
      setCameraReady(false);
      setMessage(error instanceof Error ? error.message : "Unable to start the broadcast.");
      await fetch("/api/admin/live/end", { method: "POST" }).catch(() => {});
    } finally { setBusy(false); }
  }

  async function endBroadcast() {
    setBusy(true);
    try {
      const session = publishRef.current;
      if (session?.sessionUrl) await fetch(session.sessionUrl, { method: "DELETE" }).catch(() => {});
      session?.pc.close();
      session?.stream.getTracks().forEach(track => track.stop());
      publishRef.current = null;
      setBroadcasting(false); setCameraReady(false);
      if (previewRef.current) previewRef.current.srcObject = null;
      await fetch("/api/admin/live/end", { method: "POST" });
      await refresh();
      setMessage("The live broadcast has ended.");
    } finally { setBusy(false); }
  }

  return (
    <main className="live-page">
      <header className="live-header"><a href="/" aria-label="The Daily Psalmist home"><BrandLogo /></a><nav><a href="/">Home</a><a href="/account">Reader account</a></nav></header>
      <section className="live-main">
        <p className="eyebrow">THE DAILY PSALMIST · LIVE</p>
        <h1>Live News</h1>
        <p className="live-intro">Watch important developments as they happen, directly from our newsroom.</p>
        {status.live ? (
          <section className="live-player-panel">
            <div className="live-status"><span className="live-dot" /> LIVE NOW</div>
            <h2>{status.title}</h2>
            <video ref={playerRef} className="live-player" autoPlay playsInline controls />
            <p className="live-note">Live coverage from The Daily Psalmist. Playback may take a few moments to connect.</p>
          </section>
        ) : (
          <section className="live-empty"><span className="live-empty-icon">◉</span><h2>No live broadcast at the moment</h2><p>When our newsroom goes live, the broadcast will appear here.</p></section>
        )}
        {isAdmin && (
          <section className="live-admin-panel">
            <p className="eyebrow">NEWSROOM CONTROL</p><h2>Go Live</h2>
            <p>Broadcast directly from this browser using its camera and microphone. Only the administrator can start a broadcast.</p>
            {!broadcasting ? <>
              <label>Broadcast title<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Breaking News — Nairobi" /></label>
              <video ref={previewRef} className={"live-preview" + (cameraReady ? " visible" : "")} autoPlay muted playsInline />
              <button className="live-start-button" type="button" onClick={startBroadcast} disabled={busy || status.live}>{busy ? "Preparing…" : "Start live broadcast"}</button>
            </> : <>
              <video ref={previewRef} className="live-preview visible" autoPlay muted playsInline />
              <button className="live-end-button" type="button" onClick={endBroadcast} disabled={busy}>{busy ? "Ending…" : "End broadcast"}</button>
            </>}
            {status.live && !broadcasting && <p className="live-note">A broadcast is already marked live. End it from the device that started it.</p>}
            {message && <p className="live-feedback" role="status">{message}</p>}
            <p className="live-note">Camera and microphone permission are requested only when you start. Keep this page open during the broadcast.</p>
          </section>
        )}
      </section>
      <footer className="live-footer"><span>THE DAILY PSALMIST</span><span>Stories Beyond Headlines</span></footer>
    </main>
  );
}