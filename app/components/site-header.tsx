"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import BrandLogo from "./brand-logo";

const sections = [
  ["Kenya", "kenya"], ["Africa", "africa"], ["World", "world"],
  ["Business", "business"], ["Technology", "technology"], ["Sports", "sports"],
];

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const active = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
  const linkClass = (href: string) => active(href) ? "site-nav-link active" : "site-nav-link";
  return (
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
              {sections.map(([label, slug]) => <a key={slug} href={"/section/" + slug} onClick={() => setMenuOpen(false)}>{label}</a>)}
            </div>
          </details>
        </div>
        <a className={linkClass("/section/pep-talk")} href="/section/pep-talk" onClick={() => setMenuOpen(false)}>Pep Talk</a>
        <a className={linkClass("/live")} href="/live" onClick={() => setMenuOpen(false)}>Live News</a>
        <a className={linkClass("/about")} href="/about" onClick={() => setMenuOpen(false)}>About</a>
        <a className={"editorial-account-link" + (active("/account") ? " active" : "")} href="/account" onClick={() => setMenuOpen(false)}>Account</a>
      </nav>
    </header>
  );
}
