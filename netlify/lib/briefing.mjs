// Builds a "60-second briefing" from the day's headlines without any AI service
// or API key. The approach is extractive: it never writes new claims, it only
// picks and ranks real headlines.
//
// 1. Stories reported by several outlets are grouped (see text.mjs).
// 2. Stories are ranked by how many different outlets cover them, then by size and recency.
// 3. The top stories become the briefing points, each linked to every outlet covering it.
// 4. The most common keywords across stories become "trending topics".
import { firstSentence, topKeywords } from "./text.mjs";

export const MAX_POINTS = 5;

const distinctSources = (articles) => new Set(articles.map((a) => a.source)).size;

export function rankClusters(clusters) {
  return clusters
    .map((cluster, order) => ({ ...cluster, outlets: distinctSources(cluster.articles), order }))
    .sort((a, b) => b.outlets - a.outlets || b.articles.length - a.articles.length || a.order - b.order);
}

function lead(articles) {
  return [...articles].sort((a, b) => (b.summary?.length ?? 0) - (a.summary?.length ?? 0))[0];
}

function joinWords(words) {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * @param {{articles: object[]}[]} clusters  newest-first story clusters
 * @param {{label?: string, sourceNames?: string[]}} options
 */
export function buildBriefing(clusters, { label = "news", sourceNames = [] } = {}) {
  if (!Array.isArray(clusters) || clusters.length === 0) {
    return { overview: "There are no stories to brief right now.", points: [], keywords: [] };
  }

  const ranked = rankClusters(clusters);
  const points = ranked.slice(0, MAX_POINTS).map((cluster) => {
    const main = lead(cluster.articles);
    const seen = new Set();
    const sources = cluster.articles
      .filter((a) => (seen.has(a.source) ? false : seen.add(a.source)))
      .map((a, i) => ({ id: i + 1, source: a.source, title: a.title, url: a.url }));
    return {
      text: main.title,
      detail: firstSentence(main.summary),
      outlets: cluster.outlets,
      sources,
    };
  });

  const keywords = topKeywords(clusters, { limit: 8, exclude: label.split(/\s+/) });
  const articleCount = clusters.reduce((n, c) => n + c.articles.length, 0);
  const multiOutlet = ranked.filter((c) => c.outlets > 1).length;

  const parts = [
    `${articleCount} ${label.toLowerCase()} articles from ${sourceNames.length || "several"} outlets, grouped into ${clusters.length} stories.`,
  ];
  if (multiOutlet > 0) {
    parts.push(`${multiOutlet} ${multiOutlet === 1 ? "story is" : "stories are"} being reported by more than one outlet.`);
  }
  if (keywords.length >= 2) {
    parts.push(`Trending: ${joinWords(keywords.slice(0, 3).map((k) => k.word))}.`);
  }

  return { overview: parts.join(" "), points, keywords };
}
