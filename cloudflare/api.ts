type Role = "admin" | "editor" | "author" | "reader";
type User = {
  id: string; full_name: string; username: string; email: string | null;
  role: Role; preferred_language: string; status: string;
};
export interface Env { DB: D1Database; MEDIA: R2Bucket; AI?: { run(model: string, inputs: Record<string, unknown>): Promise<any> }; RESEND_API_KEY?: string; EMAIL_FROM?: string; APP_URL?: string; CF_STREAM_ACCOUNT_ID?: string; CF_STREAM_API_TOKEN?: string; }

const COOKIE = "__Host-dp_session";
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000;
const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...headers,
  }});
const fail = (message: string, status: number) => json({ error: message }, status);
const encoder = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromB64url = (value: string) => Uint8Array.from(
  atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4)),
  c => c.charCodeAt(0)
);
const randomToken = () => {
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return b64url(bytes);
};
const sha256 = async (value: string) => b64url(new Uint8Array(
  await crypto.subtle.digest("SHA-256", encoder.encode(value))
));
async function hashPassword(password: string) {
  const salt = new Uint8Array(16); crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, key, 256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, stored: string) {
  try {
    const [kind, count, saltText, expected] = stored.split("$");
    if (kind !== "pbkdf2" || Number(count) < 100000 || Number(count) > 1000000) return false;
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: fromB64url(saltText), iterations: Number(count), hash: "SHA-256" }, key, 256
    );
    const actual = new Uint8Array(bits), wanted = fromB64url(expected);
    return actual.length === wanted.length && actual.every((v, i) => v === wanted[i]);
  } catch { return false; }
}
function cookie(token: string, maxAge: number) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
function readCookie(request: Request) {
  return request.headers.get("Cookie")?.split(";").map(v => v.trim())
    .find(v => v.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) ?? null;
}
async function currentUser(request: Request, env: Env): Promise<User | null> {
  const token = readCookie(request); if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(`
    SELECT u.id, u.full_name, u.username, u.email, u.role, u.preferred_language, u.status
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND julianday(s.expires_at) > julianday('now') AND u.status = 'active'
    LIMIT 1
  `).bind(tokenHash).first<User>();
  return row ?? null;
}
async function audit(env: Env, actor: string | null, action: string, type: string, entity: string | null) {
  await env.DB.prepare(
    "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), actor, action, type, entity).run();
}

async function generateAiText(env: Env, messages: { role: string; content: string }[]): Promise<string> {
  if (!env.AI) throw new Error("Workers AI binding is unavailable.");
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", { messages, max_tokens: 3072 });
      const candidates = [
        result?.response,
        result?.choices?.[0]?.message?.content,
        result?.output_text,
        Array.isArray(result?.content)
          ? result.content.filter((part: any) => part?.type === "text" && typeof part.text === "string").map((part: any) => part.text).join("")
          : "",
      ];
      const answer = candidates.find(value => typeof value === "string" && value.trim().length > 0);
      if (typeof answer === "string") return answer.trim();
      lastError = new Error("Workers AI returned an empty text response.");
    } catch (error) {
      lastError = error;
    }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 250));
  }
  console.error("Workers AI text generation failed after retry:", String(lastError).slice(0, 300));
  throw new Error("The AI service returned an empty response. Please try again with a shorter request.");
}
async function issueSession(env: Env, userId: string) {
  const token = randomToken(), tokenHash = await sha256(token);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)")
    .bind(crypto.randomUUID(), userId, tokenHash, expires).run();
  return token;
}

async function consumeRateLimit(env: Env, bucket: string, limit: number, windowSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  const bucketHash = await sha256("daily-psalmist-rate-limit:" + bucket);
  const row = await env.DB.prepare(`
    INSERT INTO auth_rate_limits (bucket_hash, attempts, reset_at, updated_at)
    VALUES (?, 1, ?, ?)
    ON CONFLICT(bucket_hash) DO UPDATE SET
      attempts = CASE WHEN auth_rate_limits.reset_at <= ? THEN 1 ELSE auth_rate_limits.attempts + 1 END,
      reset_at = CASE WHEN auth_rate_limits.reset_at <= ? THEN excluded.reset_at ELSE auth_rate_limits.reset_at END,
      updated_at = excluded.updated_at
    RETURNING attempts, reset_at
  `).bind(bucketHash, now + windowSeconds, now, now, now).first<{ attempts: number; reset_at: number }>();
  if (!row) return windowSeconds;
  if (row.attempts === 1) {
    await env.DB.prepare("DELETE FROM auth_rate_limits WHERE reset_at < ?")
      .bind(now - 86400).run();
  }
  return row.attempts > limit ? Math.max(1, row.reset_at - now) : 0;
}
async function sendVerificationEmail(env: Env, request: Request, email: string, fullName: string, token: string): Promise<{ ok: boolean; diagnostic?: string }> {
  if (!env.RESEND_API_KEY) return { ok: false, diagnostic: "missing_resend_api_key" };
  if (!env.EMAIL_FROM) return { ok: false, diagnostic: "missing_email_from" };
  const origin = (env.APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
  const link = origin + '/verify-email?token=' + encodeURIComponent(token);
  const safeName = fullName.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] || c));
  const html = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;line-height:1.6"><h1>Verify your email</h1><p>Hello ' + safeName + ',</p><p>Thanks for joining The Daily Psalmist. Confirm your email address to activate your account.</p><p><a href="' + link + '">Verify email address</a></p><p>This link expires in 24 hours and can only be used once. If you did not create this account, ignore this message.</p><p>The Daily Psalmist - Stories Beyond Headlines</p></div>';
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [email], subject: 'Verify your email - The Daily Psalmist', html, text: 'Hello ' + fullName + ', verify your email to activate your account: ' + link + '. This link expires in 24 hours.' }) });
    if (response.ok) return { ok: true };
    let providerName = "unknown";
    try { const body = await response.json() as { name?: string }; if (typeof body.name === "string") providerName = body.name.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "unknown"; } catch {}
    return { ok: false, diagnostic: "resend_http_" + response.status + "_" + providerName };
  } catch (error) {
    return { ok: false, diagnostic: "resend_network_" + (error instanceof Error ? error.name : "Error") };
  }
}
async function createVerificationToken(env: Env, userId: string) {
  await env.DB.prepare('DELETE FROM email_verification_tokens WHERE user_id = ?').bind(userId).run();
  const token = randomToken(), tokenHash = await sha256(token);
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await env.DB.prepare('INSERT INTO email_verification_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(tokenHash, userId, expires).run();
  return token;
}
function safeUser(user: User) {
  return { id: user.id, fullName: user.full_name, username: user.username, email: user.email,
    role: user.role, preferredLanguage: user.preferred_language };
}
function slugify(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90) || "story";
}
async function bodyJson(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 20000) return null;
  try { const value = await request.json(); return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null; }
  catch { return null; }
}
function canManageArticles(user: User) { return ["admin", "editor", "author"].includes(user.role); }
function canEdit(user: User, article: { author_id: string }) {
  return user.role === "admin" || user.role === "editor" ||
    (user.role === "author" && article.author_id === user.id);
}

export async function handleApi(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const origin = request.headers.get("Origin");
      if (!origin || origin !== url.origin) return fail("Cross-origin request blocked.", 403);
    }
    let diagnosticStage = "request";
    try {
      if (request.method === "POST" && url.pathname === "/api/editor/media") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("You do not have editorial access.", 403);
        if (!env.MEDIA) return fail("Image storage is not configured.", 503);

        const retryAfter = await consumeRateLimit(env, "media:user:" + user.id, 30, 3600);
        if (retryAfter) return json({ error: "You have reached the hourly image upload limit. Try again later." }, 429, { "retry-after": String(retryAfter) });

        const maxBytes = 5 * 1024 * 1024;
        const declaredLength = Number(request.headers.get("content-length") ?? 0);
        if (declaredLength > maxBytes) return fail("Each image must be 5 MB or smaller.", 413);

        const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        if (!["image/jpeg", "image/png", "image/webp"].includes(contentType))
          return fail("Use a JPEG, PNG or WebP image.", 415);

        const reader = request.body?.getReader();
        if (!reader) return fail("Image file is empty.", 400);
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          totalBytes += part.value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel();
            return fail("Each image must be 5 MB or smaller.", 413);
          }
          chunks.push(part.value);
        }
        if (!totalBytes) return fail("Image file is empty.", 400);

        const bytes = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }

        const isPng = contentType === "image/png" &&
          bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
        const isJpeg = contentType === "image/jpeg" &&
          bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
        const isWebp = contentType === "image/webp" &&
          bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
          String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
        if (!isPng && !isJpeg && !isWebp) return fail("The selected file is not a valid JPEG, PNG or WebP image.", 415);

        let storedBytes = 0;
        let cursor: string | undefined;
        do {
          const page = await env.MEDIA.list({ prefix: "articles/", cursor, limit: 1000 });
          storedBytes += page.objects.reduce((sum, object) => sum + object.size, 0);
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        if (storedBytes + totalBytes > 10_000_000_000)
          return fail("The media storage allowance is full. An administrator must review storage before uploading more images.", 507);

        const extension = isJpeg ? "jpg" : isPng ? "png" : "webp";
        const key = "articles/" + user.id + "/" + crypto.randomUUID() + "." + extension;
        await env.MEDIA.put(key, bytes, {
          httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" },
          customMetadata: { uploadedBy: user.id },
        });
        await audit(env, user.id, "article_image_uploaded", "media", key);
        return json({ key, url: new URL("/media/" + key, request.url).toString(), size: totalBytes }, 201);
      }

      if (request.method === "POST" && url.pathname === "/api/editor/video") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("You do not have editorial access.", 403);
        if (!env.MEDIA) return fail("Video storage is not configured.", 503);
        const retryAfter = await consumeRateLimit(env, "video:user:" + user.id, 10, 3600);
        if (retryAfter) return json({ error: "You have reached the hourly video upload limit. Try again later." }, 429, { "retry-after": String(retryAfter) });
        const maxBytes = 10 * 1024 * 1024;
        const declaredLength = Number(request.headers.get("content-length") ?? 0);
        if (declaredLength > maxBytes) return fail("Each video must be 10 MB or smaller.", 413);
        if ((request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() !== "video/mp4")
          return fail("Upload an MP4 video.", 415);
        const reader = request.body?.getReader();
        if (!reader) return fail("Video file is empty.", 400);
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          totalBytes += part.value.byteLength;
          if (totalBytes > maxBytes) { await reader.cancel(); return fail("Each video must be 10 MB or smaller.", 413); }
          chunks.push(part.value);
        }
        if (!totalBytes) return fail("Video file is empty.", 400);
        const bytes = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
        if (bytes.length < 16 || ascii(4, 8) !== "ftyp") return fail("The selected file is not a valid MP4 video.", 415);
        let durationSeconds: number | null = null;
        for (let i = 4; i + 24 < bytes.length; i++) {
          if (ascii(i, i + 4) !== "mvhd") continue;
          const version = bytes[i + 4];
          const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          const timescaleOffset = i + (version === 1 ? 24 : 16);
          const durationOffset = i + (version === 1 ? 28 : 20);
          if (version > 1 || durationOffset + (version === 1 ? 8 : 4) > bytes.length) continue;
          const timescale = view.getUint32(timescaleOffset);
          const duration = version === 1 ? Number(view.getBigUint64(durationOffset)) : view.getUint32(durationOffset);
          if (timescale > 0 && Number.isFinite(duration)) durationSeconds = duration / timescale;
          break;
        }
        if (durationSeconds === null) return fail("Could not verify this MP4 video's duration. Export it as a standard MP4 and try again.", 415);
        if (durationSeconds <= 0 || durationSeconds > 90) return fail("Videos must be 90 seconds or shorter.", 400);
        let storedBytes = 0;
        let cursor: string | undefined;
        do {
          const page = await env.MEDIA.list({ prefix: "articles/", cursor, limit: 1000 });
          storedBytes += page.objects.reduce((sum, object) => sum + object.size, 0);
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        if (storedBytes + totalBytes > 10_000_000_000)
          return fail("The media storage allowance is full. An administrator must review storage before another video can be uploaded.", 507);
        const key = "articles/" + user.id + "/" + crypto.randomUUID() + ".mp4";
        await env.MEDIA.put(key, bytes, {
          httpMetadata: { contentType: "video/mp4", cacheControl: "public, max-age=31536000, immutable" },
          customMetadata: { uploadedBy: user.id, mediaType: "video", durationSeconds: String(Math.round(durationSeconds)) },
        });
        await audit(env, user.id, "article_video_uploaded", "media", key);
        return json({ key, url: new URL("/media/" + key, request.url).toString(), size: totalBytes, durationSeconds }, 201);
      }

      if (request.method === "GET" && url.pathname === "/api/admin/media-usage") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Administrator access required.", 403);
        if (!env.MEDIA) return fail("Media storage is not configured.", 503);
        let bytes = 0, objects = 0;
        let cursor: string | undefined;
        do {
          const page = await env.MEDIA.list({ prefix: "articles/", cursor, limit: 1000 });
          bytes += page.objects.reduce((sum, object) => sum + object.size, 0);
          objects += page.objects.length;
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        const allowance = 10_000_000_000;
        return json({ bytes, objects, allowanceBytes: allowance, percent: Math.min(100, bytes / allowance * 100), warning: bytes >= 9_000_000_000 });
      }

      if (request.method === "POST" && url.pathname === "/api/ai/reader") {
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        const wait = await consumeRateLimit(env, "ai-reader:" + ip, 10, 300);
        if (wait) return json({ error: "The reader assistant is busy. Please try again shortly." }, 429, { "retry-after": String(wait) });
        if (!env.AI) return fail("The AI service is not connected yet.", 503);
        const action = typeof body.action === "string" ? body.action : "ask";
        if (!["ask", "summary", "explain", "translate"].includes(action)) return fail("Unsupported reader assistant action.", 400);
        const question = typeof body.question === "string" ? body.question.trim().slice(0, 3000) : "";
        const slug = typeof body.slug === "string" ? body.slug.trim().slice(0, 120) : "";
        type ReaderArticle = { title: string; excerpt: string | null; body: string };
        let article: ReaderArticle | null = null;
        if (slug) article = await env.DB.prepare("SELECT title, excerpt, body FROM articles WHERE slug = ? AND status = 'published' LIMIT 1").bind(slug).first<ReaderArticle>();
        if (slug && !article) return fail("That published article could not be found.", 404);
        if (action !== "summary" && !question) return fail("Enter a question for the assistant.", 400);
        const context = article ? "\nCURRENT ARTICLE:\nTitle: " + article.title + "\nSummary: " + (article.excerpt || "") + "\nArticle text: " + article.body.slice(0, 12000) : "";
        const task = action === "summary" ? "Summarise the supplied published article in clear, neutral language. Use 3-5 concise bullet points and a one-sentence takeaway." : action === "explain" ? "Explain the supplied article or topic in plain language without changing its meaning." : action === "translate" ? "Translate the supplied article context or question into Kiswahili, preserving names, figures and meaning." : article ? "Answer the reader's question using the supplied article. If the article does not contain the answer, say so; do not invent facts. Keep the response concise." : "Answer the reader's general question using reliable general knowledge. If it asks for current or breaking information that you cannot verify from the context, say so clearly. Do not invent facts. Keep the response concise.";
        let answer: string;
        try {
          answer = await generateAiText(env, [{ role: "system", content: "You are The Daily Psalmist's reader assistant. Be factual, neutral and concise. Distinguish confirmed facts from uncertainty. Never fabricate sources or details. Write in clean, natural prose. Do not use Markdown heading markers such as # or ##. Use short plain-language headings only when necessary, and use bullet lists sparingly. Avoid decorative asterisks and excessive bold formatting." }, { role: "user", content: task + context + "\n\nReader request: " + question }]);
        } catch {
          return fail("The AI service is temporarily unable to complete this request. Please try again in a moment.", 502);
        }
        return json({ answer, articleTitle: article?.title || null });
      }

      if (request.method === "POST" && url.pathname === "/api/ai/newsroom") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("Editorial access required.", 403);
        const wait = await consumeRateLimit(env, "ai-newsroom:" + user.id, 20, 600);
        if (wait) return json({ error: "The newsroom assistant has reached its short-term usage limit. Try again later." }, 429, { "retry-after": String(wait) });
        if (!env.AI) return fail("The AI service is not connected yet.", 503);
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const action = typeof body.action === "string" ? body.action : "ideas";
        if (!["draft", "polish", "headlines", "ideas", "research", "advice"].includes(action)) return fail("Unsupported newsroom action.", 400);
        const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 4000) : "";
        const title = typeof body.title === "string" ? body.title.trim().slice(0, 180) : "";
        const content = typeof body.content === "string" ? body.content.trim().slice(0, 12000) : "";
        if (!prompt && !title && !content) return fail("Provide a topic, headline or article text first.", 400);
        let sources: { title: string; url: string; description: string }[] = [];
        if (action === "research") {
          const q = encodeURIComponent((prompt || title).slice(0, 180));
          try {
            const response = await fetch("https://www.bing.com/news/search?q=" + q + "&format=rss&setlang=en-US", { headers: { "user-agent": "TheDailyPsalmistNewsResearch/1.0", accept: "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(9000) });
            if (response.ok) {
              const xml = await response.text();
              const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 8);
              sources = items.map(match => {
                const block = match[1];
                const field = (name: string) => {
                  const found = block.match(new RegExp("<" + name + "[^>]*>([\\s\\S]*?)</" + name + ">", "i"));
                  return (found?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]*>/g, " ").trim();
                };
                return { title: field("title").slice(0, 240), url: field("link").slice(0, 1000), description: field("description").slice(0, 500) };
              }).filter(item => item.title && /^https:\/\//.test(item.url));
            }
          } catch { sources = []; }
        }
        const tasks: Record<string, string> = { draft: "Create a well-structured news article draft based only on the supplied material. Mark unverified details clearly and never invent quotes, facts or eyewitness accounts.", polish: "Edit the supplied article for clarity, grammar, flow and professional newsroom style. Preserve the author's meaning and facts. Return the revised article, then a short list of important edits.", headlines: "Suggest 8 accurate, compelling headline options with different angles. Avoid sensationalism and unsupported claims.", ideas: "Suggest 10 original, relevant story ideas and angles for a Kenyan and international digital newsroom. Explain why each is worth investigating.", research: "Prepare a research brief from the search results. Identify what is known, what needs verification, possible follow-up angles and questions for reporters. Cite every result with its supplied source URL. Search results are leads, not verified facts. Compare them with the Daily Psalmist coverage list and flag likely uncovered topics.", advice: "Act as a senior editor. Give practical editorial advice, identify gaps and risks, suggest a stronger angle and list the next reporting steps." };
        const published = action === "research" ? await env.DB.prepare("SELECT title, slug FROM articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 80").all<{ title: string; slug: string }>() : { results: [] as { title: string; slug: string }[] };
        const coverageText = published.results.length ? "\nRECENTLY PUBLISHED BY THE DAILY PSALMIST (compare against these):\n" + published.results.map(item => "- " + item.title + " (/story/" + item.slug + ")").join("\n") : "";
        const sourceText = (sources.length ? "\nWEB SEARCH LEADS (unverified; cite URLs and do not treat as confirmed):\n" + sources.map((item, index) => (index + 1) + ". " + item.title + "\n" + item.description + "\n" + item.url).join("\n\n") : "") + coverageText;
        let answer: string;
        try {
          answer = await generateAiText(env, [{ role: "system", content: "You are The Daily Psalmist's senior newsroom assistant. Prioritise accuracy, Kenyan context where relevant, balanced language and ethical journalism. Never fabricate facts, sources, quotes, dates or statistics. Clearly flag claims requiring independent verification. AI output is a draft for a human journalist, never publish automatically. Format cleanly for a professional newsroom: use natural paragraphs, concise plain-text section headings without # symbols, and bullet lists only where they improve clarity. Avoid decorative asterisks, repeated bold markers and unnecessary Markdown." }, { role: "user", content: tasks[action] + "\n\nTopic/request: " + prompt + "\nHeadline: " + title + "\nArticle material: " + content + sourceText }]);
        } catch {
          return fail("The AI service is temporarily unable to complete this request. Please try again in a moment.", 502);
        }
        await audit(env, user.id, "ai_newsroom_used", "ai", action);
        return json({ answer, sources });
      }

      if (request.method === "POST" && url.pathname === "/api/ai/image") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("Editorial access required.", 403);
        if (!env.AI || !env.MEDIA) return fail("AI image generation or media storage is not configured.", 503);
        const wait = await consumeRateLimit(env, "ai-image:" + user.id, 3, 3600);
        if (wait) return json({ error: "You have reached the image-generation limit of 3 per hour. Try again later." }, 429, { "retry-after": String(wait) });
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1200) : "";
        if (prompt.length < 12) return fail("Describe the editorial image in at least 12 characters.", 400);
        let storedBytes = 0, cursor: string | undefined;
        do { const page = await env.MEDIA.list({ prefix: "articles/", cursor, limit: 1000 }); storedBytes += page.objects.reduce((sum, object) => sum + object.size, 0); cursor = page.truncated ? page.cursor : undefined; } while (cursor);
        if (storedBytes >= 10_000_000_000) return fail("Media storage is full. Remove unused files before generating another image.", 507);
        const generated = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: "Create an original editorial illustration for a news publication. Do not include text, captions, logos, watermarks, or pretend to depict a real photograph. " + prompt, steps: 4 });
        const encoded = typeof generated?.image === "string" ? generated.image : "";
        if (!encoded) return fail("The image model did not return an image. Please try another description.", 502);
        const binary = atob(encoded), bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        if (bytes.byteLength > 5 * 1024 * 1024 || storedBytes + bytes.byteLength > 10_000_000_000) return fail("The generated image exceeds the available media storage allowance.", 507);
        const key = "articles/" + user.id + "/ai-" + crypto.randomUUID() + ".jpg";
        await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { uploadedBy: user.id, mediaType: "ai-generated", aiGenerated: "true" } });
        await audit(env, user.id, "ai_image_generated", "media", key);
        return json({ url: new URL("/media/" + key, request.url).toString(), key, aiGenerated: true }, 201);
      }

      if (request.method === "GET" && url.pathname === "/api/live/status") {
        const row = await env.DB.prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'live_broadcast'").first<{setting_value:string}>();
        let live: any = null;
        try { live = row?.setting_value ? JSON.parse(row.setting_value) : null; } catch {}
        if (!live || !live.embedUrl) return json({ live: false });
        if (live.status === "scheduled" && live.scheduledAt) {
          const scheduledTime = Date.parse(live.scheduledAt);
          if (!Number.isFinite(scheduledTime)) return json({ live: false });
          if (scheduledTime > Date.now()) {
            return json({ live: false, scheduled: true, provider: live.provider || "youtube", title: live.title, embedUrl: live.embedUrl, watchUrl: live.watchUrl, scheduledAt: live.scheduledAt });
          }
          live.status = "live";
          live.startedAt = live.scheduledAt;
          await env.DB.prepare("UPDATE site_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = 'live_broadcast'").bind(JSON.stringify(live)).run();
          await audit(env, live.startedBy || null, "youtube_live_schedule_started", "live_broadcast", live.id);
        }
        if (live.status !== "live") return json({ live: false });
        return json({ live: true, provider: live.provider || "youtube", title: live.title, embedUrl: live.embedUrl, watchUrl: live.watchUrl, startedAt: live.startedAt });
      }

      if (request.method === "POST" && url.pathname === "/api/admin/live/youtube") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Only the administrator can publish a live broadcast.", 403);
        const body = await bodyJson(request);
        const title = typeof body?.title === "string" ? body.title.trim().slice(0, 120) : "";
        const rawUrl = typeof body?.youtubeUrl === "string" ? body.youtubeUrl.trim() : "";
        const scheduledAt = typeof body?.scheduledAt === "string" && body.scheduledAt ? body.scheduledAt : null;
        const scheduledTime = scheduledAt ? Date.parse(scheduledAt) : null;
        if (title.length < 5) return fail("Enter a broadcast title of at least 5 characters.", 400);
        if (scheduledAt && (!Number.isFinite(scheduledTime) || scheduledTime! <= Date.now())) return fail("Choose a valid future date and time for the scheduled broadcast.", 400);
        let parsed: URL;
        try { parsed = new URL(rawUrl); } catch { return fail("Enter a valid YouTube Live link.", 400); }
        if (parsed.protocol !== "https:" || !["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(parsed.hostname)) return fail("Use a YouTube video or live link beginning with https://www.youtube.com or https://youtu.be.", 400);
        let videoId = "";
        if (parsed.hostname === "youtu.be") videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
        else if (parsed.pathname === "/watch") videoId = parsed.searchParams.get("v") || "";
        else if (["/live/", "/embed/", "/shorts/"].some(prefix => parsed.pathname.startsWith(prefix))) videoId = parsed.pathname.split("/").filter(Boolean)[1] || "";
        if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return fail("That link does not contain a valid YouTube video ID. Copy the live stream's share link from YouTube Studio.", 400);
        const current = await env.DB.prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'live_broadcast'").first<{setting_value:string}>();
        let existing: any = null; try { existing = current?.setting_value ? JSON.parse(current.setting_value) : null; } catch {}
        if (existing?.status === "live" || existing?.status === "scheduled") return fail("A live or scheduled broadcast already exists. Remove it before adding another.", 409);
        const live = { id: "youtube:" + videoId, provider: "youtube", videoId, title, status: scheduledAt ? "scheduled" : "live", embedUrl: "https://www.youtube-nocookie.com/embed/" + videoId + "?autoplay=1&rel=0", watchUrl: "https://www.youtube.com/watch?v=" + videoId, ...(scheduledAt ? { scheduledAt } : { startedAt: new Date().toISOString() }), startedBy: user.id };
        await env.DB.prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('live_broadcast', ?, CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP").bind(JSON.stringify(live)).run();
        await audit(env, user.id, scheduledAt ? "youtube_live_scheduled" : "youtube_live_published", "live_broadcast", live.id);
        return json({ ok: true, title, watchUrl: live.watchUrl, scheduled: Boolean(scheduledAt), scheduledAt }, 201);
      }

      if (request.method === "POST" && url.pathname === "/api/admin/live/start") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Only the administrator can start a live broadcast.", 403);
        if (!env.CF_STREAM_ACCOUNT_ID || !env.CF_STREAM_API_TOKEN) return fail("Live broadcasting is not configured yet. Cloudflare Stream credentials are required.", 503);
        const body = await bodyJson(request);
        const title = typeof body?.title === "string" ? body.title.trim().slice(0, 120) : "";
        if (title.length < 5) return fail("Enter a broadcast title of at least 5 characters.", 400);
        const current = await env.DB.prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'live_broadcast'").first<{setting_value:string}>();
        let existing: any = null; try { existing = current?.setting_value ? JSON.parse(current.setting_value) : null; } catch {}
        if (existing?.status === "live" || existing?.status === "starting") return fail("A live broadcast is already active or starting.", 409);
        const response = await fetch("https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(env.CF_STREAM_ACCOUNT_ID) + "/stream/live_inputs", {
          method: "POST",
          headers: { authorization: "Bearer " + env.CF_STREAM_API_TOKEN, "content-type": "application/json" },
          body: JSON.stringify({ enabled: true, meta: { name: title }, preferLowLatency: true, recording: { mode: "off", hideLiveViewerCount: true, requireSignedURLs: false } })
        });
        const payload: any = await response.json().catch(() => null);
        const input = payload?.result;
        if (!response.ok || !payload?.success || !input?.webRTC?.url || !input?.webRTCPlayback?.url) {
          console.error("[daily-psalmist] Stream live input creation failed", { status: response.status });
          return fail("Cloudflare Stream could not create the live input. Check Stream activation and API token permissions.", 502);
        }
        const live = { id: input.uid, title, status: "starting", publishUrl: input.webRTC.url, playbackUrl: input.webRTCPlayback.url, startedAt: new Date().toISOString(), startedBy: user.id };
        await env.DB.prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('live_broadcast', ?, CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP").bind(JSON.stringify(live)).run();
        await audit(env, user.id, "live_broadcast_created", "live_broadcast", input.uid);
        return json({ ok: true, id: input.uid, publishUrl: live.publishUrl, playbackUrl: live.playbackUrl, title }, 201);
      }

      if (request.method === "POST" && (url.pathname === "/api/admin/live/activate" || url.pathname === "/api/admin/live/end")) {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Only the administrator can manage live broadcasts.", 403);
        const row = await env.DB.prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'live_broadcast'").first<{setting_value:string}>();
        let live: any = null; try { live = row?.setting_value ? JSON.parse(row.setting_value) : null; } catch {}
        if (url.pathname.endsWith("/end")) {
          if (!live || !["live", "scheduled"].includes(live.status)) return fail("There is no live or scheduled broadcast to remove.", 404);
          const wasScheduled = live.status === "scheduled";
          live.status = "ended"; live.endedAt = new Date().toISOString();
          delete live.publishUrl; delete live.playbackUrl; delete live.embedUrl;
          await env.DB.prepare("UPDATE site_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = 'live_broadcast'").bind(JSON.stringify(live)).run();
          await audit(env, user.id, wasScheduled ? "youtube_live_schedule_cancelled" : "live_broadcast_ended", "live_broadcast", live.id || null);
          return json({ ok: true });
        }
        if (!live?.id) return fail("There is no live broadcast to update.", 404);
        if (url.pathname.endsWith("/activate")) {
          live.status = "live";
          live.startedAt = new Date().toISOString();
          await env.DB.prepare("UPDATE site_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = 'live_broadcast'").bind(JSON.stringify(live)).run();
          await audit(env, user.id, "live_broadcast_started", "live_broadcast", live.id);
          return json({ ok: true });
        }
        live.status = "ended"; live.endedAt = new Date().toISOString(); delete live.publishUrl; delete live.playbackUrl;
        await env.DB.prepare("UPDATE site_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = 'live_broadcast'").bind(JSON.stringify(live)).run();
        await audit(env, user.id, "live_broadcast_ended", "live_broadcast", live.id);
        return json({ ok: true });
      }
      if (request.method === "GET" && url.pathname === "/api/health")
        return json({ ok: true, service: "daily-psalmist-api" });

      if (request.method === "GET" && url.pathname === "/api/categories") {
        const result = await env.DB.prepare(
          "SELECT id, name, slug, description, display_order FROM categories ORDER BY display_order, name"
        ).all();
        return json({ categories: result.results ?? [] });
      }

      if (request.method === "GET" && url.pathname === "/api/articles") {
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20) || 20, 1), 50);
        const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);
        const category = url.searchParams.get("category");
        const sql = `
          SELECT a.id, a.title, a.slug, a.excerpt, a.featured_image_url, a.video_url,
                 a.external_link, a.language, a.published_at, a.views_count,
                 c.name AS category_name, c.slug AS category_slug, u.full_name AS author_name
          FROM articles a LEFT JOIN categories c ON c.id = a.category_id
          LEFT JOIN users u ON u.id = a.author_id
          WHERE a.status = 'published' AND a.published_at IS NOT NULL
            AND julianday(a.published_at) <= julianday('now')
          ${category ? "AND c.slug = ? " : ""}
          ORDER BY a.published_at DESC LIMIT ? OFFSET ?`;
        const stmt = category ? env.DB.prepare(sql).bind(category, limit, offset) :
          env.DB.prepare(sql).bind(limit, offset);
        const result = await stmt.all();
        return json({ articles: result.results ?? [], limit, offset });
      }



      const commentsMatch = url.pathname.match(/^\/api\/articles\/([a-z0-9-]{1,120})\/comments$/i);
      if (commentsMatch && request.method === "GET") {
        const article = await env.DB.prepare(`
          SELECT id FROM articles
          WHERE slug = ? AND status = 'published' AND published_at IS NOT NULL
            AND julianday(published_at) <= julianday('now')
          LIMIT 1
        `).bind(commentsMatch[1]).first<{id:string}>();
        if (!article) return fail("Story not found.", 404);
        const result = await env.DB.prepare(`
          SELECT c.id, c.parent_id, c.body, c.created_at,
                 u.full_name AS author_name, u.username
          FROM comments c JOIN users u ON u.id = c.user_id
          WHERE c.article_id = ? AND c.status = 'visible'
          ORDER BY c.created_at ASC LIMIT 100
        `).bind(article.id).all();
        return json({ comments: result.results ?? [] });
      }

      if (commentsMatch && request.method === "POST") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in to join the conversation.", 401);
        if (user.role !== "reader" && user.role !== "author" && user.role !== "editor" && user.role !== "admin")
          return fail("Your account cannot comment.", 403);
        const commentRetryAfter = await consumeRateLimit(env, "comment:user:" + user.id, 3, 60);
        if (commentRetryAfter) return json({ error: "You are commenting too quickly. Please wait before trying again." }, 429, { "retry-after": String(commentRetryAfter) });
        const article = await env.DB.prepare(`
          SELECT id FROM articles
          WHERE slug = ? AND status = 'published' AND published_at IS NOT NULL
            AND julianday(published_at) <= julianday('now')
          LIMIT 1
        `).bind(commentsMatch[1]).first<{id:string}>();
        if (!article) return fail("Story not found.", 404);
        const body = await bodyJson(request);
        if (!body) return fail("Invalid request body.", 400);
        const content = typeof body.body === "string" ? body.body.trim() : "";
        const parentId = typeof body.parentId === "string" ? body.parentId : null;
        if (content.length < 2 || content.length > 2000)
          return fail("Comments must be between 2 and 2,000 characters.", 400);
        if (parentId) {
          const parent = await env.DB.prepare(
            "SELECT id FROM comments WHERE id = ? AND article_id = ? AND status = 'visible'"
          ).bind(parentId, article.id).first();
          if (!parent) return fail("The comment you are replying to is unavailable.", 400);
        }
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO comments (id, article_id, user_id, parent_id, body, status) VALUES (?, ?, ?, ?, ?, 'visible')"
        ).bind(id, article.id, user.id, parentId, content).run();
        await audit(env, user.id, "comment_created", "comment", id);
        const comment = await env.DB.prepare(`
          SELECT c.id, c.parent_id, c.body, c.created_at,
                 u.full_name AS author_name, u.username
          FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
        `).bind(id).first();
        return json({ comment }, 201);
      }

      const reportMatch = url.pathname.match(/^\/api\/comments\/([a-f0-9-]{36})\/report$/i);
      if (reportMatch && request.method === "POST") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in to report a comment.", 401);
        const reportRetryAfter = await consumeRateLimit(env, "report:user:" + user.id, 10, 86400);
        if (reportRetryAfter) return json({ error: "You have reached the daily comment-report limit." }, 429, { "retry-after": String(reportRetryAfter) });
        const body = await bodyJson(request);
        if (!body) return fail("Invalid request body.", 400);
        const reason = typeof body.reason === "string" ? body.reason : "";
        const details = typeof body.details === "string" ? body.details.trim().slice(0, 500) : null;
        if (!["spam","harassment","misinformation","other"].includes(reason))
          return fail("Select a valid report reason.", 400);
        const comment = await env.DB.prepare(
          "SELECT id FROM comments WHERE id = ? AND status = 'visible'"
        ).bind(reportMatch[1]).first();
        if (!comment) return fail("Comment not found.", 404);
        try {
          const id = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO comment_reports (id, comment_id, reporter_id, reason, details) VALUES (?, ?, ?, ?, ?)"
          ).bind(id, reportMatch[1], user.id, reason, details).run();
        } catch { return fail("You have already reported this comment.", 409); }
        await audit(env, user.id, "comment_reported", "comment", reportMatch[1]);
        return json({ ok: true }, 201);
      }

      if (url.pathname === "/api/editor/comment-reports" && request.method === "GET") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin" && user.role !== "editor") return fail("Editorial access required.", 403);
        const result = await env.DB.prepare(`
          SELECT r.id, r.reason, r.details, r.status, r.created_at,
                 c.id AS comment_id, c.body AS comment_body, c.status AS comment_status,
                 a.title AS article_title, reporter.full_name AS reporter_name
          FROM comment_reports r
          JOIN comments c ON c.id = r.comment_id
          JOIN articles a ON a.id = c.article_id
          JOIN users reporter ON reporter.id = r.reporter_id
          WHERE r.status = 'open'
          ORDER BY r.created_at ASC LIMIT 100
        `).all();
        return json({ reports: result.results ?? [] });
      }

      const moderationMatch = url.pathname.match(/^\/api\/editor\/comments\/([a-f0-9-]{36})$/i);
      if (moderationMatch && request.method === "PATCH") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin" && user.role !== "editor") return fail("Editorial access required.", 403);
        const body = await bodyJson(request);
        if (!body || !["visible","hidden","removed"].includes(String(body.status)))
          return fail("Select a valid comment status.", 400);
        const result = await env.DB.prepare(
          "UPDATE comments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
        ).bind(body.status, moderationMatch[1]).run();
        if (!result.meta.changes) return fail("Comment not found.", 404);
        await audit(env, user.id, "comment_moderated", "comment", moderationMatch[1]);
        return json({ ok: true });
      }

      const reportStatusMatch = url.pathname.match(/^\/api\/editor\/comment-reports\/([a-f0-9-]{36})$/i);
      if (reportStatusMatch && request.method === "PATCH") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin" && user.role !== "editor") return fail("Editorial access required.", 403);
        const body = await bodyJson(request);
        if (!body || !["reviewed","dismissed","actioned"].includes(String(body.status)))
          return fail("Select a valid report status.", 400);
        const result = await env.DB.prepare(
          "UPDATE comment_reports SET status = ? WHERE id = ? AND status = 'open'"
        ).bind(body.status, reportStatusMatch[1]).run();
        if (!result.meta.changes) return fail("Open report not found.", 404);
        await audit(env, user.id, "comment_report_reviewed", "comment_report", reportStatusMatch[1]);
        return json({ ok: true });
      }

      const storyMatch = url.pathname.match(/^\/api\/articles\/([a-z0-9-]{1,120})$/i);
      if (request.method === "GET" && storyMatch) {
        const slug = storyMatch[1];
        const existing = await env.DB.prepare(`
          SELECT id FROM articles
          WHERE slug = ? AND status = 'published' AND published_at IS NOT NULL
            AND julianday(published_at) <= julianday('now')
          LIMIT 1
        `).bind(slug).first<{id:string}>();
        if (!existing) return fail("Story not found.", 404);
        await env.DB.prepare("UPDATE articles SET views_count = views_count + 1 WHERE id = ?")
          .bind(existing.id).run();
        const article = await env.DB.prepare(`
          SELECT a.id, a.title, a.slug, a.excerpt, a.body, a.featured_image_url,
                 a.video_url, a.external_link, a.language, a.published_at, a.views_count,
                 c.name AS category_name, c.slug AS category_slug, u.full_name AS author_name
          FROM articles a LEFT JOIN categories c ON c.id = a.category_id
          LEFT JOIN users u ON u.id = a.author_id
          WHERE a.id = ?
          LIMIT 1
        `).bind(existing.id).first();
        return json({ article });
      }

      if (request.method === "POST" && url.pathname === "/api/auth/register") {
        diagnosticStage = "registration.rate_limit";
        const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
        const retryAfter = await consumeRateLimit(env, "register:ip:" + ip, 5, 3600);
        if (retryAfter) return json({ error: "Too many registration attempts. Try again later." }, 429, { "retry-after": String(retryAfter) });
        diagnosticStage = "registration.parse_body";
        const body = await bodyJson(request); if (!body) return fail("Invalid request body", 400);
        const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
        const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";
        const language = body.preferredLanguage === "sw" ? "sw" : "en";
        const accountType = body.accountType === undefined ? "reader" : body.accountType;
        if (accountType !== "reader" && accountType !== "writer") return fail("Choose Reader or Writer/Editor.", 400);
        const role = accountType === "writer" ? "author" : "reader";
        if (fullName.length < 2 || fullName.length > 100) return fail("Enter your full name.", 400);
        if (!/^[a-z0-9_]{3,24}$/.test(username)) return fail("Username must be 3 to 24 characters using letters, numbers or underscores.", 400);
        if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("A valid email address is required.", 400);
        if (password.length < 12 || password.length > 128) return fail("Password must be at least 12 characters.", 400);
        diagnosticStage = "registration.password_hash";
        const passwordHash = await hashPassword(password), id = crypto.randomUUID();
        try {
          diagnosticStage = "registration.insert_user";
          await env.DB.prepare("INSERT INTO users (id, full_name, username, email, password_hash, role, preferred_language, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')").bind(id, fullName, username, email, passwordHash, role, language).run();
        } catch { return fail("That username or email may already be registered.", 409); }
        try {
          diagnosticStage = "registration.create_verification_token";
          const token = await createVerificationToken(env, id);
          diagnosticStage = "registration.send_verification_email";
          const emailResult = await sendVerificationEmail(env, request, email, fullName, token);
          diagnosticStage = "registration.audit";
          await audit(env, id, role === "author" ? "writer_editor_registered_pending_verification" : "reader_registered_pending_verification", "user", id);
          const accountLabel = role === "author" ? "Writer/Editor" : "Reader";
          return json({ verificationPending: true, accountType, emailSent: emailResult.ok, emailDiagnostic: emailResult.diagnostic, email, message: emailResult.ok ? `${accountLabel} account created. Check your inbox to verify your email and activate it.` : `${accountLabel} account saved, but the verification email could not be sent yet. Please try resending later.` }, 201);
        } catch {
          return json({ verificationPending: true, emailSent: false, email, message: "Your account is saved, but we could not send the verification email. Please try again shortly." }, 201);
        }
      }

      if (request.method === "POST" && url.pathname === "/api/auth/login") {
        const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
        const ipRetryAfter = await consumeRateLimit(env, "login:ip:" + ip, 15, 900);
        if (ipRetryAfter) return json({ error: "Too many sign-in attempts. Try again later." }, 429, { "retry-after": String(ipRetryAfter) });
        const body = await bodyJson(request); if (!body) return fail("Invalid request body", 400);
        const login = typeof body.login === "string" ? body.login.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";
        if (!login || !password || password.length > 128) return fail("Invalid username/email or password.", 401);
        const accountRetryAfter = await consumeRateLimit(env, "login:account:" + login, 8, 900);
        if (accountRetryAfter) return json({ error: "Too many sign-in attempts for this account. Try again later." }, 429, { "retry-after": String(accountRetryAfter) });
        const row = await env.DB.prepare(
          "SELECT id, password_hash, status FROM users WHERE username = ? OR email = ? LIMIT 1"
        ).bind(login, login).first<{id:string;password_hash:string;status:string}>();
        if (!row || !(await verifyPassword(password, row.password_hash))) return fail("Invalid username/email or password.", 401);
        if (row.status === "pending") return fail("Please verify your email before signing in. Use the resend option if you need a new link.", 403);
        if (row.status !== "active") return fail("This account is unavailable.", 403);
        const token = await issueSession(env, row.id);
        const user = await env.DB.prepare(
          "SELECT id, full_name, username, email, role, preferred_language, status FROM users WHERE id = ?"
        ).bind(row.id).first<User>();
        return json({ user: safeUser(user!) }, 200, { "set-cookie": cookie(token, SESSION_DAYS * 86400) });
      }

      if (request.method === "POST" && url.pathname === "/api/auth/verify-email") {
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const token = typeof body.token === "string" ? body.token : "";
        if (token.length < 32 || token.length > 128) return fail("This verification link is invalid or expired.", 400);
        const tokenHash = await sha256(token);
        const row = await env.DB.prepare("SELECT t.user_id FROM email_verification_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ? AND t.used_at IS NULL AND julianday(t.expires_at) > julianday('now') AND u.status = 'pending' LIMIT 1").bind(tokenHash).first<{user_id:string}>();
        if (!row) return fail("This verification link is invalid, expired or already used. Request a new one.", 400);
        const consumed = await env.DB.prepare("UPDATE email_verification_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ? AND used_at IS NULL AND julianday(expires_at) > julianday('now')").bind(tokenHash).run();
        if (!consumed.meta.changes) return fail("This verification link has already been used. Request a new one.", 400);
        const activated = await env.DB.prepare("UPDATE users SET status = 'active', email_verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'").bind(row.user_id).run();
        if (!activated.meta.changes) return fail("This account could not be activated. Request a new verification link.", 400);
        await env.DB.prepare("DELETE FROM email_verification_tokens WHERE user_id = ? AND token_hash <> ?").bind(row.user_id, tokenHash).run();
        await audit(env, row.user_id, "email_verified", "user", row.user_id);
        return json({ ok: true, message: "Your email is verified. You can now sign in." });
      }

      if (request.method === "POST" && url.pathname === "/api/auth/resend-verification") {
        const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
        const ipWait = await consumeRateLimit(env, "verify-resend:ip:" + ip, 10, 3600);
        if (ipWait) return json({ error: "Too many requests. Please try again later." }, 429, { "retry-after": String(ipWait) });
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.", 400);
        const emailWait = await consumeRateLimit(env, "verify-resend:email:" + email, 3, 3600);
        if (emailWait) return json({ error: "Please wait before requesting another verification email." }, 429, { "retry-after": String(emailWait) });
        const user = await env.DB.prepare("SELECT id, full_name FROM users WHERE email = ? AND status = 'pending' LIMIT 1").bind(email).first<{id:string;full_name:string}>();
        let emailDiagnostic: string | undefined;
        if (user) {
          const token = await createVerificationToken(env, user.id);
          const emailResult = await sendVerificationEmail(env, request, email, user.full_name, token);
          emailDiagnostic = emailResult.diagnostic;
        }
        return json({ ok: true, emailDiagnostic, message: "If this address has an unverified account, a new verification email will be sent." });
      }

      if (request.method === "POST" && url.pathname === "/api/auth/logout") {
        const token = readCookie(request);
        if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
        return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
      }

      if (request.method === "GET" && url.pathname === "/api/auth/me") {
        const user = await currentUser(request, env);
        return user ? json({ user: safeUser(user) }) : fail("Not signed in.", 401);
      }

      if (url.pathname === "/api/editor/articles" && request.method === "GET") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("You do not have editorial access.", 403);
        const includeContent = url.searchParams.get("includeContent") === "1";
        const fields = includeContent ? "id, title, slug, excerpt, body, category_id, status, language, updated_at" : "id, title, slug, status, language, updated_at";
        const result = user.role === "author"
          ? await env.DB.prepare(`SELECT ${fields} FROM articles WHERE author_id = ? ORDER BY updated_at DESC LIMIT 100`).bind(user.id).all()
          : await env.DB.prepare(`SELECT ${fields} FROM articles ORDER BY updated_at DESC LIMIT 100`).all();
        return json({ articles: result.results ?? [] });
      }

      if (url.pathname === "/api/editor/articles" && request.method === "POST") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("You do not have editorial access.", 403);
        const body = await bodyJson(request); if (!body) return fail("Invalid request body", 400);
        const title = typeof body.title === "string" ? body.title.trim() : "";
        const content = typeof body.body === "string" ? body.body.trim() : "";
        const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim().slice(0, 500) : null;
        const language = body.language === "sw" ? "sw" : "en";
        const categoryId = typeof body.categoryId === "string" ? body.categoryId : null;
        if (title.length < 5 || title.length > 180 || content.length < 30 || content.length > 100000)
          return fail("A title (5 to 180 characters) and article body (30 to 100,000 characters) are required.", 400);
        if (categoryId) {
          const exists = await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(categoryId).first();
          if (!exists) return fail("Category not found.", 400);
        }
        const id = crypto.randomUUID(), slug = slugify(title) + "-" + id.slice(0, 8);
        await env.DB.prepare(`
          INSERT INTO articles (id, author_id, category_id, title, slug, excerpt, body, language, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft')
        `).bind(id, user.id, categoryId, title, slug, excerpt, content, language).run();
        await audit(env, user.id, "article_created", "article", id);
        return json({ article: { id, title, slug, status: "draft" } }, 201);
      }

      const articleMatch = url.pathname.match(/^\/api\/editor\/articles\/([a-f0-9-]{36})$/i);
      if (articleMatch && request.method === "PATCH") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (!canManageArticles(user)) return fail("You do not have editorial access.", 403);
        const article = await env.DB.prepare("SELECT id, author_id, status FROM articles WHERE id = ?")
          .bind(articleMatch[1]).first<{id:string;author_id:string;status:string}>();
        if (!article) return fail("Article not found.", 404);
        if (!canEdit(user, article)) return fail("You cannot edit this article.", 403);

        const body = await bodyJson(request); if (!body) return fail("Invalid request body", 400);
        const fields: string[] = [], values: unknown[] = [];
        for (const [key, column, max] of [
          ["title","title",180],["body","body",100000],["excerpt","excerpt",500]
        ] as const) {
          if (body[key] !== undefined) {
            if (typeof body[key] !== "string" || (key !== "excerpt" && !body[key].trim()) || body[key].length > max)
              return fail(`Invalid ${key}.`, 400);
            fields.push(column + " = ?"); values.push(body[key].trim());
          }
        }
        if (body.categoryId !== undefined) {
          if (body.categoryId !== null && (typeof body.categoryId !== "string" || !(await env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(body.categoryId).first()))) return fail("Category not found.", 400);
          fields.push("category_id = ?"); values.push(body.categoryId || null);
        }
        if (body.language !== undefined) {
          if (body.language !== "en" && body.language !== "sw") return fail("Invalid language.", 400);
          fields.push("language = ?"); values.push(body.language);
        }
        if (body.status !== undefined) {
          const allowed = user.role === "admin" || user.role === "editor"
            ? ["draft","review","published","archived"] : ["draft","review","published","archived"];
          if (typeof body.status !== "string" || !allowed.includes(body.status))
            return fail("You are not allowed to set that publication status.", 403);
          fields.push("status = ?"); values.push(body.status);
          fields.push("published_at = ?"); values.push(body.status === "published" ? new Date().toISOString() : null);
        }
        if (!fields.length) return fail("No supported changes supplied.", 400);
        fields.push("updated_at = CURRENT_TIMESTAMP");
        values.push(article.id);
        await env.DB.prepare("UPDATE articles SET " + fields.join(", ") + " WHERE id = ?").bind(...values).run();
        await audit(env, user.id, "article_updated", "article", article.id);
        return json({ ok: true });
      }

      if (request.method === "GET" && url.pathname === "/api/ads") {
        const placement = url.searchParams.get("placement") || "home_top";
        if (!["home_top", "home_inline", "story_inline"].includes(placement)) return fail("Invalid ad placement.", 400);
        const result = await env.DB.prepare("SELECT id, advertiser_name, headline, description, image_url, destination_url, placement FROM ad_campaigns WHERE status = 'approved' AND placement = ? AND julianday(starts_at) <= julianday('now') AND julianday(ends_at) >= julianday('now') ORDER BY created_at DESC LIMIT 3").bind(placement).all();
        return json({ ads: result.results ?? [] });
      }

      if (request.method === "POST" && /^\/api\/ads\/[a-f0-9-]{36}\/event$/i.test(url.pathname)) {
        const match = url.pathname.match(/^\/api\/ads\/([a-f0-9-]{36})\/event$/i)!;
        const body = await bodyJson(request);
        const eventType = body?.eventType;
        if (eventType !== "impression" && eventType !== "click") return fail("Invalid ad event.", 400);
        const campaign = await env.DB.prepare("SELECT id FROM ad_campaigns WHERE id = ? AND status = 'approved' AND julianday(starts_at) <= julianday('now') AND julianday(ends_at) >= julianday('now') LIMIT 1").bind(match[1]).first<{id:string}>();
        if (!campaign) return fail("Advertisement is no longer active.", 404);
        const day = new Date().toISOString().slice(0, 10);
        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        const agent = request.headers.get("User-Agent") || "unknown";
        const visitorHash = await sha256("daily-psalmist-ad:" + ip + ":" + agent + ":" + day);
        const inserted = await env.DB.prepare("INSERT OR IGNORE INTO ad_event_dedup (campaign_id, event_type, visitor_hash, stat_date) VALUES (?, ?, ?, ?)").bind(campaign.id, eventType, visitorHash, day).run();
        if (inserted.meta.changes) {
          const column = eventType === "impression" ? "impressions" : "clicks";
          await env.DB.prepare("INSERT INTO ad_daily_stats (campaign_id, stat_date, " + column + ") VALUES (?, ?, 1) ON CONFLICT(campaign_id, stat_date) DO UPDATE SET " + column + " = " + column + " + 1").bind(campaign.id, day).run();
        }
        return json({ ok: true });
      }

      if (request.method === "GET" && url.pathname === "/api/ads/config") {
        const result = await env.DB.prepare("SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN ('adsense_client','adsense_home_top','adsense_home_inline','adsense_story_inline')").all<{setting_key:string;setting_value:string}>();
        const settings: Record<string,string> = {};
        for (const item of result.results ?? []) settings[item.setting_key] = item.setting_value;
        return json({ settings });
      }

      if (url.pathname === "/api/admin/ads" && request.method === "GET") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Administrator access required.", 403);
        const result = await env.DB.prepare("SELECT c.*, COALESCE(SUM(s.impressions), 0) AS impressions, COALESCE(SUM(s.clicks), 0) AS clicks FROM ad_campaigns c LEFT JOIN ad_daily_stats s ON s.campaign_id = c.id GROUP BY c.id ORDER BY c.created_at DESC LIMIT 100").all();
        const settingsResult = await env.DB.prepare("SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN ('adsense_client','adsense_home_top','adsense_home_inline','adsense_story_inline')").all<{setting_key:string;setting_value:string}>();
        const settings: Record<string,string> = {};
        for (const item of settingsResult.results ?? []) settings[item.setting_key] = item.setting_value;
        return json({ campaigns: result.results ?? [], settings });
      }

      if (url.pathname === "/api/admin/ads" && request.method === "POST") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Administrator access required.", 403);
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const advertiser = typeof body.advertiserName === "string" ? body.advertiserName.trim() : "";
        const email = typeof body.contactEmail === "string" ? body.contactEmail.trim().toLowerCase() : "";
        const headline = typeof body.headline === "string" ? body.headline.trim() : "";
        const description = typeof body.description === "string" ? body.description.trim().slice(0, 240) : "";
        const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
        const destinationUrl = typeof body.destinationUrl === "string" ? body.destinationUrl.trim() : "";
        const placement = body.placement;
        const startsAt = typeof body.startsAt === "string" ? body.startsAt : "";
        const endsAt = typeof body.endsAt === "string" ? body.endsAt : "";
        const validUrl = (value: string) => { try { const parsed = new URL(value); return parsed.protocol === "https:" || parsed.protocol === "http:"; } catch { return false; } };
        if (advertiser.length < 2 || advertiser.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter the advertiser's name and a valid contact email.", 400);
        if (headline.length < 3 || headline.length > 120 || !validUrl(imageUrl) || !validUrl(destinationUrl)) return fail("Enter a headline and valid image and destination URLs.", 400);
        if (!["home_top", "home_inline", "story_inline"].includes(String(placement))) return fail("Select a valid ad placement.", 400);
        if (!Number.isFinite(Date.parse(startsAt)) || !Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) <= Date.parse(startsAt)) return fail("Choose a valid campaign date range.", 400);
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO ad_campaigns (id, advertiser_name, contact_email, headline, description, image_url, destination_url, placement, starts_at, ends_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)").bind(id, advertiser, email, headline, description, imageUrl, destinationUrl, placement, new Date(startsAt).toISOString(), new Date(endsAt).toISOString(), user.id).run();
        await audit(env, user.id, "ad_campaign_created", "ad_campaign", id);
        return json({ id, status: "draft" }, 201);
      }

      const adAdminMatch = url.pathname.match(/^\/api\/admin\/ads\/([a-f0-9-]{36})$/i);
      if (adAdminMatch && request.method === "PATCH") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Administrator access required.", 403);
        const body = await bodyJson(request);
        if (!body || !["draft", "approved", "paused", "rejected"].includes(String(body.status))) return fail("Select a valid campaign status.", 400);
        const result = await env.DB.prepare("UPDATE ad_campaigns SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(body.status, adAdminMatch[1]).run();
        if (!result.meta.changes) return fail("Campaign not found.", 404);
        await audit(env, user.id, "ad_campaign_status_changed", "ad_campaign", adAdminMatch[1]);
        return json({ ok: true });
      }

      if (request.method === "PATCH" && url.pathname === "/api/admin/ads/config") {
        const user = await currentUser(request, env);
        if (!user) return fail("Sign in required.", 401);
        if (user.role !== "admin") return fail("Administrator access required.", 403);
        const body = await bodyJson(request); if (!body) return fail("Invalid request body.", 400);
        const client = typeof body.client === "string" ? body.client.trim() : "";
        const homeTop = typeof body.homeTop === "string" ? body.homeTop.trim() : "";
        const homeInline = typeof body.homeInline === "string" ? body.homeInline.trim() : "";
        const storyInline = typeof body.storyInline === "string" ? body.storyInline.trim() : "";
        if (client && !/^ca-pub-\d{16}$/.test(client)) return fail("Publisher ID must look like ca-pub- followed by 16 digits.", 400);
        for (const slot of [homeTop, homeInline, storyInline]) if (slot && !/^\d{6,20}$/.test(slot)) return fail("Ad slot IDs must contain 6 to 20 digits.", 400);
        for (const [key, value] of [["adsense_client",client],["adsense_home_top",homeTop],["adsense_home_inline",homeInline],["adsense_story_inline",storyInline]] as const) {
          await env.DB.prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = CURRENT_TIMESTAMP").bind(key, value).run();
        }
        await audit(env, user.id, "adsense_settings_updated", "site_settings", null);
        return json({ ok: true });
      }

      if (url.pathname.startsWith("/api/")) return fail("Not found.", 404);
      return fail("Not found.", 404);
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      console.error("[daily-psalmist] API request failed", {
        path: url.pathname,
        method: request.method,
        stage: diagnosticStage,
        errorName,
      });
      return json({ error: "Service temporarily unavailable.", diagnostic: diagnosticStage + ":" + errorName }, 503);
    }
}

export async function handleMedia(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return fail("Method not allowed.", 405);
  try {
    const url = new URL(request.url);
    let key = "";
    try { key = decodeURIComponent(url.pathname.slice("/media/".length)); } catch { return fail("Image not found.", 404); }
    const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
    if (!new RegExp("^articles/" + uuid + "/" + uuid + "\\.(?:jpg|png|webp|mp4)$").test(key))
      return fail("Media not found.", 404);
    const rangeHeader = request.method === "GET" ? request.headers.get("range") : null;
    let range: { offset: number; length: number } | undefined;
    let rangeStart = 0;
    let rangeEnd = 0;
    let fullSize: number | undefined;
    if (rangeHeader) {
      const metadata = await env.MEDIA.head(key);
      if (!metadata) return fail("Media not found.", 404);
      fullSize = metadata.size;
      const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
      if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + fullSize } });
      if (!match[1]) {
        const suffix = Number(match[2]);
        if (!Number.isSafeInteger(suffix) || suffix <= 0) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + fullSize } });
        rangeStart = Math.max(0, fullSize - suffix);
        rangeEnd = fullSize - 1;
      } else {
        rangeStart = Number(match[1]);
        rangeEnd = match[2] ? Number(match[2]) : fullSize - 1;
      }
      if (!Number.isSafeInteger(rangeStart) || !Number.isSafeInteger(rangeEnd) || rangeStart < 0 || rangeEnd < rangeStart || rangeStart >= fullSize)
        return new Response(null, { status: 416, headers: { "content-range": "bytes */" + fullSize } });
      rangeEnd = Math.min(rangeEnd, fullSize - 1);
      range = { offset: rangeStart, length: rangeEnd - rangeStart + 1 };
    }
    const object = await env.MEDIA.get(key, range ? { range } : undefined);
    if (!object) return fail("Media not found.", 404);
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "public, max-age=31536000, immutable");
    headers.set("x-content-type-options", "nosniff");
    headers.set("accept-ranges", "bytes");
    let status = 200;
    if (range && fullSize !== undefined) {
      headers.set("content-range", "bytes " + rangeStart + "-" + rangeEnd + "/" + fullSize);
      headers.set("content-length", String(range.length));
      status = 206;
    }
    return new Response(request.method === "HEAD" ? null : object.body, { status, headers });
  } catch {
    return fail("Image is temporarily unavailable.", 503);
  }
}
