"use client";

import { useEffect, useRef, useState } from "react";

type Ad = { id: string; advertiser_name: string; headline: string; description: string | null; image_url: string; destination_url: string };
type Config = Record<string, string>;

const slotKeys: Record<string, string> = {
  home_top: "adsense_home_top",
  home_inline: "adsense_home_inline",
  story_inline: "adsense_story_inline",
};

export default function AdSlot({ placement }: { placement: "home_top" | "home_inline" | "story_inline" }) {
  const [ad, setAd] = useState<Ad | null>(null);
  const [config, setConfig] = useState<Config>({});
  const [loaded, setLoaded] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/ads?placement=" + placement).then(response => response.ok ? response.json() : { ads: [] }),
      fetch("/api/ads/config").then(response => response.ok ? response.json() : { settings: {} }),
    ]).then(([adsData, configData]: any[]) => {
      if (!active) return;
      setAd(adsData.ads?.[0] || null);
      setConfig(configData.settings || {});
      setLoaded(true);
    }).catch(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [placement]);

  useEffect(() => {
    if (!ad || !container.current) return;
    const element = container.current;
    let sent = false;
    const observer = new IntersectionObserver(entries => {
      if (!sent && entries.some(entry => entry.isIntersecting)) {
        sent = true;
        void fetch("/api/ads/" + ad.id + "/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eventType: "impression" }) }).catch(() => {});
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ad]);

  useEffect(() => {
    const client = config.adsense_client;
    const slot = config[slotKeys[placement]];
    if (ad || !client || !slot) return;
    const scriptId = "google-adsense-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
      document.head.appendChild(script);
    }
    try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch {}
  }, [ad, config, placement]);

  if (!loaded) return null;
  if (ad) return (
    <aside className={"ad-slot ad-slot-" + placement} ref={container} aria-label="Advertisement">
      <div className="ad-slot-label">ADVERTISEMENT</div>
      <a className="direct-ad-card" href={ad.destination_url} target="_blank" rel="sponsored noopener noreferrer"
        onClick={() => { void fetch("/api/ads/" + ad.id + "/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ eventType: "click" }) }).catch(() => {}); }}>
        <img src={ad.image_url} alt="" loading="lazy" />
        <span className="direct-ad-copy"><strong>{ad.headline}</strong>{ad.description && <small>{ad.description}</small>}<em>Sponsored by {ad.advertiser_name} · Learn more ↗</em></span>
      </a>
    </aside>
  );

  const client = config.adsense_client;
  const slot = config[slotKeys[placement]];
  if (!client || !slot) return null;
  return (
    <aside className={"ad-slot ad-slot-" + placement} aria-label="Advertisement">
      <div className="ad-slot-label">ADVERTISEMENT</div>
      <ins className="adsbygoogle" style={{ display: "block", minHeight: 90 }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
