"use client";
import { useState } from "react";
import AiMarkdown from "./ai-markdown";

type Action = "research" | "draft" | "polish" | "headlines" | "ideas" | "advice" | "image";
export default function NewsroomAiPanel({ title, content, onInsert }: { title: string; content: string; onInsert: (value: string) => void }) {
  const [action, setAction] = useState<Action>("research");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [sources, setSources] = useState<{title:string;url:string;description:string}[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    if (busy) return;
    setBusy(true); setError(""); setResult(""); setSources([]); setImageUrl("");
    try {
      if (action === "image") {
        const response = await fetch("/api/ai/image", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: prompt || ("Editorial illustration for: " + title) }) });
        const data = await response.json() as {url?:string;error?:string};
        if (!response.ok || !data.url) throw new Error(data.error || "Image generation failed.");
        setImageUrl(data.url); setResult("Image generated and saved to the newsroom media library.");
      } else {
        const response = await fetch("/api/ai/newsroom", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, prompt, title, content }) });
        const data = await response.json() as {answer?:string;sources?:{title:string;url:string;description:string}[];error?:string};
        if (!response.ok) throw new Error(data.error || "The newsroom assistant is unavailable.");
        setResult(data.answer || "No response was returned."); setSources(data.sources || []);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to reach the AI assistant."); }
    finally { setBusy(false); }
  }
  return <section className="newsroom-ai-panel" role="tabpanel" aria-label="AI newsroom assistant">
    <div className="newsroom-ai-intro"><span>✦ THE DAILY PSALMIST AI</span><h2>Newsroom assistant</h2><p>Research stories, develop ideas, improve writing and create original editorial illustrations. AI suggestions require journalist verification.</p></div>
    <div className="newsroom-ai-actions">{([ ["research","Research news"],["draft","Draft article"],["polish","Polish writing"],["headlines","Headlines"],["ideas","Story ideas"],["advice","Editorial advice"],["image","Generate image"] ] as [Action,string][]).map(([value,label]) => <button key={value} type="button" className={action===value?"active":""} onClick={() => {setAction(value);setResult("");setImageUrl("");setError("");}}>{label}</button>)}</div>
    <label className="newsroom-ai-prompt">{action === "image" ? "Describe the image" : action === "research" ? "What should we investigate?" : "Topic or instructions"}<textarea value={prompt} onChange={event => setPrompt(event.target.value)} rows={3} maxLength={4000} placeholder={action === "image" ? "Describe an editorial illustration. Avoid depicting it as a real photograph." : "Enter a topic, reporting angle or specific instructions…"}/></label>
    <button type="button" className="newsroom-ai-run" onClick={() => void run()} disabled={busy || (!prompt.trim() && !title.trim() && !content.trim())}>{busy ? "Working…" : action === "image" ? "Generate illustration" : action === "research" ? "Search the web and research" : "Ask newsroom assistant"}</button>
    {error && <p className="newsroom-ai-error" role="alert">{error}</p>}
    {result && <div className="newsroom-ai-result"><strong>AI result — review before use</strong><AiMarkdown content={result}/>{imageUrl && <><img src={imageUrl} alt="AI-generated editorial illustration preview"/><button type="button" onClick={() => onInsert(`![AI-generated editorial illustration](${imageUrl})`)}>Insert image at cursor</button></>}{!imageUrl && <button type="button" onClick={() => onInsert(result)}>Insert result at cursor</button>}</div>}
    {sources.length>0 && <div className="newsroom-ai-sources"><strong>Web search leads — verify independently</strong>{sources.map((source,index)=><a key={index} href={source.url} target="_blank" rel="noreferrer"><b>{source.title}</b><small>{source.description}</small><span>{source.url}</span></a>)}</div>}
    <p className="newsroom-ai-note">AI-generated text and images are drafts. Verify claims, dates, figures and sources. Generated illustrations must not be presented as documentary photographs.</p>
  </section>;
}
