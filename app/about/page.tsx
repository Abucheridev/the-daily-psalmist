import SiteHeader from "../components/site-header";
import SiteFooter from "../components/site-footer";

export default function AboutPage() {
  return (
    <main className="public-page"><SiteHeader />
      <section className="about-page">
        <p className="eyebrow">OUR PURPOSE</p>
        <h1>More than breaking news.<br /><em>Meaningful understanding.</em></h1>
        <p className="about-lead">The Daily Psalmist is an independent digital publication built around one simple idea: readers deserve more than headlines.</p>
        <div className="about-copy"><p>We bring together reporting, explainers, fact-checks, short-form video and live coverage to help readers understand the stories shaping Kenya, Africa and the world.</p><p>Our coverage spans Kenya, Africa, World, Business, Technology, Sports and Pep Talk. We aim to inform, explain and encourage thoughtful engagement with the issues that matter.</p><p><strong>Stories Beyond Headlines.</strong></p></div>
        <a className="primary-link" href="/news">Explore our newsroom <span aria-hidden="true">→</span></a>
      </section>
      <SiteFooter />
    </main>
  );
}
