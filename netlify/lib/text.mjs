// Lightweight text analysis for headlines: tokenising, story clustering and
// keyword extraction. Pure functions, no external services or API keys.

const STOPWORDS = new Set(
  `a about above after again against all also am an and any are as at be because been before being below
  between both but by can could did do does doing down during each few for from further had has have having
  he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on
  once only or other our ours out over own same she should so some such than that the their theirs them
  then there these they this those through to too under until up very was we were what when where which
  while who whom why will with would you your yours says said say new news latest live update updates
  watch video photos explained top today amid over after year years first last one two three day week
  could may might must get gets got make makes made take takes know need want back still even much many
  big set sets way how what's here's it's don't can't won't vs via`.split(/\s+/),
);

/** Very light stemmer: enough to match "elections" with "election", "rates" with "rate". */
export function stem(word) {
  if (word.length <= 4) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.endsWith("ing") && word.length > 6) return word.slice(0, -3);
  if (word.endsWith("ed") && word.length > 5) return word.slice(0, -2);
  if (word.endsWith("es") && /(ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

/**
 * Split text into meaningful tokens.
 * @returns {{stem: string, word: string}[]}
 */
export function tokenize(text) {
  if (typeof text !== "string") return [];
  return (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [])
    .map((raw) => raw.replace(/['’]s$/i, "").replace(/^[-']+|[-']+$/g, ""))
    .filter((word) => word.length >= 3 || /^\p{Lu}{2,}$/u.test(word)) // keep short acronyms (UN, EU, AI)
    .filter((word) => !STOPWORDS.has(word.toLowerCase()) && !/^\d+$/.test(word))
    .map((word) => ({ stem: stem(word.toLowerCase()), word }));
}

export const tokenSet = (text) => new Set(tokenize(text).map((t) => t.stem));

/** Overlap coefficient: |A ∩ B| / min(|A|, |B|), plus the raw shared count. */
export function overlap(a, b) {
  if (a.size === 0 || b.size === 0) return { score: 0, shared: 0 };
  let shared = 0;
  for (const token of a) if (b.has(token)) shared++;
  return { score: shared / Math.min(a.size, b.size), shared };
}

/** Two headlines describe the same story if they share enough distinctive words. */
export function isSameStory(a, b, { minScore = 0.5, minShared = 2 } = {}) {
  const { score, shared } = overlap(a, b);
  return shared >= minShared && score >= minScore;
}

/**
 * Group articles that report the same story (usually from different outlets).
 * Input should be newest-first; each group keeps that order.
 * @returns {Array<{articles: object[]}>}
 */
export function clusterArticles(articles, options) {
  const clusters = [];
  for (const article of articles) {
    const tokens = tokenSet(article.title);
    const home = clusters.find((c) => c.tokenSets.some((t) => isSameStory(tokens, t, options)));
    if (home) {
      home.articles.push(article);
      home.tokenSets.push(tokens);
    } else {
      clusters.push({ articles: [article], tokenSets: [tokens] });
    }
  }
  return clusters.map(({ articles: grouped }) => ({ articles: grouped }));
}

/**
 * Most frequent keywords across stories (each story counted once),
 * returned in their most common original spelling.
 */
export function topKeywords(clusters, { limit = 8, exclude = [] } = {}) {
  const excluded = new Set(exclude.map((w) => stem(w.toLowerCase())));
  const counts = new Map(); // stem → number of stories mentioning it
  const spellings = new Map(); // stem → Map(spelling → count)

  for (const cluster of clusters) {
    const seen = new Set();
    for (const article of cluster.articles) {
      for (const { stem: s, word } of tokenize(article.title)) {
        if (excluded.has(s)) continue;
        const forms = spellings.get(s) ?? new Map();
        forms.set(word, (forms.get(word) ?? 0) + 1);
        spellings.set(s, forms);
        if (!seen.has(s)) {
          seen.add(s);
          counts.set(s, (counts.get(s) ?? 0) + 1);
        }
      }
    }
  }

  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([s, n]) => {
      const forms = [...spellings.get(s).entries()].sort((a, b) => b[1] - a[1]);
      // Prefer a capitalised form (proper nouns) when it's at least as common.
      const capital = forms.find(([w]) => /^\p{Lu}/u.test(w));
      const word = capital && capital[1] >= forms[0][1] / 2 ? capital[0] : forms[0][0];
      return { word, stories: n };
    });
}

/** First sentence of a summary, trimmed to a readable length. */
export function firstSentence(text, maxLength = 220) {
  if (!text) return "";
  const sentence = text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text;
  return sentence.length > maxLength ? sentence.slice(0, maxLength - 1).trimEnd() + "…" : sentence;
}
