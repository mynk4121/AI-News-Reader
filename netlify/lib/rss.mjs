// Minimal, dependency-free RSS 2.0 parser.
// It handles CDATA, common HTML entities and <media:thumbnail>, which is all
// the feeds in feeds.mjs use.

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function unwrapCdata(text) {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

export function stripHtml(text) {
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function readTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  if (!match) return "";
  return stripHtml(decodeEntities(unwrapCdata(match[1])));
}

function readThumbnail(block) {
  const match =
    block.match(/<media:thumbnail[^>]*\burl="([^"]+)"/i) ||
    block.match(/<media:content[^>]*\burl="([^"]+)"/i) ||
    block.match(/<enclosure[^>]*\burl="([^"]+)"[^>]*type="image/i);
  return match ? decodeEntities(match[1]) : null;
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Parse RSS XML into a clean list of articles.
 * Items without a title or a valid http(s) link are dropped.
 */
export function parseRss(xml, { limit = 20 } = {}) {
  if (typeof xml !== "string") return [];
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  const articles = [];
  const seen = new Set();

  for (const block of items) {
    const title = readTag(block, "title");
    const url = safeHttpUrl(readTag(block, "link") || readTag(block, "guid"));
    if (!title || !url || seen.has(url)) continue;
    seen.add(url);

    const published = readTag(block, "pubDate");
    const date = published ? new Date(published) : null;

    articles.push({
      title,
      summary: readTag(block, "description").slice(0, 400),
      url,
      image: safeHttpUrl(readThumbnail(block) ?? ""),
      publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
    });
    if (articles.length >= limit) break;
  }
  return articles;
}
