// Turns a spoken phrase into an app command. Pure function, unit-tested in tests/.

export const CATEGORY_ALIASES = {
  top: ["top", "latest", "headlines", "main"],
  india: ["india", "indian", "national"],
  world: ["world", "international", "global"],
  business: ["business", "economy", "markets", "finance"],
  technology: ["technology", "tech", "gadgets"],
  science: ["science", "environment", "climate"],
  health: ["health", "medical", "medicine"],
  sport: ["sport", "sports", "cricket", "football"],
};

const NUMBER_WORDS = {
  one: 1, first: 1, two: 2, second: 2, to: 2, too: 2, three: 3, third: 3, four: 4, for: 4, fourth: 4,
  five: 5, fifth: 5, six: 6, sixth: 6, seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9,
  ten: 10, tenth: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};

function findCategory(words) {
  for (const [category, aliases] of Object.entries(CATEGORY_ALIASES)) {
    if (words.some((w) => aliases.includes(w))) return category;
  }
  return null;
}

function findNumber(words) {
  for (const w of words) {
    if (/^\d+$/.test(w)) return Number(w);
    if (NUMBER_WORDS[w] && !["to", "too", "for"].includes(w)) return NUMBER_WORDS[w];
  }
  // Homophones ("open article for") only count after an article/number keyword.
  const idx = words.findIndex((w) => ["article", "story", "number", "item"].includes(w));
  if (idx >= 0 && NUMBER_WORDS[words[idx + 1]]) return NUMBER_WORDS[words[idx + 1]];
  return null;
}

/**
 * @returns {{type: string, category?: string, index?: number} | null}
 */
export function parseVoiceCommand(transcript) {
  if (typeof transcript !== "string") return null;
  const words = transcript.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const has = (...keys) => keys.some((k) => words.includes(k));

  if (has("stop", "quiet", "silence", "pause")) return { type: "stop" };
  if (has("help", "commands")) return { type: "help" };

  if (has("open", "read") && has("article", "story", "number", "item")) {
    const index = findNumber(words);
    if (index) return { type: has("open") ? "open" : "readArticle", index };
  }

  if (has("briefing", "summary", "summarise", "summarize", "brief")) {
    const category = findCategory(words);
    return { type: "briefing", ...(category ? { category } : {}) };
  }

  if (has("read") && has("headlines", "news", "stories")) {
    const category = findCategory(words.filter((w) => w !== "headlines"));
    return { type: "readHeadlines", ...(category ? { category } : {}) };
  }

  const category = findCategory(words);
  if (category) return { type: "category", category };

  return null;
}
