import { FEEDS, SOURCE_NAME } from "./feeds.mjs";
import { fetchWithRetry, UpstreamError } from "./http.mjs";
import { parseRss } from "./rss.mjs";

/** Fetch and parse one category's feed. Throws UpstreamError on failure. */
export async function getNews(category, { fetchImpl } = {}) {
  const feed = FEEDS[category];
  const response = await fetchWithRetry(
    feed.url,
    { headers: { "User-Agent": "SamacharAI/2.0 (+https://github.com/mynk4121/AI-News-Reader)" } },
    { attempts: 2, timeoutMs: 5000, deadlineMs: 6000, ...(fetchImpl ? { fetchImpl } : {}) },
  );
  if (!response.ok) {
    throw new UpstreamError(`Feed returned ${response.status}`, response.status);
  }
  const articles = parseRss(await response.text(), { limit: 20 }).map((article) => ({
    ...article,
    source: SOURCE_NAME,
  }));
  return { category, label: feed.label, articles };
}
