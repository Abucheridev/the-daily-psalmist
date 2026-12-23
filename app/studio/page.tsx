"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import BrandLogo from "../components/brand-logo";

type User = { id: string; fullName: string; username: string; role: string; preferredLanguage: string };
type Category = { id: string; name: string; slug: string };
type Article = { id: string; title: string; slug: string; excerpt?: string | null; body?: string; category_id?: string | null; status: string; language: string; updated_at: string };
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
  const [wordCount, setWordCount] = useState(0);
  const [bodyText, setBodyText] = useState("");
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [storyTitle, setStoryTitle] = useState("");
  const [storyExcerpt, setStoryExcerpt] = useState("");
  const [storyCategoryId, setStoryCategoryId] = useState("");
  const [storyLanguage, setStoryLanguage] = useState("en");
  const [activeTab, setActiveTab] = useState<"Home" | "Insert" | "Layout" | "Review" | "View">("Home");
  const [pageWidth, setPageWidth] = useState<"standard" | "wide" | "narrow">("standard");
  const [lineSpacing, setLineSpacing] = useState<"1.5" | "1.8" | "2">("1.8");
  const [textAlign, setTextAlign] = useState<"left" | "justify" | "center">("left");
  const [focusMode, setFocusMode] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState("");
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [mediaUsage, setMediaUsage] = useState<{bytes:number;objects:number;allowanceBytes:number;percent:number;warning:boolean} | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pendingInsertionRef = useRef<{start:number;end:number} | null>(null);

  async function load() {
    setBusy(true);
    try {
      const [meResponse, articleResponse, categoryResponse] = await Promise.all([
        fetch("/api/auth/me", { credentials: "same-origin" }),
        fetch("/api/editor/articles?includeContent=1", { credentials: "same-origin" }),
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
  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    const refresh = async () => { try { const response = await fetch("/api/admin/media-usage", { credentials: "same-origin" }); if (response.ok) { const data = await response.json() as {bytes:number;objects:number;allowanceBytes:number;percent:number;warning:boolean}; if (active) setMediaUsage(data); } } catch {} };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.role]);
  useEffect(() => () => { if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl); }, [videoPreviewUrl]);

  function formatText(before: string, after = before) {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart, end = editor.selectionEnd;
    const selectedText = bodyText.slice(start, end) || "your text";
    const next = bodyText.slice(0, start) + before + selectedText + after + bodyText.slice(end);
    setBodyText(next);
    setWordCount(next.trim() ? next.trim().split(/\s+/).length : 0);
    requestAnimationFrame(() => {
      editor.focus();
      const cursor = start + before.length + selectedText.length + after.length;
      editor.setSelectionRange(cursor, cursor);
    });
  }

  function insertLine(prefix: string) {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const lineStart = bodyText.lastIndexOf("\n", start - 1) + 1;
    const next = bodyText.slice(0, lineStart) + prefix + bodyText.slice(lineStart);
    setBodyText(next);
    setWordCount(next.trim() ? next.trim().split(/\s+/).length : 0);
    requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(start + prefix.length, start + prefix.length); });
  }

  function rememberInsertionPoint() {
    const editor = editorRef.current;
    if (!editor) return;
    pendingInsertionRef.current = { start: editor.selectionStart, end: editor.selectionEnd };
  }

  function insertAtPosition(value: string, position: {start:number;end:number}) {
    const editor = editorRef.current;
    if (!editor) return;
    const start = Math.max(0, Math.min(position.start, editor.value.length));
    const end = Math.max(start, Math.min(position.end, editor.value.length));
    const next = editor.value.slice(0, start) + value + editor.value.slice(end);
    setBodyText(next);
    setWordCount(next.trim() ? next.trim().split(/\s+/).length : 0);
    const cursor = start + value.length;
    requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(cursor, cursor); });
  }

  function insertAtCursor(value: string) {
    const editor = editorRef.current;
    if (!editor) return;
    insertAtPosition(value, { start: editor.selectionStart, end: editor.selectionEnd });
  }

  function insertAtSavedPosition(value: string) {
    const editor = editorRef.current;
    if (!editor) return;
    const position = pendingInsertionRef.current || { start: editor.selectionStart, end: editor.selectionEnd };
    insertAtPosition(value, position);
    pendingInsertionRef.current = null;
  }

  function insertLink() {
    const label = window.prompt("Link text (for example: Read the report)", "Read more");
    if (label === null) return;
    const url = window.prompt("Paste the full https:// link");
    if (!url) return;
    if (!/^https?:\/\//i.test(url.trim())) { setMessage("Please use a complete http:// or https:// link."); return; }
    insertAtCursor(`[${label.trim() || url.trim()}](${url.trim()})`);
  }

  function insertImage() {
    const url = window.prompt("Paste the image URL (https://)");
    if (!url) return;
    if (!/^https?:\/\//i.test(url.trim())) { setMessage("Please use a complete http:// or https:// image URL."); return; }
    const alt = window.prompt("Describe the image for accessibility", "Story image") || "Story image";
    insertAtCursor(`![${alt.trim()}](${url.trim()})`);
  }

  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    const selectedFiles = Array.from(files);
    if (selectedFiles.length > 8) {
      setMessage("Select up to 8 images at a time.");
      if (imageInputRef.current) imageInputRef.current.value = "";
      return;
    }

    const insertedImages: string[] = [];
    setUploadingImages(true);
    setMessage("");
    try {
      for (let index = 0; index < selectedFiles.length; index++) {
        const file = selectedFiles[index];
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
          throw new Error(file.name + " is not a JPEG, PNG or WebP image.");
        if (file.size > 5 * 1024 * 1024)
          throw new Error(file.name + " is larger than the 5 MB limit.");

        setUploadProgress("Uploading image " + (index + 1) + " of " + selectedFiles.length + "…");
        const response = await fetch("/api/editor/media", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": file.type },
          body: file,
        });
        const result: any = await response.json();
        if (!response.ok) throw new Error(result.error || "Image upload failed.");

        const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Story image";
        insertedImages.push("![" + alt + "](" + result.url + ")");
      }
      setMessage(insertedImages.length + " image(s) uploaded and inserted into your story.");
    } catch (error) {
      setMessage((error instanceof Error ? error.message : "Image upload failed.") +
        (insertedImages.length ? " " + insertedImages.length + " uploaded image(s) were inserted." : ""));
    } finally {
      if (insertedImages.length) insertAtSavedPosition("\n\n" + insertedImages.join("\n\n") + "\n\n");
      setUploadingImages(false);
      setUploadProgress("");
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  function selectVideo(file: File | null) {
    if (!file) return;
    if (file.type !== "video/mp4") { setMessage("Choose an MP4 video."); return; }
    if (file.size > 10 * 1024 * 1024) { setMessage("The video exceeds the 10 MB limit."); return; }
    setSelectedVideo(file); setVideoDuration(null); setVideoPreviewUrl(URL.createObjectURL(file)); setMessage("Preview the video below. It must be 90 seconds or shorter before upload.");
  }

  async function uploadVideo() {
    if (!selectedVideo || videoDuration === null) { setMessage("Wait for the video preview to load before uploading."); return; }
    if (!Number.isFinite(videoDuration) || videoDuration <= 0 || videoDuration > 90) { setMessage("Videos must be 90 seconds or shorter."); return; }
    if (selectedVideo.size > 10 * 1024 * 1024) { setMessage("The video exceeds the 10 MB limit."); return; }
    setUploadingVideo(true); setUploadProgress("Uploading video…"); setMessage("");
    try {
      const response = await fetch("/api/editor/video", { method: "POST", credentials: "same-origin", headers: { "content-type": "video/mp4" }, body: selectedVideo });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Video upload failed.");
      insertAtSavedPosition("\n\n![" + selectedVideo.name.replace(/\.[^.]+$/, "").replace(/[-_\[\]()]+/g, " ") + "](" + result.url + ")\n\n");
      setMessage("Video uploaded and inserted. It will appear in the published story.");
      setSelectedVideo(null); setVideoDuration(null); setVideoPreviewUrl("");
      if (user?.role === "admin") { const usage = await fetch("/api/admin/media-usage", { credentials: "same-origin" }); if (usage.ok) setMediaUsage(await usage.json()); }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Video upload failed."); }
    finally { setUploadingVideo(false); setUploadProgress(""); if (videoInputRef.current) videoInputRef.current.value = ""; }
  }

  function insertVideo(provider: "youtube" | "facebook" | "tiktok") {
    const labels = { youtube: "YouTube", facebook: "Facebook", tiktok: "TikTok" };
    const url = window.prompt("Paste the full public " + labels[provider] + " video URL");
    if (!url) return;
    try {
      const parsed = new URL(url.trim());
      const host = parsed.hostname.toLowerCase().replace("www.", "");
      const parts = parsed.pathname.split("/").filter(Boolean);
      let valid = false;
      if (provider === "youtube") {
        const id = host === "youtu.be" ? parts[0] : parsed.searchParams.get("v") || (["shorts", "live", "embed"].includes(parts[0]) ? parts[1] : "");
        valid = ["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host) && /^[A-Za-z0-9_-]{11}$/.test(id || "");
      } else if (provider === "facebook") {
        valid = ["facebook.com", "m.facebook.com", "fb.watch"].includes(host) && (host === "fb.watch" || ["watch", "videos", "reel", "reels"].some(part => parts.includes(part)));
      } else {
        const videoIndex = parts.indexOf("video");
        valid = ["tiktok.com", "m.tiktok.com"].includes(host) && parts[0]?.startsWith("@") && videoIndex >= 1 && /^\d{10,25}$/.test(parts[videoIndex + 1] || "");
      }
      if (!valid || parsed.protocol !== "https:") throw new Error("unsupported");
      const newline = String.fromCharCode(10);
      insertAtCursor(newline + newline + "@[" + provider + "](" + parsed.toString() + ")" + newline + newline);
      setMessage(labels[provider] + " video embed added. It will appear in the published story.");
    } catch {
      setMessage("That does not look like a supported public " + labels[provider] + " video link. Use the full https:// video URL.");
    }
  }

  async function createArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      title: storyTitle.trim(), excerpt: storyExcerpt.trim(), body: bodyText.trim(),
      categoryId: storyCategoryId || null, language: storyLanguage,
    };
    try {
      const response = await fetch(editingArticleId ? `/api/editor/articles/${editingArticleId}` : "/api/editor/articles", {
        method: editingArticleId ? "PATCH" : "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      const result: any = await response.json();
      if (!response.ok) throw new Error(result.error || "Article could not be saved.");
      form.reset(); setBodyText(""); setWordCount(0); setStoryTitle(""); setStoryExcerpt("");
      setStoryCategoryId(""); setStoryLanguage("en"); setEditingArticleId(null);
      setMessage(editingArticleId ? "Changes saved. Your published story remains published." : "Draft saved. It has not been published.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save draft."); }
    finally { setSaving(false); }
  }

  function editArticle(article: Article) {
    setEditingArticleId(article.id);
    setStoryTitle(article.title || "");
    setStoryExcerpt(article.excerpt || "");
    setBodyText(article.body || "");
    setWordCount(article.body?.trim() ? article.body.trim().split(/\\s+/).length : 0);
    setStoryCategoryId(article.category_id || "");
    setStoryLanguage(article.language || "en");
    setMessage(`Editing: ${article.title}. Save changes to update this story.`);
    setActiveTab("Home");
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(() => editorRef.current?.focus());
  }

  function cancelEditing() {
    setEditingArticleId(null); setStoryTitle(""); setStoryExcerpt(""); setBodyText(""); setWordCount(0);
    setStoryCategoryId(""); setStoryLanguage("en"); setMessage("Editing cancelled. Your saved article was not changed.");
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
        <a className="brand" href="/"><BrandLogo /></a>
        <div className="studio-user"><span>{user?.fullName} · {user?.role === "author" ? "Writer/Editor" : user?.role}</span>{user?.role === "admin" && <a href="/studio/advertising">Advertising</a>}<button type="button" onClick={logout}>Sign out</button></div>
      </header>
      {user?.role === "admin" && <section className="studio-panel media-usage-panel"><div className="article-panel-heading"><div><p className="eyebrow">CLOUDFLARE R2</p><h2>Media storage</h2></div><span className="article-count">{mediaUsage ? mediaUsage.objects + " files" : "Loading…"}</span></div>{mediaUsage ? <><div className="media-usage-track"><span style={{ width: mediaUsage.percent + "%" }} /></div><p>{(mediaUsage.bytes / 1_000_000_000).toFixed(3)} GB currently stored (free tier reference: 10 GB-month; {mediaUsage.percent.toFixed(1)}%).</p>{mediaUsage.warning && <p className="media-usage-warning" role="alert">Storage is approaching 9 GB. Review and remove unused media before uploading more.</p>}</> : <p>Storage usage could not be loaded yet.</p>}</section>}
      <div className="studio-content studio-word-content">
        <div className="studio-heading"><div><p className="eyebrow">NEWSROOM</p><h1>Writer's room</h1><p>A focused writing space for stories that deserve more than a headline.</p></div><span className="role-pill">{user?.role === "author" ? "Writer/Editor" : user?.role}</span></div>
        {message && <p className="studio-message" role="status">{message}</p>}
        <div className={`word-workspace ${focusMode ? "word-focus-mode" : ""}`}>
          <section className="word-document-panel">
            <div className="word-ribbon-top">
              <div className="word-ribbon-brand"><BrandLogo compact /><div><strong>Document editor</strong><small>THE DAILY PSALMIST</small></div></div>
              <div className="word-save-state"><span className="word-save-dot" /> {editingArticleId ? "Editing existing story" : "New document · Not yet saved"}</div>
            </div>
            <div className="word-tabs" role="tablist" aria-label="Document tools">{(["Home", "Insert", "Layout", "Review", "View"] as const).map(tab => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>{tab}</button>)}</div>
            <form onSubmit={createArticle}>
              {activeTab === "Home" && <div className="word-toolbar" aria-label="Text formatting toolbar">
                <div className="word-tool-group">
                  <label className="word-select-label">Font <select aria-label="Font" defaultValue="Georgia"><option>Georgia</option><option>Arial</option><option>Times New Roman</option><option>Verdana</option></select></label>
                  <label className="word-select-label">Size <select aria-label="Font size" defaultValue="12"><option>10</option><option>11</option><option>12</option><option>14</option><option>16</option><option>18</option><option>24</option></select></label>
                </div>
                <div className="word-tool-group">
                  <button type="button" title="Bold" onClick={() => formatText("**")}><b>B</b></button>
                  <button type="button" title="Italic" onClick={() => formatText("*")}><i>I</i></button>
                  <button type="button" title="Underline" onClick={() => formatText("++", "++")}>U</button>
                  <span className="word-tool-divider" />
                  <button type="button" title="Heading" onClick={() => insertLine("## ")}>H</button>
                  <button type="button" title="Quote" onClick={() => insertLine("> ")}>❝</button>
                  <button type="button" title="Bullet list" onClick={() => insertLine("• ")}>☷</button>
                  <button type="button" title="Numbered list" onClick={() => insertLine("1. ")}>1.</button>
                </div>
                <div className="word-tool-group">
                  <button type="button" title="Undo" onClick={() => editorRef.current?.focus()}>↶</button>
                  <button type="button" title="Redo" onClick={() => editorRef.current?.focus()}>↷</button>
                </div>
              </div>}
              {activeTab === "Insert" && <div className="word-tab-panel word-insert-panel" role="tabpanel" aria-label="Insert tools">
                <div className="word-tool-group">
                  <button type="button" onClick={insertLink}>↗ Link</button>
                  <button type="button" onClick={insertImage}>▧ Image URL</button>
                  <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={event => { void uploadImages(event.target.files); }} />
                  <button type="button" disabled={uploadingImages || uploadingVideo} onPointerDown={rememberInsertionPoint} onClick={() => imageInputRef.current?.click()}>{uploadingImages ? "Uploading…" : "▧ Upload images"}</button>
                  <input ref={videoInputRef} type="file" accept="video/mp4,.mp4" hidden onChange={event => selectVideo(event.target.files?.[0] || null)} />
                  <button type="button" disabled={uploadingVideo || uploadingImages} onPointerDown={rememberInsertionPoint} onClick={() => videoInputRef.current?.click()}>▶ Upload MP4 video</button>
                  <button type="button" onClick={() => insertVideo("youtube")}>▶ YouTube</button>
                  <button type="button" onClick={() => insertVideo("facebook")}>f Facebook</button>
                  <button type="button" onClick={() => insertVideo("tiktok")}>♪ TikTok</button>
                </div>
                <div className="word-tool-group">
                  <button type="button" onClick={() => insertAtCursor("\n---\n")}>Horizontal line</button>
                  <button type="button" onClick={() => insertAtCursor("\n| Heading 1 | Heading 2 |\n| --- | --- |\n| Detail | Detail |\n")}>Table</button>
                </div>
                {uploadProgress && <p className="word-upload-status" role="status">{uploadProgress}</p>}
                {videoPreviewUrl && selectedVideo && <div className="video-upload-preview"><video src={videoPreviewUrl} controls playsInline preload="metadata" onLoadedMetadata={event => { const duration = event.currentTarget.duration; setVideoDuration(duration); if (duration > 90) setMessage("This video is " + Math.ceil(duration) + " seconds. The maximum is 90 seconds."); }} /><p>{selectedVideo.name} · {(selectedVideo.size / (1024 * 1024)).toFixed(2)} MB · {videoDuration === null ? "Checking duration…" : Math.ceil(videoDuration) + " seconds"}</p><div><button type="button" disabled={uploadingVideo || videoDuration === null || !Number.isFinite(videoDuration) || videoDuration <= 0 || videoDuration > 90} onClick={() => void uploadVideo()}>{uploadingVideo ? "Uploading…" : "Upload and insert video"}</button><button type="button" disabled={uploadingVideo} onClick={() => { setSelectedVideo(null); setVideoDuration(null); setVideoPreviewUrl(""); }}>Remove</button></div></div>}
                <p>Place your cursor in the story first; uploaded media is inserted at that exact position. Images: up to 8 at a time, 5 MB each. Direct video: MP4 only, maximum 10 MB and 90 seconds. Preview each video before uploading. YouTube, Facebook and TikTok embeds remain available.</p>
              </div>}
              {activeTab === "Layout" && <div className="word-tab-panel word-layout-tools" role="tabpanel" aria-label="Layout tools"><label>Page width<select value={pageWidth} onChange={event => setPageWidth(event.target.value as typeof pageWidth)}><option value="narrow">Narrow</option><option value="standard">Standard</option><option value="wide">Wide</option></select></label><label>Line spacing<select value={lineSpacing} onChange={event => setLineSpacing(event.target.value as typeof lineSpacing)}><option value="1.5">1.5</option><option value="1.8">1.8</option><option value="2">Double</option></select></label><label>Paragraph alignment<select value={textAlign} onChange={event => setTextAlign(event.target.value as typeof textAlign)}><option value="left">Left</option><option value="justify">Justified</option><option value="center">Centered</option></select></label></div>}
              {activeTab === "Review" && <div className="word-tab-panel word-review-tools" role="tabpanel" aria-label="Review tools"><div><strong>{wordCount}</strong><span>Words</span></div><div><strong>{bodyText.length}</strong><span>Characters</span></div><div><strong>{Math.max(1, Math.ceil(wordCount / 200))}</strong><span>Min. read</span></div><p>Editorial check: verify names, dates, figures and source links before publishing. Read the story once for clarity and once for accuracy.</p></div>}
              {activeTab === "View" && <div className="word-tab-panel word-view-tools" role="tabpanel" aria-label="View tools"><button type="button" aria-pressed={focusMode} onClick={() => setFocusMode(value => !value)}>{focusMode ? "Exit focus mode" : "Focus mode"}</button><span>{focusMode ? "The writing guide and story list are hidden." : "Show the document on its normal workspace."}</span></div>}
              <div className="word-meta-fields">
                <label>Category<select name="categoryId" value={storyCategoryId} onChange={event => setStoryCategoryId(event.target.value)}><option value="">Choose section</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                <label>Language<select name="language" value={storyLanguage} onChange={event => setStoryLanguage(event.target.value)}><option value="en">English</option><option value="sw">Kiswahili</option></select></label>
              </div>
              <div className="word-page-wrap">
                <div className={`word-page word-page-${pageWidth}`}>
                  <input className="word-title-input" name="title" value={storyTitle} onChange={event => setStoryTitle(event.target.value)} required minLength={5} maxLength={180} placeholder="Untitled story" aria-label="Story headline" />
                  <textarea className="word-subtitle-input" name="excerpt" value={storyExcerpt} onChange={event => setStoryExcerpt(event.target.value)} rows={2} maxLength={500} placeholder="Add a short summary or standfirst (optional)" aria-label="Story summary" />
                  <div className="word-author-line">By {user?.fullName || "Your name"} · The Daily Psalmist</div>
                  <div className="word-page-rule" />
                  <textarea ref={editorRef} className="word-writing-canvas" style={{ lineHeight: lineSpacing, textAlign }} value={bodyText} onChange={event => { const value = event.target.value; setBodyText(value); setWordCount(value.trim() ? value.trim().split(/\s+/).length : 0); }} required minLength={30} maxLength={100000} placeholder="Begin your story here…&#10;&#10;Write clearly. Verify facts. Give readers the context they need." aria-label="Story body" />
                </div>
              </div>
              <div className="word-statusbar"><span>English (Kenya)</span><span>{wordCount} words</span><span>{bodyText.length} characters</span><span>Draft mode</span></div>
              <div className="word-actions"><p>{editingArticleId ? "Save your changes to update this story. Published stories stay live." : "Save a draft at any time, then publish your own story directly when it is ready."}</p><div className="word-action-buttons">{editingArticleId && <button type="button" className="word-cancel-edit" onClick={cancelEditing}>Cancel editing</button>}<button className="account-submit" disabled={saving}>{saving ? "Saving document…" : editingArticleId ? "Save changes" : "Save draft"}</button></div></div>
            </form>
          </section>
          <aside className="word-side-panel">
            <section className="studio-panel"><p className="eyebrow">WRITING GUIDE</p><h2>Before you publish</h2><ul><li>Verify names, dates and figures.</li><li>Separate confirmed facts from claims.</li><li>Include useful context and relevant sources.</li><li>Use a clear headline and concise opening.</li></ul></section>
            <section className="studio-panel"><p className="eyebrow">YOUR STORIES</p><h2>Stories in progress</h2><div className="article-filters">{["all","draft","review","published","archived"].map(status => <button key={status} type="button" className={selected === status ? "active" : ""} onClick={() => setSelected(status)}>{status === "all" ? "All" : status}</button>)}</div>
              <span className="article-count">{articles.length} stories</span>
              {visibleArticles.length === 0 ? <div className="empty-articles"><strong>No stories here yet</strong><p>Your drafts and submitted stories will appear here.</p></div> : <div className="article-list">{visibleArticles.map(article => <article className="article-row" key={article.id}><div><h3>{article.title}</h3><p>{article.language.toUpperCase()} · {new Date(article.updated_at).toLocaleDateString()}</p></div><div className="article-actions"><span className={`status-pill status-${article.status}`}>{article.status}</span>{article.status === "published" && <a className="article-view-link" href={`/story/${article.slug}`} target="_blank" rel="noreferrer">View live</a>}<button type="button" onClick={() => editArticle(article)}>Edit</button>{user?.role === "author" && ["draft","review"].includes(article.status) && <button type="button" onClick={() => updateStatus(article.id, "published")}>Publish</button>}{user?.role === "author" && article.status === "published" && <button type="button" onClick={() => updateStatus(article.id, "draft")}>Unpublish</button>}{user && ["admin","editor"].includes(user.role) && article.status !== "published" && <button type="button" onClick={() => updateStatus(article.id, "published")}>Publish</button>}</div></article>)}</div>}
            </section>
          </aside>
        </div>
        {user && ["admin","editor"].includes(user.role) && <section className="studio-panel moderation-panel"><div className="article-panel-heading"><div><p className="eyebrow">COMMUNITY SAFETY</p><h2>Comment reports</h2></div><span className="article-count">{reports.length} open</span></div>{reports.length === 0 ? <p className="comments-empty">No open reports.</p> : <div className="report-list">{reports.map(report => <article className="report-row" key={report.id}><div><p className="report-context">{report.article_title} · Reported by {report.reporter_name}</p><p className="report-comment">“{report.comment_body}”</p><p className="report-reason">Reason: {report.reason}{report.details ? " · " + report.details : ""}</p></div><div className="article-actions"><button type="button" onClick={() => resolveReport(report, "dismiss")}>Dismiss</button><button type="button" onClick={() => resolveReport(report, "hide")}>Hide comment</button></div></article>)}</div>}</section>}
        <p className="studio-security">Writer/Editor permissions are enforced by the Cloudflare API. Contributors can publish and manage their own stories; administrator access remains restricted.</p>
      </div>
    </main>
  );
}
