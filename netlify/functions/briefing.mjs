// GET /api/briefing/:category → a quick briefing of that category's top stories.
//
// No API keys and no AI service: the briefing is built by ranking stories by
// how many outlets cover them (see netlify/lib/briefing.mjs). Responses are
// cached on Netlify's CDN for 10 minutes.
import { buildBriefing } from "../lib/briefing.mjs";
import { FEEDS, isValidCategory } from "../lib/feeds.mjs";
import { errorResponse, json } from "../lib/http.mjs";
import { getNews } from "../lib/news.mjs";

export default async (req, context) => {
  if (req.method !== "GET") return errorResponse(405, "method_not_allowed", "Use GET.");

  const category = context.params?.category ?? "top";
  if (!isValidCategory(category)) {
    return errorResponse(400, "unknown_category", `Unknown category "${category}".`);
  }

  const started = Date.now();
  try {
    const news = await getNews(category);
    const briefing = buildBriefing(news.clusters, { label: FEEDS[category].label, sourceNames: news.sources });

    console.log(
      JSON.stringify({
        fn: "briefing",
        category,
        latencyMs: Date.now() - started,
        stories: news.clusters.length,
        failedSources: news.failedSources,
      }),
    );

    return json(
      { category, label: FEEDS[category].label, ...briefing, generatedAt: new Date().toISOString() },
      { cdnSeconds: 600 },
    );
  } catch (error) {
    console.error(JSON.stringify({ fn: "briefing", category, error: error.message, status: error.status }));
    return errorResponse(502, "feed_unavailable", "Couldn't build the briefing right now. Please try again shortly.");
  }
};

export const config = { path: "/api/briefing/:category" };
