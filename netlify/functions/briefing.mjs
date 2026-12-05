// GET /api/briefing/:category → an AI briefing of that category's headlines, written by Claude.
//
// Production notes:
// - The server fetches the articles itself; the client can't send text to Claude,
//   so the API key can't be abused as a general-purpose proxy.
// - Responses are cached on Netlify's CDN for 15 minutes, so each category costs
//   at most a few Claude calls per hour, however many people visit.
// - Errors are mapped to typed codes; details are logged, never shown to users.
import { BriefingError, buildBriefingRequest, DEFAULT_MODEL, parseBriefingResponse } from "../lib/briefing.mjs";
import { FEEDS, isValidCategory } from "../lib/feeds.mjs";
import { errorResponse, fetchWithRetry, json } from "../lib/http.mjs";
import { getNews } from "../lib/news.mjs";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

export default async (req, context) => {
  if (req.method !== "GET") return errorResponse(405, "method_not_allowed", "Use GET.");

  const category = context.params?.category ?? "top";
  if (!isValidCategory(category)) {
    return errorResponse(400, "unknown_category", `Unknown category "${category}".`);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return errorResponse(503, "not_configured", "AI briefings aren't set up on this deployment yet.");
  }

  const started = Date.now();
  try {
    const { articles } = await getNews(category);
    if (articles.length === 0) {
      return errorResponse(502, "no_articles", "There are no articles to summarise right now.");
    }

    const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
    const request = buildBriefingRequest(articles, { categoryLabel: FEEDS[category].label, model });

    const response = await fetchWithRetry(
      ANTHROPIC_URL,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(request),
      },
      // Netlify functions time out at 10s by default: spend only what's left of a 9.5s budget.
      { attempts: 3, timeoutMs: 8000, deadlineMs: Math.max(2000, 9500 - (Date.now() - started)) },
    );

    if (!response.ok) {
      // 4xx other than 429 are our bug (bad request, bad key): don't retry, log it.
      const detail = await response.text();
      console.error(JSON.stringify({ fn: "briefing", category, status: response.status, detail: detail.slice(0, 300) }));
      return errorResponse(502, "ai_unavailable", "The AI briefing service is unavailable right now.");
    }

    const briefing = parseBriefingResponse(await response.json(), articles);

    // One structured log line per request: latency and tokens, for cost tracking.
    console.log(
      JSON.stringify({
        fn: "briefing",
        category,
        model,
        latencyMs: Date.now() - started,
        inputTokens: briefing.usage.inputTokens,
        outputTokens: briefing.usage.outputTokens,
      }),
    );

    return json(
      { category, label: FEEDS[category].label, ...briefing, model, generatedAt: new Date().toISOString() },
      { cdnSeconds: 900 },
    );
  } catch (error) {
    const code = error instanceof BriefingError ? error.code : "ai_unavailable";
    console.error(JSON.stringify({ fn: "briefing", category, code, error: error.message, status: error.status }));
    return errorResponse(502, code, "Couldn't create the briefing right now. Please try again shortly.");
  }
};

export const config = { path: "/api/briefing/:category" };
