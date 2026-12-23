import type { ReactNode } from "react";

function inlineParts(source: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|_[^_\n]+_|\x60[^\x60]+\x60|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(source.slice(cursor, index));
    const token = match[0];
    if (token.startsWith("**") || token.startsWith("__")) parts.push(<strong key={index}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith("~~")) parts.push(<del key={index}>{token.slice(2, -2)}</del>);
    else if (token.startsWith("*") || token.startsWith("_")) parts.push(<em key={index}>{token.slice(1, -1)}</em>);
    else if (token.startsWith("`")) parts.push(<code key={index}>{token.slice(1, -1)}</code>);
    else {
      const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (link) parts.push(<a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>);
    }
    cursor = index + token.length;
  }
  if (cursor < source.length) parts.push(source.slice(cursor));
  return parts;
}

export default function AiMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`}>{inlineParts(paragraph.join(" "))}</p>);
      paragraph = [];
    }
  };
  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim();
    if (!line) { flush(); i++; continue; }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) { flush(); blocks.push(<h4 key={`h-${i}`}>{inlineParts(heading[1])}</h4>); i++; continue; }
    if (/^[-*_]{3,}$/.test(line)) { flush(); blocks.push(<hr key={`hr-${i}`} />); i++; continue; }
    if (/^>\s?/.test(line)) {
      flush(); const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) quote.push(lines[i++].trim().replace(/^>\s?/, ""));
      blocks.push(<blockquote key={`q-${i}`}>{quote.map((part, n) => <p key={n}>{inlineParts(part)}</p>)}</blockquote>); continue;
    }
    if (/^\s*[-*+]\s+/.test(lines[i])) {
      flush(); const items: ReactNode[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(<li key={i}>{inlineParts(lines[i++].trim().replace(/^[-*+]\s+/, ""))}</li>);
      blocks.push(<ul key={`ul-${i}`}>{items}</ul>); continue;
    }
    if (/^\s*\d+[.)]\s+/.test(lines[i])) {
      flush(); const items: ReactNode[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(<li key={i}>{inlineParts(lines[i++].trim().replace(/^\d+[.)]\s+/, ""))}</li>);
      blocks.push(<ol key={`ol-${i}`}>{items}</ol>); continue;
    }
    paragraph.push(line); i++;
  }
  flush();
  return <div className="ai-markdown">{blocks}</div>;
}
