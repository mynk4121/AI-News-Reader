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
