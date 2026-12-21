const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

interface Env {
  DB: D1Database;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, service: "daily-psalmist-api", database: "bound" });
    }

    if (request.method === "GET" && url.pathname === "/api/categories") {
      try {
        const result = await env.DB.prepare(
          "SELECT id, name, slug, description, display_order FROM categories ORDER BY display_order ASC, name ASC"
        ).all();
        return json({ categories: result.results ?? [] });
      } catch {
        return json({ error: "Service temporarily unavailable" }, 503);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/articles") {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20), 1), 50);
      const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);
      const category = url.searchParams.get("category");

      try {
        const base = `
          SELECT a.id, a.title, a.slug, a.excerpt, a.featured_image_url,
                 a.video_url, a.language, a.published_at, a.views_count,
                 c.name AS category_name, c.slug AS category_slug,
                 u.full_name AS author_name
          FROM articles a
          LEFT JOIN categories c ON c.id = a.category_id
          LEFT JOIN users u ON u.id = a.author_id
          WHERE a.status = 'published'
            AND a.published_at IS NOT NULL
            AND a.published_at <= datetime('now')
        `;

        const statement = category
          ? env.DB.prepare(base + " AND c.slug = ? ORDER BY a.published_at DESC LIMIT ? OFFSET ?")
              .bind(category, limit, offset)
          : env.DB.prepare(base + " ORDER BY a.published_at DESC LIMIT ? OFFSET ?")
              .bind(limit, offset);

        const result = await statement.all();
        return json({ articles: result.results ?? [], limit, offset });
      } catch {
        return json({ error: "Service temporarily unavailable" }, 503);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Not found" }, 404);
    }

    return new Response("The Daily Psalmist API foundation is ready for the web application.", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
