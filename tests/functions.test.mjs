// End-to-end tests of the Netlify function handlers with the network faked.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import briefingHandler from "../netlify/functions/briefing.mjs";
import newsHandler from "../netlify/functions/news.mjs";

const rss = (items) =>
  `<rss><channel>${items
    .map(([title, link, date]) => `<item><title>${title}</title><link>${link}</link><description>${title}.</description><pubDate>${date}</pubDate></item>`)
    .join("")}</channel></rss>`;

const BBC = rss([
  ["RBI keeps repo rate unchanged", "https://bbc.example/1", "Sat, 05 Dec 2026 10:00:00 GMT"],
  ["Floods hit Chennai coast", "https://bbc.example/2", "Sat, 05 Dec 2026 09:00:00 GMT"],
]);
const NDTV = rss([
  ["Repo rate unchanged as RBI holds steady", "https://ndtv.example/1", "Sat, 05 Dec 2026 10:30:00 GMT"],
  ["Cricket: India win series", "https://ndtv.example/2", "Sat, 05 Dec 2026 08:00:00 GMT"],
]);

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function fakeFeeds({ failing = [] } = {}) {
  const requested = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    requested.push(u);
    if (failing.some((f) => u.includes(f))) return new Response("down", { status: 503 });
    if (u.includes("bbci.co.uk")) return new Response(BBC);
    if (u.includes("feedburner.com")) return new Response(NDTV);
    return new Response("not found", { status: 404 });
  };
  return requested;
}

const get = (path) => new Request(`https://site.test${path}`);
const ctx = (category) => ({ params: { category } });

test("news: merges outlets, groups the same story and sorts newest first", async () => {
  const requested = fakeFeeds();
  const res = await newsHandler(get("/api/news/india"), ctx("india"));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Netlify-CDN-Cache-Control"), /s-maxage=300/);
  assert.equal(requested.length, 2);

  const body = await res.json();
  assert.equal(body.label, "India");
  assert.deepEqual(body.sources, ["BBC News", "NDTV"]);
  assert.equal(body.articles.length, 3); // 4 articles, 2 of them the same story
  assert.equal(body.articles[0].publishedAt, "2026-12-05T10:30:00.000Z");
  assert.equal(body.articles[0].related.length, 1);
  assert.equal("clusters" in body, false);
});

test("news: one failing outlet doesn't break the category", async () => {
  fakeFeeds({ failing: ["feedburner.com"] });
  const res = await newsHandler(get("/api/news/india"), ctx("india"));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.failedSources, ["NDTV"]);
  assert.equal(body.articles.length, 2);
});

test("news: all outlets failing becomes a friendly 502", async () => {
  fakeFeeds({ failing: ["bbci.co.uk", "feedburner.com"] });
  const res = await newsHandler(get("/api/news/india"), ctx("india"));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, "feed_unavailable");
});

test("news: rejects categories outside the allowlist without fetching", async () => {
  const requested = fakeFeeds();
  const res = await newsHandler(get("/api/news/evil"), ctx("evil"));
  assert.equal(res.status, 400);
  assert.equal(requested.length, 0);
});

test("briefing: works with no API key and ranks the multi-outlet story first", async () => {
  fakeFeeds();
  const res = await briefingHandler(get("/api/briefing/india"), ctx("india"));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.points[0].outlets, 2);
  assert.deepEqual(
    body.points[0].sources.map((s) => s.source).sort(),
    ["BBC News", "NDTV"],
  );
  assert.match(body.overview, /4 india articles from 2 outlets, grouped into 3 stories/);
});
