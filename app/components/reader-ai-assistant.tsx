"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import AiMarkdown from "./ai-markdown";

type Message = { role: "user" | "assistant"; text: string };
export default function ReaderAiAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const slug = pathname.startsWith("/story/") ? decodeURIComponent(pathname.slice(7).split("/")[0]) : "";
  useEffect(() => { setMessages([]); setQuestion(""); }, [pathname]);
  async function ask(action: "ask" | "summary" | "explain" | "translate" = "ask") {
    if (busy || (action === "ask" && !question.trim())) return;
    const prompt = question.trim();
    if (prompt) setMessages(old => [...old, { role: "user", text: prompt }]);
    setQuestion(""); setBusy(true);
    try {
      const response = await fetch("/api/ai/reader", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, question: prompt, slug }) });
      const data = await response.json() as { answer?: string; error?: string };
      setMessages(old => [...old, { role: "assistant", text: response.ok ? data.answer || "No answer was returned." : data.error || "The assistant is unavailable." }]);
    } catch { setMessages(old => [...old, { role: "assistant", text: "Connection problem. Please try again." }]); }
    finally { setBusy(false); }
  }
  return <>
    <button className="reader-ai-launcher" type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>✦ Ask Daily Psalmist AI</button>
    {open && <section className="reader-ai-panel" aria-label="Daily Psalmist reader assistant">
      <header><div><span className="reader-ai-kicker">THE DAILY PSALMIST</span><strong>Reader assistant</strong><small>Understand the news. Ask questions.</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">×</button></header>
      {slug && <div className="reader-ai-quick-actions"><button type="button" disabled={busy} onClick={() => void ask("summary")}>Summarise</button><button type="button" disabled={busy} onClick={() => void ask("explain")}>Explain simply</button><button type="button" disabled={busy} onClick={() => void ask("translate")}>Kiswahili</button></div>}
      <div className="reader-ai-messages" aria-live="polite">{messages.length === 0 && <p>Ask about a story, request a simple explanation, or get an article summary.</p>}{messages.map((message, index) => <div key={index} className={"reader-ai-message " + message.role}><span>{message.role === "user" ? "You" : "AI"}</span>{message.role === "assistant" ? <AiMarkdown content={message.text}/> : <p>{message.text}</p>}</div>)}{busy && <p className="reader-ai-thinking">Thinking…</p>}</div>
      <form onSubmit={event => { event.preventDefault(); void ask("ask"); }}><input value={question} onChange={event => setQuestion(event.target.value)} maxLength={3000} placeholder="Ask a question…" aria-label="Ask the reader assistant"/><button type="submit" disabled={busy || !question.trim()}>Send</button></form>
      <small className="reader-ai-disclaimer">AI can make mistakes. Check important facts against the original reporting.</small>
    </section>}
  </>;
}
