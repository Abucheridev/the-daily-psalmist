import BrandLogo from "./brand-logo";

export default function SiteFooter() {
  return (
    <footer className="editorial-footer">
      <a href="/" aria-label="The Daily Psalmist home"><BrandLogo /></a>
      <p>Stories Beyond Headlines</p>
      <div><a href="/about">About</a><a href="/account">Reader account</a><a href="/live">Live News</a></div>
      <small>© {new Date().getFullYear()} The Daily Psalmist</small>
    </footer>
  );
}
