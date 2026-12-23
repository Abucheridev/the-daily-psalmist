"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import SiteHeader from "../../components/site-header";
import SiteFooter from "../../components/site-footer";
import StoryFeed from "../../components/story-feed";

type Category = { name: string; slug: string; description?: string | null };

export default function SectionPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params.slug || "").toLowerCase();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/categories")
      .then(async response => response.ok ? await response.json() as { categories?: Category[] } : { categories: [] })
      .then(data => setCategories(data.categories || []))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  const section = categories.find(category => category.slug === slug);
  return (
    <main className="public-page">
      <SiteHeader />
      {loading ? <section className="section-not-found"><p>Loading section…</p></section> :
        section ? <StoryFeed category={section.slug} heading={section.name} description={section.description || "The latest stories in this section."} /> :
        <section className="section-not-found"><h1>Section not found</h1><p>This section may have been renamed or removed.</p><a href="/news">Browse latest news</a></section>}
      <SiteFooter />
    </main>
  );
}
