"use client";

import { useEffect, useState } from "react";

type Story = {
  id: string; title: string; slug: string; excerpt: string | null;
  featured_image_url: string | null; language: string; published_at: string;
  category_name: string | null; author_name: string | null;
};

export default function StoryFeed({ category, heading, description }: { category?: string; heading: string; description: string }) {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const query = new URLSearchParams({ limit: "30" });
    if (category) query.set("category", category);
    fetch("/api/articles?" + query.toString())
      .then(async response => { if (!response.ok) throw new Error("Stories are temporarily unavailable."); return (await response.json()) as { articles?: Story[] }; })
      .then(data => setStories(data.articles || []))
      .catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load stories."))
      .finally(() => setLoading(false));
  }, [category]);
  return (
    <section className="latest-stories section-feed">
      <div className="section-heading"><p className="eyebrow">THE DAILY PSALMIST · NEWSROOM</p><h1>{heading}</h1><p>{description}</p></div>
      {loading ? <p className="stories-state">Loading stories…</p> :
        error ? <p className="stories-state">{error}</p> :
        stories.length === 0 ? <div className="stories-empty"><span className="eyebrow">COMING INTO FOCUS</span><h2>No stories published in this section yet.</h2><p>New reporting will appear here as soon as it is published.</p><a className="primary-link" href="/news">Browse all news</a></div> :
        <div className="latest-grid">{stories.map(story => (
          <article className="latest-card" key={story.id}>
            {story.featured_image_url ? <a href={"/story/" + encodeURIComponent(story.slug)} className="latest-image"><img src={story.featured_image_url} alt="" loading="lazy" /></a> : <div className="latest-image latest-image-empty"><span>DP</span></div>}
            <div className="latest-card-copy"><p className="latest-meta">{story.category_name || "Latest"} · {story.language.toUpperCase()}</p>
              <h2><a href={"/story/" + encodeURIComponent(story.slug)}>{story.title}</a></h2>
              {story.excerpt && <p>{story.excerpt}</p>}
              <span className="latest-byline">{story.author_name || "The Daily Psalmist"} · {new Date(story.published_at).toLocaleDateString()}</span>
            </div>
          </article>
        ))}</div>}
    </section>
  );
}
