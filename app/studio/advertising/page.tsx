"use client";

import { FormEvent, useEffect, useState } from "react";
import SiteHeader from "../../components/site-header";
import SiteFooter from "../../components/site-footer";

type Campaign = {
  id: string; advertiser_name: string; contact_email: string; headline: string;
  description: string | null; image_url: string; destination_url: string;
  placement: string; starts_at: string; ends_at: string; status: string;
  impressions: number; clicks: number;
};
type Settings = { adsense_client?: string; adsense_home_top?: string; adsense_home_inline?: string; adsense_story_inline?: string };

export default function AdvertisingPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [settings, setSettings] = useState<Settings>({});
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const meResponse = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!meResponse.ok) { window.location.assign("/account"); return; }
      const me: any = await meResponse.json();
      if (me.user?.role !== "admin") { window.location.assign("/studio"); return; }
      const response = await fetch("/api/admin/ads", { credentials: "same-origin" });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "Advertising data could not be loaded.");
      setCampaigns(data.campaigns || []);
      setSettings(data.settings || {});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load advertising manager.");
    } finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      advertiserName: String(data.get("advertiserName") || ""),
      contactEmail: String(data.get("contactEmail") || ""),
      headline: String(data.get("headline") || ""),
      description: String(data.get("description") || ""),
      imageUrl: String(data.get("imageUrl") || ""),
      destinationUrl: String(data.get("destinationUrl") || ""),
      placement: String(data.get("placement") || ""),
      startsAt: new Date(String(data.get("startsAt") || "")).toISOString(),
      endsAt: new Date(String(data.get("endsAt") || "")).toISOString(),
    };
    try {
      const response = await fetch("/api/admin/ads", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Campaign could not be saved.");
      form.reset();
      setMessage("Campaign saved as draft. Review and approve it when ready.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save campaign."); }
    finally { setSaving(false); }
  }

  async function changeStatus(id: string, status: string) {
    setMessage("");
    try {
      const response = await fetch("/api/admin/ads/" + id, { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Campaign status could not be updated.");
      setMessage("Campaign status updated.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update campaign."); }
  }

  async function saveAdSense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    const data = new FormData(event.currentTarget);
    const payload = {
      client: String(data.get("client") || ""),
      homeTop: String(data.get("homeTop") || ""),
      homeInline: String(data.get("homeInline") || ""),
      storyInline: String(data.get("storyInline") || ""),
    };
    try {
      const response = await fetch("/api/admin/ads/config", { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "AdSense settings could not be saved.");
      setMessage("AdSense settings saved. Google ads will appear only after your publisher account and ad units are approved and configured.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save AdSense settings."); }
    finally { setSaving(false); }
  }

  const totalImpressions = campaigns.reduce((sum, campaign) => sum + Number(campaign.impressions || 0), 0);
  const totalClicks = campaigns.reduce((sum, campaign) => sum + Number(campaign.clicks || 0), 0);

  if (busy) return <main className="studio-shell"><SiteHeader /><p className="studio-loading">Loading advertising manager…</p><SiteFooter /></main>;
  return (
    <main className="studio-shell">
      <SiteHeader />
      <header className="studio-header">
        <div className="studio-area-label">ADVERTISING MANAGER</div>
        <div className="studio-user"><a href="/studio">Editorial studio</a><a href="/">View site</a></div>
      </header>
      <div className="studio-content">
        <div className="studio-heading"><div><p className="eyebrow">REVENUE & PARTNERSHIPS</p><h1>Advertising manager</h1><p>Manage direct-sold campaigns and configure Google AdSense placements.</p></div><span className="role-pill">ADMIN ONLY</span></div>
        {message && <p className="studio-message" role="status">{message}</p>}
        <div className="ad-metrics">
          <article><span>Campaigns</span><strong>{campaigns.length}</strong></article>
          <article><span>Unique daily impressions</span><strong>{totalImpressions.toLocaleString()}</strong></article>
          <article><span>Unique daily clicks</span><strong>{totalClicks.toLocaleString()}</strong></article>
        </div>
        <div className="studio-grid ad-manager-grid">
          <section className="studio-panel">
            <p className="eyebrow">DIRECT ADVERTISING</p><h2>Create a campaign</h2>
            <p className="panel-copy">Add a business partner's creative and destination link. New campaigns start as drafts and require administrator approval.</p>
            <form className="studio-form" onSubmit={createCampaign}>
              <label>Advertiser / business<input name="advertiserName" required minLength={2} maxLength={120} placeholder="Business name" /></label>
              <label>Contact email<input name="contactEmail" type="email" required placeholder="advertiser@example.com" /></label>
              <label>Ad headline<input name="headline" required minLength={3} maxLength={120} placeholder="A short campaign headline" /></label>
              <label>Short description <span>(optional)</span><textarea name="description" rows={2} maxLength={240} placeholder="One sentence about the offer" /></label>
              <label>Creative image URL<input name="imageUrl" type="url" required placeholder="https://…" /></label>
              <label>Destination URL<input name="destinationUrl" type="url" required placeholder="https://business.example.com" /></label>
              <label>Placement<select name="placement" defaultValue="home_top"><option value="home_top">Homepage — top banner</option><option value="home_inline">Homepage — between sections</option><option value="story_inline">Inside articles</option></select></label>
              <div className="studio-form-row">
                <label>Starts<input name="startsAt" type="datetime-local" required /></label>
                <label>Ends<input name="endsAt" type="datetime-local" required /></label>
              </div>
              <button className="account-submit" disabled={saving}>{saving ? "Saving…" : "Save campaign draft"}</button>
            </form>
          </section>
          <section className="studio-panel article-panel">
            <div className="article-panel-heading"><div><p className="eyebrow">CAMPAIGN CONTROL</p><h2>Direct campaigns</h2></div><span className="article-count">{campaigns.length}</span></div>
            {campaigns.length === 0 ? <div className="empty-articles"><span>✦</span><strong>No campaigns yet</strong><p>Direct advertiser campaigns will appear here.</p></div> :
              <div className="article-list">{campaigns.map(campaign => (
                <article className="article-row ad-campaign-row" key={campaign.id}>
                  <div className="ad-campaign-preview"><img src={campaign.image_url} alt="" /><div><h3>{campaign.headline}</h3><p>{campaign.advertiser_name} · {campaign.placement.replaceAll("_", " ")}</p><p>{Number(campaign.impressions).toLocaleString()} impressions · {Number(campaign.clicks).toLocaleString()} clicks</p><p>{new Date(campaign.starts_at).toLocaleString()} — {new Date(campaign.ends_at).toLocaleString()}</p></div></div>
                  <div className="article-actions"><span className={"status-pill " + (campaign.status === "approved" ? "status-published" : campaign.status === "rejected" ? "status-archived" : "status-draft")}>{campaign.status}</span>
                    {campaign.status !== "approved" && <button type="button" onClick={() => changeStatus(campaign.id, "approved")}>Approve</button>}
                    {campaign.status === "approved" && <button type="button" onClick={() => changeStatus(campaign.id, "paused")}>Pause</button>}
                    {campaign.status === "paused" && <button type="button" onClick={() => changeStatus(campaign.id, "approved")}>Resume</button>}
                    {campaign.status !== "rejected" && <button type="button" onClick={() => changeStatus(campaign.id, "rejected")}>Reject</button>}
                  </div>
                </article>
              ))}</div>}
          </section>
        </div>
        <section className="studio-panel adsense-panel">
          <p className="eyebrow">PROGRAMMATIC ADVERTISING</p><h2>Google AdSense</h2>
          <p className="panel-copy">Enter the publisher ID and ad-unit slot IDs from your approved AdSense account. Leave these blank until Google approves the site and provides ad units. Saving settings does not apply for AdSense or guarantee approval.</p>
          <form className="studio-form adsense-form" onSubmit={saveAdSense}>
            <label>Publisher ID<input name="client" defaultValue={settings.adsense_client || ""} placeholder="ca-pub-0000000000000000" /></label>
            <div className="studio-form-row">
              <label>Homepage top slot<input name="homeTop" defaultValue={settings.adsense_home_top || ""} placeholder="Ad unit slot ID" /></label>
              <label>Homepage inline slot<input name="homeInline" defaultValue={settings.adsense_home_inline || ""} placeholder="Ad unit slot ID" /></label>
            </div>
            <label>Article inline slot<input name="storyInline" defaultValue={settings.adsense_story_inline || ""} placeholder="Ad unit slot ID" /></label>
            <button className="account-submit" disabled={saving}>{saving ? "Saving…" : "Save AdSense settings"}</button>
          </form>
          <p className="studio-security">Google AdSense account approval, site verification, consent requirements and policy compliance are handled separately in your Google account.</p>
        </section>
        <p className="studio-security">Only administrators can create, approve or pause campaigns and change monetisation settings. Direct-ad metrics are privacy-conscious daily unique counts, not billing-grade verification.</p>
      </div>
      <SiteFooter />
    </main>
  );
}
