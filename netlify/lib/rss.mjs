// Minimal, dependency-free feed parser for RSS 2.0 and Atom.
// Handles CDATA, HTML entities and the common image tags
// (<media:thumbnail>, <media:content>, <enclosure>, or an <img> inside the content).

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
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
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

function rawTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? unwrapCdata(match[1]) : "";
}

// Tag text: entity-decode first so escaped HTML (&lt;p&gt;) is also stripped.
const readTag = (block, tag) => stripHtml(decodeEntities(decodeEntities(rawTag(block, tag))));

function readImage(block) {
  const match =
    block.match(/<media:thumbnail[^>]*\burl="([^"]+)"/i) ||
    block.match(/<media:content[^>]*\burl="([^"]+)"/i) ||
    block.match(/<enclosure[^>]*\burl="([^"]+)"[^>]*type="image/i) ||
    decodeEntities(rawTag(block, "content:encoded") || rawTag(block, "content")).match(/<img[^>]*\bsrc="([^"]+)"/i);
  return match ? decodeEntities(match[1]) : null;
}

function readAtomLink(block) {
  const links = [...block.matchAll(/<link\b([^>]*)\/?>/gi)].map((m) => m[1]);
  const alternate = links.find((attrs) => !/\brel="/i.test(attrs) || /\brel="alternate"/i.test(attrs));
  const href = (alternate ?? links[0] ?? "").match(/\bhref="([^"]+)"/i);
  return href ? decodeEntities(href[1]) : "";
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function toIso(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Parse RSS or Atom XML into a clean list of articles.
 * Items without a title or a valid http(s) link are dropped.
 */
export function parseFeed(xml, { limit = 20, source = null } = {}) {
  if (typeof xml !== "string") return [];
  const isAtom = !/<item[\s>]/i.test(xml) && /<entry[\s>]/i.test(xml);
  const blocks = xml.match(isAtom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  const articles = [];
  const seen = new Set();

  for (const block of blocks) {
    const title = readTag(block, "title");
    const link = isAtom ? readAtomLink(block) : readTag(block, "link") || readTag(block, "guid");
    const url = safeHttpUrl(link);
    if (!title || !url || seen.has(url)) continue;
    seen.add(url);

    const summary = isAtom ? readTag(block, "summary") || readTag(block, "content") : readTag(block, "description");
    const published = isAtom
      ? readTag(block, "published") || readTag(block, "updated")
      : readTag(block, "pubDate") || readTag(block, "dc:date");

    articles.push({
      title,
      summary: summary.slice(0, 400),
      url,
      image: safeHttpUrl(readImage(block) ?? ""),
      publishedAt: toIso(published),
      ...(source ? { source } : {}),
    });
    if (articles.length >= limit) break;
  }
  return articles;
}

/** @deprecated kept for compatibility; use parseFeed. */
export const parseRss = parseFeed;
