"use client";
import CommentSection from "../../components/comment-section";
import AdSlot from "../../components/ad-slot";
import BrandLogo from "../../components/brand-logo";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Story = {
  id: string; title: string; slug: string; excerpt: string | null; body: string;
  featured_image_url: string | null; video_url: string | null; external_link: string | null;
  language: string; published_at: string; views_count: number;
  category_name: string | null; author_name: string | null;
};


function renderInline(text: string) {
  return text.split(/(!?\[[^\]]*\]\(https?:\/\/[^)\s]+\)|\*\*.*?\*\*|~~.*?~~|~~.*?~~|\*.*?\*|\+\+.*?\+\+)/g).map((part, index) => {
    const image = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/);
    if (image) {
      let isUploadedVideo = false;
      try { isUploadedVideo = new URL(image[2]).pathname.toLowerCase().endsWith(".mp4"); } catch {}
      if (isUploadedVideo) return <div className="story-video-embed story-uploaded-video" key={index}><video src={image[2]} controls playsInline preload="metadata" aria-label={image[1] || "Story video"} /></div>;
      return <img key={index} src={image[2]} alt={image[1]} loading="lazy" />;
    };
    const link = part.match(/^\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("++") && part.endsWith("++")) return <u key={index}>{part.slice(2, -2)}</u>;
    if (part.startsWith("~~") && part.endsWith("~~")) return <s key={index}>{part.slice(2, -2)}</s>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function videoEmbed(block: string) {
  const match = block.match(/^@\[([a-z]+)\]\((https:\/\/[^)\s]+)\)$/i);
  if (!match || !["youtube", "facebook", "tiktok"].includes(match[1].toLowerCase())) return null;
  const provider = match[1].toLowerCase();
  let source = "";
  let title = "";
  try {
    const url = new URL(match[2]);
    const host = url.hostname.toLowerCase().replace("www.", "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (provider === "youtube" && ["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
      const id = host === "youtu.be" ? parts[0] : url.searchParams.get("v") || (["shorts", "live", "embed"].includes(parts[0]) ? parts[1] : "");
      if (/^[A-Za-z0-9_-]{11}$/.test(id || "")) { source = "https://www.youtube-nocookie.com/embed/" + id; title = "YouTube video"; }
    } else if (provider === "facebook" && ["facebook.com", "m.facebook.com", "fb.watch"].includes(host)) {
      if (host === "fb.watch" || ["watch", "videos", "reel", "reels"].some(part => parts.includes(part))) {
        source = "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(url.toString()) + "&show_text=false";
        title = "Facebook video";
      }
    } else if (provider === "tiktok" && ["tiktok.com", "m.tiktok.com"].includes(host)) {
      const videoIndex = parts.indexOf("video");
      const id = videoIndex >= 1 ? parts[videoIndex + 1] : "";
      if (/^\d{10,25}$/.test(id || "")) { source = "https://www.tiktok.com/player/v1/" + id; title = "TikTok video"; }
    }
  } catch { return null; }
  if (!source) return null;
  return <div className={"story-video-embed story-video-" + provider}><iframe src={source} title={title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>;
}

function renderStoryBody(body: string) {
  return body.split(/\n{2,}/).map((block, index) => {
    const line = block.trim();
    if (!line) return null;
    const embeddedVideo = videoEmbed(line);
    if (embeddedVideo) return <div key={index}>{embeddedVideo}</div>;
    if (line === "---") return <hr key={index} />;
    if (line.startsWith("|")) {
      const rows = line.split("\n").filter(row => row.trim().startsWith("|")).map(row => row.split("|").slice(1, -1).map(cell => cell.trim()));
      const dataRows = rows.filter(row => !row.every(cell => /^:?-{3,}:?$/.test(cell)));
      if (dataRows.length) return <table key={index}><tbody>{dataRows.map((row, rowIndex) => {
        const Cell = rowIndex === 0 ? "th" : "td";
        return <tr key={rowIndex}>{row.map((cell, cellIndex) => <Cell key={cellIndex}>{renderInline(cell)}</Cell>)}</tr>;
      })}</tbody></table>;
    }
    const lines = line.split("\n");
    if (lines.every(row => row.startsWith("- "))) return <ul key={index}>{lines.map((row, rowIndex) => <li key={rowIndex}>{renderInline(row.slice(2))}</li>)}</ul>;
    if (lines.every(row => /^\d+\. /.test(row))) return <ol key={index}>{lines.map((row, rowIndex) => <li key={rowIndex}>{renderInline(row.replace(/^\d+\. /, ""))}</li>)}</ol>;
    if (line.startsWith("## ")) return <h2 key={index}>{renderInline(line.slice(3))}</h2>;
    if (line.startsWith("> ")) return <blockquote key={index}>{renderInline(line.slice(2))}</blockquote>;
    if (line.startsWith("• ")) return <p className="story-list-item" key={index}>• {renderInline(line.slice(2))}</p>;
    if (/^\d+\. /.test(line)) return <p className="story-list-item" key={index}>{line.match(/^\d+\. /)?.[0]}{renderInline(line.replace(/^\d+\. /, ""))}</p>;
    return <p key={index}>{renderInline(line)}</p>;
  });
}

export default function StoryPage() {
  const params = useParams<{ slug: string }>();
  const [story, setStory] = useState<Story | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/articles/${encodeURIComponent(params.slug)}`)
      .then(async response => {
        const data: any = await response.json();
        if (!response.ok) throw new Error(data.error || "This story could not be found.");
        setStory(data.article);
      })
      .catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load this story."))
      .finally(() => setLoading(false));
  }, [params.slug]);

  if (loading) return <main className="story-shell"><p className="stories-state">Loading story…</p></main>;
  if (error || !story) return <main className="story-shell"><a className="account-back" href="/">← The Daily Psalmist</a><div className="story-error"><p className="eyebrow">STORY UNAVAILABLE</p><h1>We couldn't find that story.</h1><p>{error || "It may have been moved or is no longer published."}</p><a href="/">Return to the homepage</a></div></main>;

  return (
    <main className="story-shell">
      <header className="story-header"><a className="brand" href="/"><BrandLogo /></a><a href="/account">Reader account ↗</a></header>
      <article className="story-article">
        <a className="story-back" href="/">← Back to homepage</a>
        <p className="eyebrow">{story.category_name || "LATEST"} · {story.language.toUpperCase()}</p>
        <h1>{story.title}</h1>
        {story.excerpt && <p className="story-excerpt">{story.excerpt}</p>}
        <p className="story-byline">By {story.author_name || "The Daily Psalmist"} · {new Date(story.published_at).toLocaleDateString()} · {story.views_count.toLocaleString()} views</p>
        <AdSlot placement="story_inline" />
        {story.featured_image_url && <img className="story-feature-image" src={story.featured_image_url} alt="" />}
        {story.video_url && <p className="story-video-link"><a href={story.video_url} target="_blank" rel="noreferrer">Watch the related video ↗</a></p>}
        <div className="story-body">{renderStoryBody(story.body)}</div>
        <CommentSection slug={params.slug} />
        {story.external_link && <p className="story-source"><a href={story.external_link} target="_blank" rel="noreferrer">Read the related source ↗</a></p>}
        <div className="story-end"><span>✦</span><p>Thank you for reading The Daily Psalmist.</p><a href="/account">Join the reader community ↗</a></div>
      </article>
      <footer className="site-footer"><a className="footer-brand" href="/"><BrandLogo /></a><span>Stories Beyond Headlines</span><span>© {new Date().getFullYear()} The Daily Psalmist</span></footer>
    </main>
  );
}
