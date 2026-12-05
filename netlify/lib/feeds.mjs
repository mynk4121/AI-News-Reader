// Allowlist of news categories → RSS feed URLs.
// The server only ever fetches URLs from this list, so a client can never make
// the function request an arbitrary URL (SSRF protection).
export const FEEDS = {
  top: { label: "Top stories", url: "https://feeds.bbci.co.uk/news/rss.xml" },
  india: { label: "India", url: "https://feeds.bbci.co.uk/news/world/asia/india/rss.xml" },
  world: { label: "World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  business: { label: "Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  technology: { label: "Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
  science: {
    label: "Science",
    url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
  },
  health: { label: "Health", url: "https://feeds.bbci.co.uk/news/health/rss.xml" },
  sport: { label: "Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
};

export const SOURCE_NAME = "BBC News";

export function isValidCategory(category) {
  return typeof category === "string" && Object.hasOwn(FEEDS, category);
}
