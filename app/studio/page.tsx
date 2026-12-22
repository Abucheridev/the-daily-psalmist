"use client";

import { FormEvent, useEffect, useState } from "react";

type User = { id: string; fullName: string; username: string; role: string; preferredLanguage: string };
type Category = { id: string; name: string; slug: string };
type Article = { id: string; title: string; slug: string; status: string; language: string; updated_at: string };
type Report = { id: string; reason: string; details: string | null; created_at: string; comment_id: string; comment_body: string; article_title: string; reporter_name: string };

export default function StudioPage() {
  const [user, setUser] = useState<User | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState("all");

  async function load() {
    setBusy(true);
    try {
      const [meResponse, articleResponse, categoryResponse] = await Promise.all([
        fetch("/api/auth/me", { credentials: "same-origin" }),
        fetch("/api/editor/articles", { credentials: "same-origin" }),
        fetch("/api/categories"),
      ]);
      if (!meResponse.ok) { window.location.assign("/account"); return; }
      const me: any = await meResponse.json();
      if (!["admin", "editor", "author"].includes(me.user.role)) { window.location.assign("/account"); return; }
      setUser(me.user);
      if (!articleResponse.ok) throw new Error("Editorial workspace is unavailable for this account.");
      const articleData: any = await articleResponse.json(); setArticles(articleData.articles || []);
      if (categoryResponse.ok) { const categoryData: any = await categoryResponse.json(); setCategories(categoryData.categories || []); }
      if (["admin","editor"].includes(me.user.role)) {
        const reportResponse = await fetch("/api/editor/comment-reports", { credentials: "same-origin" });
        if (reportResponse.ok) { const reportData: any = await reportResponse.json(); setReports(reportData.reports || []); }
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load the workspace."); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);

  async function createArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      title: String(data.get("title") || ""), excerpt: String(data.get("excerpt") || ""),
      body: String(data.get("body") || ""), categoryId: String(data.get("categoryId") || "") || null,
      language: String(data.get("language") || "en"),
    };
    try {
      const response = await fetch("/api/editor/articles", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Draft could not be saved.");
      form.reset();
      setMessage("Draft saved. It has not been published.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save draft."); }
    finally { setSaving(false); }
  }

  async function updateStatus(articleId: string, status: string) {
    setMessage("");
    try {
      const response = await fetch(`/api/editor/articles/${articleId}`, {
        method: "PATCH", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ status }),
      });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Status could not be updated.");
      setMessage("Article status updated."); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update status."); }
  }

  async function resolveReport(report: Report, action: "hide" | "dismiss") {
    setMessage("");
    try {
      if (action === "hide") {
        const hideResponse = await fetch("/api/editor/comments/" + report.comment_id, {
          method: "PATCH", credentials: "same-origin",
          headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "hidden" }),
        });
        const hideData: any = await hideResponse.json();
        if (!hideResponse.ok) throw new Error(hideData.error || "Comment could not be hidden.");
      }
      const reportResponse = await fetch("/api/editor/comment-reports/" + report.id, {
        method: "PATCH", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: action === "hide" ? "actioned" : "dismissed" }),
      });
      const reportData: any = await reportResponse.json();
      if (!reportResponse.ok) throw new Error(reportData.error || "Report could not be updated.");
      setMessage(action === "hide" ? "Comment hidden and report actioned." : "Report dismissed.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to resolve report."); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign("/");
  }

  const visibleArticles = articles.filter(article => selected === "all" || article.status === selected);
  if (busy && !user) return <main className="studio-shell"><p className="studio-loading">Loading editorial workspace…</p></main>;

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <a className="brand" href="/"><span className="brand-mark">DP</span><span><strong>The Daily Psalmist</strong><small>EDITORIAL STUDIO</small></span></a>
        <div className="studio-user"><span>{user?.fullName} · {user?.role}</span><button type="button" onClick={logout}>Sign out</button></div>
      </header>
      <div className="studio-content">
        <div className="studio-heading"><div><p className="eyebrow">NEWSROOM</p><h1>Editorial studio</h1><p>Prepare stories, manage drafts and move work through editorial review.</p></div><span className="role-pill">{user?.role}</span></div>
        {message && <p className="studio-message" role="status">{message}</p>}
        <div className="studio-grid">
          <section className="studio-panel">
            <p className="eyebrow">NEW STORY</p><h2>Create a draft</h2>
            <p className="panel-copy">Every new story starts as a draft. Authors can submit for review; editors and administrators control publication.</p>
            <form className="studio-form" onSubmit={createArticle}>
              <label>Headline<input name="title" required minLength={5} maxLength={180} placeholder="Write a clear, accurate headline" /></label>
              <label>Short summary <span>(optional)</span><textarea name="excerpt" rows={2} maxLength={500} placeholder="A concise introduction for readers" /></label>
              <div className="studio-form-row">
                <label>Category<select name="categoryId" defaultValue=""><option value="">Select category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                <label>Language<select name="language" defaultValue="en"><option value="en">English</option><option value="sw">Kiswahili</option></select></label>
              </div>
              <label>Story body<textarea name="body" rows={10} required minLength={30} maxLength={100000} placeholder="Write the full story…" /></label>
              <button className="account-submit" disabled={saving}>{saving ? "Saving…" : "Save as draft"}</button>
            </form>
          </section>
          <section className="studio-panel article-panel">
            <div className="article-panel-heading"><div><p className="eyebrow">CONTENT</p><h2>Stories in progress</h2></div><span className="article-count">{articles.length}</span></div>
            <div className="article-filters">{["all","draft","review","published","archived"].map(status => <button key={status} type="button" className={selected === status ? "active" : ""} onClick={() => setSelected(status)}>{status === "all" ? "All" : status}</button>)}</div>
            {visibleArticles.length === 0 ? <div className="empty-articles"><span>✦</span><strong>No stories here yet</strong><p>New drafts and assigned stories will appear in this space.</p></div> :
              <div className="article-list">{visibleArticles.map(article => <article className="article-row" key={article.id}><div><h3>{article.title}</h3><p>{article.language.toUpperCase()} · Updated {new Date(article.updated_at).toLocaleDateString()}</p></div><div className="article-actions"><span className={`status-pill status-${article.status}`}>{article.status}</span>{user && ["admin","editor"].includes(user.role) && article.status !== "published" && <button type="button" onClick={() => updateStatus(article.id, "published")}>Publish</button>}{user?.role === "author" && article.status === "draft" && <button type="button" onClick={() => updateStatus(article.id, "review")}>Submit for review</button>}</div></article>)}</div>}
          </section>
        </div>
        {user && ["admin","editor"].includes(user.role) && <section className="studio-panel moderation-panel">
          <div className="article-panel-heading"><div><p className="eyebrow">COMMUNITY SAFETY</p><h2>Comment reports</h2></div><span className="article-count">{reports.length} open</span></div>
          {reports.length === 0 ? <p className="comments-empty">No open reports. Reader comments are visible immediately and can be moderated here.</p> :
            <div className="report-list">{reports.map(report => <article className="report-row" key={report.id}>
              <div><p className="report-context">{report.article_title} · Reported by {report.reporter_name}</p><p className="report-comment">“{report.comment_body}”</p><p className="report-reason">Reason: {report.reason}{report.details ? " · " + report.details : ""}</p></div>
              <div className="article-actions"><button type="button" onClick={() => resolveReport(report, "dismiss")}>Dismiss</button><button type="button" onClick={() => resolveReport(report, "hide")}>Hide comment</button></div>
            </article>)}</div>}
        </section>}
        <p className="studio-security">Publishing permissions are checked by the Cloudflare API. This workspace does not provide public role elevation.</p>
      </div>
    </main>
  );
}
