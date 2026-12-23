"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import BrandLogo from "./brand-logo";
import ReaderAiAssistant from "./reader-ai-assistant";

type CategoryLink = { name: string; slug: string };

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sections, setSections] = useState<CategoryLink[]>([]);
  const active = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
  const linkClass = (href: string) => active(href) ? "site-nav-link active" : "site-nav-link";

  useEffect(() => {
    fetch("/api/categories")
      .then(async response => response.ok ? await response.json() as { categories?: CategoryLink[] } : { categories: [] })
      .then(data => setSections(data.categories || []))
      .catch(() => setSections([]));
  }, []);

  return (
    <>
    <header className="editorial-header">
      <a className="editorial-header-brand" href="/" aria-label="The Daily Psalmist home"><BrandLogo /></a>
      <button className="editorial-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="editorial-navigation" onClick={() => setMenuOpen(value => !value)}>
        <span>{menuOpen ? "Close" : "Menu"}</span><span className="editorial-menu-icon" aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
      </button>
      <nav id="editorial-navigation" className={"editorial-navigation" + (menuOpen ? " is-open" : "")} aria-label="Main navigation">
        <a className={linkClass("/")} href="/" onClick={() => setMenuOpen(false)}>Home</a>
        <a className={linkClass("/news")} href="/news" onClick={() => setMenuOpen(false)}>News</a>
        <div className={"editorial-nav-group" + (pathname.startsWith("/section/") ? " active" : "")}>
          <details>
            <summary>Sections <span aria-hidden="true">⌄</span></summary>
            <div className="editorial-dropdown">
              {sections.length ? sections.map(section => <a key={section.slug} href={"/section/" + encodeURIComponent(section.slug)} onClick={() => setMenuOpen(false)}>{section.name}</a>) : <span className="editorial-menu-loading">Loading sections…</span>}
            </div>
          </details>
        </div>
        <a className={linkClass("/live")} href="/live" onClick={() => setMenuOpen(false)}>Live News</a>
        <a className={linkClass("/about")} href="/about" onClick={() => setMenuOpen(false)}>About</a>
        <a className={"editorial-account-link" + (active("/account") ? " active" : "")} href="/account" onClick={() => setMenuOpen(false)}>Account</a>
      </nav>
    </header>
    <ReaderAiAssistant />
    </>
  );
}
