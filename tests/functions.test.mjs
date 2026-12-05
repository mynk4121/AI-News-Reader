// End-to-end tests of the Netlify function handlers with the network faked.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import briefingHandler from "../netlify/functions/briefing.mjs";
import newsHandler from "../netlify/functions/news.mjs";

const RSS = `<rss><channel>
  <item><title>Story one</title><link>https://example.com/1</link><description>First.</description></item>
  <item><title>Story two</title><link>https://example.com/2</link><description>Second.</description></item>
  <item><title>Story three</title><link>https://example.com/3</link><description>Third.</description></item>
</channel></rss>`;

const realFetch = globalThis.fetch;
const realKey = process.env.ANTHROPIC_API_KEY;
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realKey === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = realKey;
});

const get = (path) => new Request(`https://site.test${path}`);

test("news: returns parsed articles with CDN caching", async () => {
  globalThis.fetch = async () => new Response(RSS, { status: 200 });
  const res = await newsHandler(get("/api/news/technology"), { params: { category: "technology" } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Netlify-CDN-Cache-Control"), /s-maxage=600/);
  const body = await res.json();
  assert.equal(body.label, "Technology");
  assert.equal(body.articles.length, 3);
  assert.equal(body.articles[0].source, "BBC News");
});

test("news: rejects categories outside the allowlist", async () => {
  globalThis.fetch = async () => assert.fail("must not fetch");
  const res = await newsHandler(get("/api/news/evil"), { params: { category: "evil" } });
  assert.equal(res.status, 400);
});

test("news: upstream failure becomes a friendly 502", async () => {
  globalThis.fetch = async () => new Response("nope", { status: 404 });
  const res = await newsHandler(get("/api/news/top"), { params: { category: "top" } });
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, "feed_unavailable");
});

test("briefing: reports not_configured without an API key", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const res = await briefingHandler(get("/api/briefing/top"), { params: { category: "top" } });
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, "not_configured");
});

test("briefing: calls Claude with the key server-side and returns cited points", async () => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  let claudeRequest;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("api.anthropic.com")) {
      claudeRequest = { headers: init.headers, body: JSON.parse(init.body) };
      return Response.json({
        stop_reason: "tool_use",
        content: [
          {
            type: "tool_use",
            name: "publish_briefing",
            input: {
              overview: "Three stories today.",
              points: [
                { text: "One happened.", sources: [1] },
                { text: "Two and three are linked.", sources: [2, 3] },
                { text: "Made-up source is dropped.", sources: [42] },
              ],
            },
          },
        ],
        usage: { input_tokens: 300, output_tokens: 80 },
      });
    }
    return new Response(RSS, { status: 200 });
  };

  const res = await briefingHandler(get("/api/briefing/world"), { params: { category: "world" } });
  assert.equal(res.status, 200);
  assert.equal(claudeRequest.headers["x-api-key"], "test-key");
  assert.equal(claudeRequest.body.tool_choice.name, "publish_briefing");

  const body = await res.json();
  assert.equal(body.points.length, 3);
  assert.equal(body.points[1].sources[1].url, "https://example.com/3");
  assert.deepEqual(body.points[2].sources, []);
  assert.equal(JSON.stringify(body).includes("test-key"), false);
});

test("briefing: a truncated Claude response is reported, not shown", async () => {
  process.env.ANTHROPIC_API_KEY = "test-key";
  globalThis.fetch = async (url) =>
    String(url).includes("api.anthropic.com")
      ? Response.json({ stop_reason: "max_tokens", content: [] })
      : new Response(RSS, { status: 200 });
  const res = await briefingHandler(get("/api/briefing/top"), { params: { category: "top" } });
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, "truncated");
});
