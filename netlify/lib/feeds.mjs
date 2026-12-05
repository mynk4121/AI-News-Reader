// Allowlist of news categories → free public RSS feeds (no API keys needed).
// The server only ever fetches URLs from this list, so a client can never make
// the function request an arbitrary URL (SSRF protection).
// Each category pulls several publishers in parallel; if one feed is down,
// the others still load.

const BBC = (path) => ({ name: "BBC News", url: `https://feeds.bbci.co.uk/${path}` });
const NDTV = (feed, name = "NDTV") => ({ name, url: `https://feeds.feedburner.com/${feed}` });
const NPR = (id) => ({ name: "NPR", url: `https://feeds.npr.org/${id}/rss.xml` });
const AL_JAZEERA = { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" };

export const FEEDS = {
  top: {
    label: "Top stories",
    sources: [BBC("news/rss.xml"), NDTV("ndtvnews-top-stories"), AL_JAZEERA, NPR(1001)],
  },
  india: {
    label: "India",
    sources: [BBC("news/world/asia/india/rss.xml"), NDTV("ndtvnews-india-news")],
  },
  world: {
    label: "World",
    sources: [BBC("news/world/rss.xml"), NDTV("ndtvnews-world-news"), AL_JAZEERA, NPR(1004)],
  },
  business: {
    label: "Business",
    sources: [BBC("news/business/rss.xml"), NPR(1006), NDTV("ndtvprofit-latest", "NDTV Profit")],
  },
  technology: {
    label: "Technology",
    sources: [BBC("news/technology/rss.xml"), NPR(1019), NDTV("gadgets360-latest", "Gadgets 360")],
  },
  science: {
    label: "Science",
    sources: [BBC("news/science_and_environment/rss.xml"), NPR(1007)],
  },
  health: {
    label: "Health",
    sources: [BBC("news/health/rss.xml"), NPR(1128)],
  },
  sport: {
    label: "Sport",
    sources: [BBC("sport/rss.xml"), NDTV("ndtvsports-latest", "NDTV Sports")],
  },
};

export function isValidCategory(category) {
  return typeof category === "string" && Object.hasOwn(FEEDS, category);
}
