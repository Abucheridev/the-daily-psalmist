"use client";

import { useEffect, useState } from "react";

type Story = {
  id: string; title: string; slug: string; excerpt: string | null;
  featured_image_url: string | null; language: string; published_at: string;
  category_name: string | null; author_name: string | null;
};

export default function LatestStories() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/articles?limit=6")
      .then(async response => {
        if (!response.ok) throw new Error("Stories are temporarily unavailable.");
        const data: any = await response.json();
        setStories(data.articles || []);
      })
      .catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load stories."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="latest-stories" id="latest">
      <div className="section-heading">
        <p className="eyebrow">THE NEWSROOM</p>
        <h2>Latest stories.</h2>
        <p>Reporting and perspectives from the stories shaping our world.</p>
      </div>
      {loading ? <p className="stories-state">Loading the latest stories…</p> :
        error ? <p className="stories-state">{error}</p> :
        stories.length === 0 ? <div className="stories-empty"><span className="eyebrow">COMING INTO FOCUS</span><h3>Our newsroom is getting ready.</h3><p>New reporting will appear here as stories are published.</p></div> :
        <div className="latest-grid">{stories.map(story => (
          <article className="latest-card" key={story.id}>
            {story.featured_image_url ? <a href={`/story/${encodeURIComponent(story.slug)}`} className="latest-image"><img src={story.featured_image_url} alt="" loading="lazy" /></a> : <div className="latest-image latest-image-empty"><span>DP</span></div>}
            <div className="latest-card-copy">
              <p className="latest-meta">{story.category_name || "Latest"} · {story.language.toUpperCase()}</p>
              <h3><a href={`/story/${encodeURIComponent(story.slug)}`}>{story.title}</a></h3>
              {story.excerpt && <p>{story.excerpt}</p>}
              <span className="latest-byline">{story.author_name || "The Daily Psalmist"} · {new Date(story.published_at).toLocaleDateString()}</span>
            </div>
          </article>
        ))}</div>}
    </section>
  );
}
