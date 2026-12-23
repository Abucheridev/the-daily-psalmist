"use client";
type BrandLogoProps = { compact?: boolean; inverse?: boolean; className?: string; };
export default function BrandLogo({ compact = false, inverse = false, className = "" }: BrandLogoProps) {
  return (
    <span className={"editorial-brand " + (compact ? "editorial-brand-compact " : "") + (inverse ? "editorial-brand-inverse " : "") + className}>
      <svg className="editorial-emblem" viewBox="0 0 64 64" role="img" aria-label="DP monogram">
        <path className="emblem-frame" d="M32 3.5 60.5 20v24L32 60.5 3.5 44V20L32 3.5Z" />
        <path className="emblem-inner" d="M32 9.5 55 22.8v18.4L32 54.5 9 41.2V22.8L32 9.5Z" />
        <path className="emblem-letter" fillRule="evenodd" d="M10 18h7c10 0 15 5 15 14s-5 14-15 14h-7V18Zm6 5v18h1c6 0 9-3 9-9s-3-9-9-9h-1Zm16-5h10c8 0 12 4 12 11s-4 11-12 11h-4v6h-6V18Zm6 5v12h4c4 0 6-2 6-6s-2-6-6-6h-4Z" />
      </svg>
      {!compact && <span className="editorial-wordmark"><strong>THE DAILY PSALMIST</strong><small><i /> STORIES BEYOND HEADLINES <i /></small></span>}
    </span>
  );
}
