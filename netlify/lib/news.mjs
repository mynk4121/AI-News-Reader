import { FEEDS } from "./feeds.mjs";
import { fetchWithRetry, UpstreamError } from "./http.mjs";
import { parseFeed } from "./rss.mjs";
import { clusterArticles } from "./text.mjs";

const PER_SOURCE_LIMIT = 12;
const MAX_STORIES = 30;
const USER_AGENT = "SamacharAI/2.0 (+https://github.com/mynk4121/AI-News-Reader)";

async function fetchSource(source, fetchImpl) {
  const response = await fetchWithRetry(
    source.url,
    { headers: { "User-Agent": USER_AGENT, Accept: "application/rss+xml, application/xml, text/xml" } },
    { attempts: 2, timeoutMs: 5000, deadlineMs: 6000, ...(fetchImpl ? { fetchImpl } : {}) },
  );
  if (!response.ok) throw new UpstreamError(`${source.name} returned ${response.status}`, response.status);
  return parseFeed(await response.text(), { limit: PER_SOURCE_LIMIT, source: source.name });
}

const byNewest = (a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");

/**
 * Fetch every feed for a category in parallel, merge them, and group the same
 * story from different outlets into one item with "also covered by" links.
 * Throws UpstreamError only if EVERY source fails.
 */
export async function getNews(category, { fetchImpl } = {}) {
  const feed = FEEDS[category];
  const results = await Promise.allSettled(feed.sources.map((s) => fetchSource(s, fetchImpl)));

  const failed = [];
  const all = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") all.push(...result.value);
    else failed.push(feed.sources[i].name);
  });
  if (failed.length > 0) {
    console.warn(JSON.stringify({ fn: "news", category, failedSources: failed }));
  }
  if (all.length === 0) throw new UpstreamError("All feeds failed", 502);

  all.sort(byNewest);
  const clusters = clusterArticles(all);

  const stories = clusters.slice(0, MAX_STORIES).map(({ articles }) => {
    // Lead with the version that has an image and the longest summary.
    const lead = [...articles].sort(
      (a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)) || (b.summary?.length ?? 0) - (a.summary?.length ?? 0),
    )[0];
    const related = articles
      .filter((a) => a !== lead)
      .filter((a, i, list) => list.findIndex((x) => x.source === a.source) === i)
      .map(({ title, url, source }) => ({ title, url, source }));
    return { ...lead, publishedAt: articles[0].publishedAt ?? lead.publishedAt, related };
  });

  return {
    category,
    label: feed.label,
    sources: feed.sources.map((s) => s.name).filter((n, i, list) => list.indexOf(n) === i),
    failedSources: failed,
    articles: stories,
    clusters,
  };
}
