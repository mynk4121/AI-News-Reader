import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeEntities, parseRss } from "../netlify/lib/rss.mjs";

const SAMPLE = `<?xml version="1.0"?>
<rss xmlns:media="http://search.yahoo.com/mrss/"><channel>
  <title>Feed</title>
  <item>
    <title><![CDATA[Rains &amp; floods hit city]]></title>
    <description><![CDATA[<p>Heavy rain caused <b>flooding</b>.</p>]]></description>
    <link>https://example.com/a</link>
    <pubDate>Sat, 05 Dec 2026 10:00:00 GMT</pubDate>
    <media:thumbnail width="240" height="135" url="https://example.com/a.jpg"/>
  </item>
  <item>
    <title>Duplicate link is dropped</title>
    <link>https://example.com/a</link>
  </item>
  <item>
    <title>Unsafe link is dropped</title>
    <link>javascript:alert(1)</link>
  </item>
  <item>
    <title>Second story &#8217;quoted&#8217;</title>
    <link>https://example.com/b</link>
    <pubDate>not a date</pubDate>
  </item>
</channel></rss>`;

test("parses items, CDATA, entities and thumbnails", () => {
  const articles = parseRss(SAMPLE);
  assert.equal(articles.length, 2);
  assert.deepEqual(articles[0], {
    title: "Rains & floods hit city",
    summary: "Heavy rain caused flooding .",
    url: "https://example.com/a",
    image: "https://example.com/a.jpg",
    publishedAt: "2026-12-05T10:00:00.000Z",
  });
  assert.equal(articles[1].title, "Second story ’quoted’");
  assert.equal(articles[1].publishedAt, null);
  assert.equal(articles[1].image, null);
});

test("drops duplicate and non-http links", () => {
  const urls = parseRss(SAMPLE).map((a) => a.url);
  assert.deepEqual(urls, ["https://example.com/a", "https://example.com/b"]);
});

test("respects the limit and tolerates bad input", () => {
  assert.equal(parseRss(SAMPLE, { limit: 1 }).length, 1);
  assert.deepEqual(parseRss(undefined), []);
  assert.deepEqual(parseRss("<html>not rss</html>"), []);
});

test("decodes numeric and named entities", () => {
  assert.equal(decodeEntities("a &lt; b &#38; c &#x41; &unknown;"), "a < b & c A &unknown;");
});

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom feed</title>
  <entry>
    <title type="html">Gadget &amp;amp; review</title>
    <link rel="alternate" type="text/html" href="https://example.com/atom-1"/>
    <link rel="replies" href="https://example.com/comments"/>
    <summary type="html">&lt;p&gt;Short &lt;b&gt;summary&lt;/b&gt;&lt;/p&gt;</summary>
    <published>2026-12-05T08:00:00Z</published>
    <content type="html">&lt;img src="https://example.com/pic.jpg"&gt;</content>
  </entry>
</feed>`;

test("parses Atom entries", () => {
  const [entry] = parseRss(ATOM, { source: "Example" });
  assert.deepEqual(entry, {
    title: "Gadget & review",
    summary: "Short summary",
    url: "https://example.com/atom-1",
    image: "https://example.com/pic.jpg",
    publishedAt: "2026-12-05T08:00:00.000Z",
    source: "Example",
  });
});

test("reads <media:content> images (NDTV style)", () => {
  const xml = `<rss><channel><item><title>T</title><link>https://e.com/x</link><media:content url="https://e.com/i.jpg" medium="image"/></item></channel></rss>`;
  assert.equal(parseRss(xml)[0].image, "https://e.com/i.jpg");
});
