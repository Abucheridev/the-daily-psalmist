import SiteHeader from "./components/site-header";
import SiteFooter from "./components/site-footer";
import LatestStories from "./components/latest-stories";
import AdSlot from "./components/ad-slot";

export default function HomePage() {
  return (
    <main className="public-page">
      <SiteHeader />
      <section className="hero">
        <p className="eyebrow">INFORM · UNDERSTAND · ENGAGE</p>
        <h1>Stories beyond<br /><em>the headlines.</em></h1>
        <p className="hero-copy">A fresh perspective on the stories shaping Kenya, Africa and our world. Clear reporting, useful context and conversations that matter.</p>
        <div className="hero-actions"><a className="primary-link" href="/news">Explore the newsroom <span aria-hidden="true">→</span></a><a className="secondary-link" href="/account">Reader sign in <span aria-hidden="true">↗</span></a></div>
        <div className="hero-note"><span className="status-dot" /><span>Stories that inform, explain and engage</span></div>
      </section>
      <AdSlot placement="home_top" />
      <LatestStories />
      <section className="home-discover"><p className="eyebrow">EXPLORE THE PUBLICATION</p><h2>Choose what you want to read.</h2><p>Use the menu to open a section. Each section has its own page, with no unrelated content mixed in.</p><a className="primary-link" href="/section/kenya">Explore sections <span aria-hidden="true">→</span></a></section>
      <SiteFooter />
    </main>
  );
}
