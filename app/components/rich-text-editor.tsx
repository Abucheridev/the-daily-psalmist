"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export type RichTextEditorHandle = {
  format: (command: string, value?: string) => void;
  rememberSelection: () => void;
  insertMarkdown: (markdown: string) => void;
  insertMedia: (url: string, alt: string, kind: "image" | "video") => void;
};

type Props = {
  value: string;
  onChange: (markdown: string) => void;
  lineSpacing: string;
  textAlign: string;
};

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;");
const escapeAttr = (value: string) => escapeHtml(value).replace(/'/g, "&#39;");

function inlineMarkdown(source: string): string {
  const tokens: string[] = [];
  const hold = (html: string) => `\u0000${tokens.push(html) - 1}\u0000`;
  let text = source.replace(/(!?)\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_m, image, label, url) => {
    const safeUrl = escapeAttr(url);
    return hold(image ? `<img src="${safeUrl}" alt="${escapeAttr(label)}" data-dps-image="true" />` : `<a href="${safeUrl}" rel="noopener noreferrer">${escapeHtml(label)}</a>`);
  });
  text = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\+\+(.+?)\+\+/g, "<u>$1</u>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>");
  return text.replace(/\u0000(\d+)\u0000/g, (_m, index) => tokens[Number(index)] || "");
}

function markdownToHtml(markdown: string): string {
  if (!markdown) return "<p></p>";
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) { output.push("<p>" + paragraph.map(inlineMarkdown).join("<br />") + "</p>"); paragraph = []; }
  };
  for (let i = 0; i < lines.length;) {
    const line = lines[i].trim();
    if (!line) { flushParagraph(); i++; continue; }
    const embed = line.match(/^@\[(youtube|facebook|tiktok)\]\((https:\/\/[^\s)]+)\)$/i);
    if (embed) { flushParagraph(); output.push("<p data-dps-embed=\"" + embed[1].toLowerCase() + "\" data-url=\"" + escapeAttr(embed[2]) + "\" class=\"dps-embed-placeholder\">" + embed[1].toUpperCase() + " video embed ? " + escapeHtml(embed[2]) + "</p>"); i++; continue; }
    if (line === "---") { flushParagraph(); output.push("<hr />"); i++; continue; }
    if (/^#{1,3}\s+/.test(line)) { flushParagraph(); output.push("<h2>" + inlineMarkdown(line.replace(/^#{1,3}\s+/, "")) + "</h2>"); i++; continue; }
    if (/^>\s?/.test(line)) { flushParagraph(); const quote: string[] = []; while (i < lines.length && /^>\s?/.test(lines[i].trim())) { quote.push(inlineMarkdown(lines[i].trim().replace(/^>\s?/, ""))); i++; } output.push("<blockquote><p>" + quote.join("<br />") + "</p></blockquote>"); continue; }
    if (/^[-*+]\s+/.test(line)) { flushParagraph(); const items: string[] = []; while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push("<li><p>" + inlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, "")) + "</p></li>"); i++; } output.push("<ul>" + items.join("") + "</ul>"); continue; }
    if (/^\d+\.\s+/.test(line)) { flushParagraph(); const items: string[] = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push("<li><p>" + inlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, "")) + "</p></li>"); i++; } output.push("<ol>" + items.join("") + "</ol>"); continue; }
    if (line.startsWith("|")) { flushParagraph(); const rows: string[][] = []; while (i < lines.length && lines[i].trim().startsWith("|")) { const cells = lines[i].trim().split("|").slice(1, -1).map(cell => cell.trim()); if (!cells.every(cell => /^:?-{3,}:?$/.test(cell))) rows.push(cells); i++; } if (rows.length) output.push("<table><tbody>" + rows.map((row, index) => "<tr>" + row.map(cell => index === 0 ? "<th><p>" + inlineMarkdown(cell) + "</p></th>" : "<td><p>" + inlineMarkdown(cell) + "</p></td>").join("") + "</tr>").join("") + "</tbody></table>"); continue; }
    paragraph.push(line); i++;
  }
  flushParagraph();
  const html = output.join("");
  return html.replace(/<img src="([^"]+\.mp4(?:[?#][^"]*)?)" alt="([^"]*)" data-dps-image="true" \/>/gi, (_match, src, alt) => '<video src="' + src + '" controls playsinline preload="metadata" data-dps-video="true" aria-label="' + alt + '"></video>');
}

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
  if (!(node instanceof HTMLElement)) return "";
  const tag = node.tagName.toLowerCase();
  const children = () => Array.from(node.childNodes).map(nodeToMarkdown).join("");
  if (tag === "video") {
    const src = node.getAttribute("src") || "";
    const alt = node.getAttribute("aria-label") || "Story video";
    return src ? "![" + alt.replace(/[\[\]]/g, "") + "](" + src + ")" : "";
  }
  if (tag === "img") {
    const src = node.getAttribute("src") || "";
    const alt = (node.getAttribute("alt") || "Story image").replace(/[\[\]]/g, "");
    return src ? `![${alt}](${src})` : "";
  }
  if (node.dataset.dpsEmbed) return `@[${node.dataset.dpsEmbed}](${node.dataset.url || ""})`;
  if (tag === "strong" || tag === "b") return `**${children()}**`;
  if (tag === "em" || tag === "i") return `*${children()}*`;
  if (tag === "u") return "++" + children() + "++";
  if (tag === "s" || tag === "del" || tag === "strike") return "~~" + children() + "~~";
  if (tag === "a") return `[${children()}](${node.getAttribute("href") || ""})`;
  if (tag === "br") return "\n";
  if (tag === "hr") return "\n\n---\n\n";
  if (tag === "h2" || tag === "h3") return `\n\n## ${children()}\n\n`;
  if (tag === "blockquote") return `\n\n> ${children().trim()}\n\n`;
  if (tag === "ul" || tag === "ol") {
    const items = Array.from(node.children).filter(child => child.tagName.toLowerCase() === "li");
    return `\n\n${items.map((item, index) => `${tag === "ol" ? `${index + 1}.` : "-"} ${Array.from(item.childNodes).map(nodeToMarkdown).join("").trim()}`).join("\n")}\n\n`;
  }
  if (tag === "li") return children();
  if (tag === "table") {
    const rows = Array.from(node.querySelectorAll("tr")).map(row => `| ${Array.from(row.children).map(cell => Array.from(cell.childNodes).map(nodeToMarkdown).join("").trim()).join(" | ")} |`);
    return `\n\n${rows.join("\n")}\n\n`;
  }
  if (tag === "p" || tag === "div") return `\n\n${children().trim()}\n\n`;
  return children();
}

function formatMarkdownBlock(root: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return false;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer)) return false;
  let block: Node | null = range.startContainer;
  while (block?.parentNode && block.parentNode !== root) block = block.parentNode;
  if (!block || block.parentNode !== root) return false;
  const raw = block.textContent || "";
  const text = raw.trim();
  if (!text) return false;
  const isMarkdown = /^\*\*(.+)\*\*$/.test(text) || /^\*(.+)\*$/.test(text) || /^\+\+(.+)\+\+$/.test(text) || /^~~(.+)~~$/.test(text) || /^##\s+/.test(text) || /^>\s+/.test(text) || /^-\s+/.test(text) || /^\d+\.\s+/.test(text) || /^---$/.test(text);
  if (!isMarkdown) return false;
  const fragment = range.createContextualFragment(markdownToHtml(text));
  const replacement = fragment.lastChild;
  if (!replacement || !block.parentNode) return false;
  block.parentNode.replaceChild(fragment, block);
  const selectionRange = document.createRange();
  selectionRange.selectNodeContents(replacement);
  selectionRange.collapse(false);
  selection.removeAllRanges();
  selection.addRange(selectionRange);
  return true;
}

function htmlToMarkdown(element: HTMLElement): string {
  return Array.from(element.childNodes).map(nodeToMarkdown).join("").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const RichTextEditor = forwardRef<RichTextEditorHandle, Props>(function RichTextEditor({ value, onChange, lineSpacing, textAlign }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastValueRef = useRef(value);

  useEffect(() => {
    if (!rootRef.current || value === lastValueRef.current) return;
    rootRef.current.innerHTML = markdownToHtml(value);
    lastValueRef.current = value;
  }, [value]);

  const emitChange = () => {
    if (!rootRef.current) return;
    const markdown = htmlToMarkdown(rootRef.current);
    lastValueRef.current = markdown;
    onChange(markdown);
  };

  const restoreSelection = () => {
    const root = rootRef.current;
    const selection = window.getSelection();
    if (!root || !selection) return;
    root.focus();
    if (savedRangeRef.current) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
    }
  };

  useImperativeHandle(ref, () => ({
    format(command, value) {
      restoreSelection();
      document.execCommand(command, false, value);
      emitChange();
      const selection = window.getSelection();
      if (selection?.rangeCount) savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    },
    rememberSelection() {
      const root = rootRef.current;
      const selection = window.getSelection();
      if (!root || !selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      if (root.contains(range.commonAncestorContainer)) savedRangeRef.current = range.cloneRange();
    },
    insertMarkdown(markdown) {
      restoreSelection();
      const root = rootRef.current;
      const selection = window.getSelection();
      if (!root || !selection) return;
      const range = selection.rangeCount ? selection.getRangeAt(0) : document.createRange();
      if (!selection.rangeCount) { range.selectNodeContents(root); range.collapse(false); }
      range.deleteContents();
      const fragment = range.createContextualFragment(markdownToHtml(markdown));
      const last = fragment.lastChild;
      range.insertNode(fragment);
      if (last) { range.setStartAfter(last); range.collapse(true); selection.removeAllRanges(); selection.addRange(range); }
      savedRangeRef.current = range.cloneRange();
      emitChange();
    },
    insertMedia(url, alt, kind) {
      restoreSelection();
      const root = rootRef.current;
      const selection = window.getSelection();
      if (!root || !selection) return;
      const range = selection.rangeCount ? selection.getRangeAt(0) : document.createRange();
      if (!selection.rangeCount) { range.selectNodeContents(root); range.collapse(false); }
      range.deleteContents();
      const image = document.createElement("img");
      image.src = url;
      image.alt = alt;
      image.dataset.dpsImage = "true";
      if (kind === "video") image.dataset.dpsVideo = "true";
      range.insertNode(image);
      range.setStartAfter(image);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      savedRangeRef.current = range.cloneRange();
      emitChange();
    },
  }), [onChange]);

  return <div
    ref={rootRef}
    className="word-writing-canvas rich-writing-canvas"
    contentEditable
    suppressContentEditableWarning
    role="textbox"
    aria-multiline="true"
    aria-label="Story body"
    data-placeholder="Begin your story hereâ€¦\n\nWrite clearly. Verify facts. Give readers the context they need."
    style={{ lineHeight: Number(lineSpacing), textAlign: textAlign as "left" | "center" | "justify" }}
    onInput={emitChange}
    onPaste={event => {
      const pasted = event.clipboardData.getData("text/plain");
      if (!pasted || !/(\*\*|\*|\+\+|~~|^##\s|^>\s|^-\s|^\d+\.\s|^\|)/m.test(pasted)) return;
      event.preventDefault();
      const selection = window.getSelection();
      if (!selection) return;
      const range = selection.rangeCount ? selection.getRangeAt(0) : document.createRange();
      if (!selection.rangeCount) { range.selectNodeContents(rootRef.current!); range.collapse(false); }
      range.deleteContents();
      const fragment = range.createContextualFragment(markdownToHtml(pasted));
      const last = fragment.lastChild;
      range.insertNode(fragment);
      if (last) { range.setStartAfter(last); range.collapse(true); selection.removeAllRanges(); selection.addRange(range); }
      savedRangeRef.current = range.cloneRange();
      emitChange();
    }}
    onKeyDown={event => {
      if (event.key === "Enter" && formatMarkdownBlock(rootRef.current!)) { event.preventDefault(); emitChange(); }
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey) {
        const key = event.key.toLowerCase();
        const command = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : key === "z" ? "undo" : null;
        if (command) { event.preventDefault(); document.execCommand(command, false); emitChange(); }
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "z") { event.preventDefault(); document.execCommand("redo", false); emitChange(); }
    }}
    onKeyUp={() => { const selection = window.getSelection(); if (selection?.rangeCount) savedRangeRef.current = selection.getRangeAt(0).cloneRange(); }}
    onMouseUp={() => { const selection = window.getSelection(); if (selection?.rangeCount) savedRangeRef.current = selection.getRangeAt(0).cloneRange(); }}
    onBlur={() => { const selection = window.getSelection(); if (selection?.rangeCount && rootRef.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) savedRangeRef.current = selection.getRangeAt(0).cloneRange(); }}
  />;
});

export default RichTextEditor;
