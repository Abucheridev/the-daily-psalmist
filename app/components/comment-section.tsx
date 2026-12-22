"use client";

import { FormEvent, useEffect, useState } from "react";

type Reader = { fullName: string; username: string };
type Comment = {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author_name: string;
  username: string;
};

export default function CommentSection({ slug }: { slug: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [reader, setReader] = useState<Reader | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reported, setReported] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/articles/" + encodeURIComponent(slug) + "/comments"),
      fetch("/api/auth/me", { credentials: "same-origin" }),
    ]).then(async ([commentsResponse, meResponse]) => {
      if (commentsResponse.ok) {
        const data: any = await commentsResponse.json();
        setComments(data.comments || []);
      }
      if (meResponse.ok) {
        const data: any = await meResponse.json();
        setReader(data.user || null);
      }
    }).catch(() => setMessage("Comments are temporarily unavailable."));
  }, [slug]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reader) { setMessage("Sign in to join the conversation."); return; }
    const content = body.trim();
    if (content.length < 2 || content.length > 2000) {
      setMessage("Comments must be between 2 and 2,000 characters.");
      return;
    }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/articles/" + encodeURIComponent(slug) + "/comments", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: content }),
      });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "Your comment could not be posted.");
      setComments(current => [...current, data.comment]);
      setBody("");
      setMessage("Your comment is now visible.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Unable to post your comment.");
    } finally { setBusy(false); }
  }

  async function report(commentId: string) {
    setMessage("");
    try {
      const response = await fetch("/api/comments/" + commentId + "/report", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "other", details: "Reported by a reader for editorial review." }),
      });
      const data: any = await response.json();
      if (!response.ok) throw new Error(data.error || "This comment could not be reported.");
      setReported(current => [...current, commentId]);
      setMessage("Thank you. The comment has been reported for review.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Unable to report this comment.");
    }
  }

  return (
    <section className="story-comments" aria-labelledby="comments-title">
      <div className="comments-heading">
        <div><p className="eyebrow">READER COMMUNITY</p><h2 id="comments-title">The conversation</h2></div>
        <span>{comments.length} comments</span>
      </div>
      {reader ? (
        <form className="comment-form" onSubmit={submit}>
          <label htmlFor="reader-comment">Share your perspective, {reader.fullName.split(" ")[0]}.</label>
          <textarea id="reader-comment" value={body} onChange={event => setBody(event.target.value)} rows={4} maxLength={2000} placeholder="Keep it thoughtful and respectful…" required />
          <div className="comment-form-footer"><span>{body.length}/2,000</span><button type="submit" disabled={busy || body.trim().length < 2}>{busy ? "Posting…" : "Post comment"}</button></div>
        </form>
      ) : (
        <div className="comments-signin"><p>Comments are open to registered readers.</p><a href="/account">Sign in or create an account ↗</a></div>
      )}
      {message && <p className="comment-feedback" role="status">{message}</p>}
      <div className="comment-list">
        {comments.length === 0 ? <p className="comments-empty">No comments yet. Start a thoughtful conversation.</p> : comments.map(comment => (
          <article className="comment-item" key={comment.id}>
            <div className="comment-author"><strong>{comment.author_name}</strong><span>@{comment.username} · {new Date(comment.created_at).toLocaleDateString()}</span></div>
            <p>{comment.body}</p>
            {reader && <button className="comment-report" type="button" disabled={reported.includes(comment.id)} onClick={() => report(comment.id)}>{reported.includes(comment.id) ? "Reported" : "Report"}</button>}
          </article>
        ))}
      </div>
    </section>
  );
}
