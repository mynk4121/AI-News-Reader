import assert from "node:assert/strict";
import { test } from "node:test";
import { buildBriefing, MAX_POINTS, rankClusters } from "../netlify/lib/briefing.mjs";

const art = (title, source, summary = "") => ({ title, source, summary, url: `https://example.com/${encodeURIComponent(title)}` });

const clusters = [
  { articles: [art("Solo story newest", "BBC News", "Only one outlet.")] },
  {
    articles: [
      art("RBI keeps repo rate unchanged", "NDTV", "The central bank held rates. More text."),
      art("Repo rate unchanged as RBI holds", "BBC News"),
      art("RBI repo rate decision", "NDTV"),
    ],
  },
  { articles: [art("Floods hit Chennai", "NDTV"), art("Chennai floods worsen", "Al Jazeera")] },
];

test("stories covered by more outlets rank first", () => {
  const ranked = rankClusters(clusters);
  assert.deepEqual(
    ranked.map((c) => c.outlets),
    [2, 2, 1],
  );
  // Tie on outlets → larger cluster first
  assert.equal(ranked[0].articles.length, 3);
});

test("briefing points link every outlet once and use real headlines", () => {
  const briefing = buildBriefing(clusters, { label: "India", sourceNames: ["BBC News", "NDTV"] });
  assert.equal(briefing.points.length, 3);
  const top = briefing.points[0];
  assert.equal(top.text, "RBI keeps repo rate unchanged");
  assert.equal(top.detail, "The central bank held rates.");
  assert.equal(top.outlets, 2);
  assert.deepEqual(top.sources.map((s) => s.source), ["NDTV", "BBC News"]);
  // Every headline in the briefing comes from the input; nothing is invented
  const inputTitles = new Set(clusters.flatMap((c) => c.articles.map((a) => a.title)));
  assert.ok(briefing.points.every((p) => inputTitles.has(p.text)));
});

test("overview summarises counts and multi-outlet stories", () => {
  const { overview } = buildBriefing(clusters, { label: "India", sourceNames: ["BBC News", "NDTV", "Al Jazeera"] });
  assert.match(overview, /^6 india articles from 3 outlets, grouped into 3 stories\./);
  assert.match(overview, /2 stories are being reported by more than one outlet\./);
});

test("caps the number of points", () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ articles: [art(`Unique story ${i} zebra${i}`, "BBC News")] }));
  assert.equal(buildBriefing(many).points.length, MAX_POINTS);
});

test("empty input gives a friendly empty briefing", () => {
  assert.deepEqual(buildBriefing([]), {
    overview: "There are no stories to brief right now.",
    points: [],
    keywords: [],
  });
});
