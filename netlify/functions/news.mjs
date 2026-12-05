// GET /api/news/:category → latest stories for one category, merged from several free RSS feeds.
import { isValidCategory } from "../lib/feeds.mjs";
import { errorResponse, json } from "../lib/http.mjs";
import { getNews } from "../lib/news.mjs";

export default async (req, context) => {
  if (req.method !== "GET") return errorResponse(405, "method_not_allowed", "Use GET.");

  const category = context.params?.category ?? "top";
  if (!isValidCategory(category)) {
    return errorResponse(400, "unknown_category", `Unknown category "${category}".`);
  }

  try {
    const { clusters, ...news } = await getNews(category);
    return json({ ...news, fetchedAt: new Date().toISOString() }, { cdnSeconds: 300 });
  } catch (error) {
    console.error(JSON.stringify({ fn: "news", category, error: error.message, status: error.status }));
    return errorResponse(502, "feed_unavailable", "The news feeds are unavailable right now. Please try again shortly.");
  }
};

export const config = { path: "/api/news/:category" };
