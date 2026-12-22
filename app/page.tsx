import LatestStories from "./components/latest-stories";
import AdSlot from "./components/ad-slot";

const sections = [
  { name: "Kenya", detail: "News and developments across the country" },
  { name: "Africa", detail: "Stories shaping the continent" },
  { name: "World", detail: "Global events and perspectives" },
  { name: "Business", detail: "Markets, enterprise and the economy" },
  { name: "Technology", detail: "Innovation and the digital world" },
  { name: "Sports", detail: "European football, Kenyan and global sport" },
  { name: "Pep Talk", detail: "Ideas, perspective and inspiration" },
];

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="/" aria-label="The Daily Psalmist home">
          <span className="brand-mark">DP</span>
          <span>
            <strong>The Daily Psalmist</strong>
            <small>STORIES BEYOND HEADLINES</small>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#sections">Explore</a>
          <a href="#about">About</a>
          <a href="/account">Reader account</a>
        </nav>
      </header>

      <section className="hero">
        <p className="eyebrow">INFORM · UNDERSTAND · ENGAGE</p>
        <h1>Stories beyond<br /><em>the headlines.</em></h1>
        <p className="hero-copy">
          A fresh perspective on the stories shaping Kenya, Africa and our world.
          Clear reporting, useful context and conversations that matter.
        </p>
        <div className="hero-actions"><a className="primary-link" href="#sections">Explore our coverage <span aria-hidden="true">→</span></a><a className="secondary-link" href="/account">Reader sign in <span aria-hidden="true">↗</span></a></div>
        <div className="hero-note">
          <span className="status-dot" />
          <span>New platform in development</span>
        </div>
      </section>

      <AdSlot placement="home_top" />
      <LatestStories />
      <AdSlot placement="home_inline" />

      <section className="coverage" id="sections">
        <div className="section-heading">
          <p className="eyebrow">WHAT WE COVER</p>
          <h2>Look beyond the noise.</h2>
          <p>Explore the topics that inform, challenge and move our communities.</p>
        </div>
        <div className="section-grid">
          {sections.map((section, index) => (
            <article className="section-card" key={section.name}>
              <span className="section-number">{String(index + 1).padStart(2, "0")}</span>
              <h3>{section.name}</h3>
              <p>{section.detail}</p>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section className="about" id="about">
        <p className="eyebrow">OUR PURPOSE</p>
        <h2>More than breaking news.<br /><em>Meaningful understanding.</em></h2>
        <p>
          The Daily Psalmist is being built as a multimedia newsroom and reader
          community, bringing together reporting, explainers, fact-checks,
          short-form video and audio.
        </p>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="/">The Daily Psalmist</a>
        <span>Stories Beyond Headlines</span>
        <span>© {new Date().getFullYear()} The Daily Psalmist</span>
      </footer>
    </main>
  );
}
