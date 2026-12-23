"use client";

import { useParams } from "next/navigation";
import SiteHeader from "../../components/site-header";
import SiteFooter from "../../components/site-footer";
import StoryFeed from "../../components/story-feed";

const sections: Record<string, { name: string; description: string }> = {
  kenya: { name: "Kenya", description: "News and developments across the country." },
  africa: { name: "Africa", description: "Stories shaping the continent." },
  world: { name: "World", description: "Global events and perspectives." },
  business: { name: "Business", description: "Markets, enterprise and the economy." },
  technology: { name: "Technology", description: "Innovation and the digital world." },
  sports: { name: "Sports", description: "Kenyan and global sport." },
  "pep-talk": { name: "Pep Talk", description: "Ideas, perspective and inspiration." },
};

export default function SectionPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params.slug || "").toLowerCase();
  const section = sections[slug];
  return <main className="public-page"><SiteHeader />{section ? <StoryFeed category={slug} heading={section.name} description={section.description} /> : <section className="section-not-found"><h1>Section not found</h1><p>Choose a section from the main menu.</p><a href="/news">Browse latest news</a></section>}<SiteFooter /></main>;
}
