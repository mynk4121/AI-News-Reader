import assert from "node:assert/strict";
import { test } from "node:test";
import { clusterArticles, firstSentence, isSameStory, stem, tokenSet, tokenize, topKeywords } from "../netlify/lib/text.mjs";

test("stemmer matches simple plurals and tenses", () => {
  assert.equal(stem("elections"), "election");
  assert.equal(stem("rates"), "rate");
  assert.equal(stem("policies"), "policy");
  assert.equal(stem("rallied"), "ralli");
  assert.equal(stem("rally"), "rally");
  assert.equal(stem("press"), "press");
});

test("tokenize drops stopwords and numbers but keeps acronyms", () => {
  const words = tokenize("The RBI holds repo rate at 6.5% amid inflation, says UN").map((t) => t.word);
  assert.deepEqual(words, ["RBI", "holds", "repo", "rate", "inflation", "UN"]);
});

test("same story from two outlets is detected; different stories are not", () => {
  const a = tokenSet("RBI keeps repo rate unchanged at 6.5%");
  const b = tokenSet("Repo rate unchanged as RBI holds steady");
  const c = tokenSet("India beat Australia in second Test");
  assert.equal(isSameStory(a, b), true);
  assert.equal(isSameStory(a, c), false);
});

test("clusterArticles groups cross-outlet duplicates and keeps order", () => {
  const articles = [
    { title: "RBI keeps repo rate unchanged", source: "NDTV" },
    { title: "India beat Australia in Perth Test", source: "BBC News" },
    { title: "Repo rate unchanged: RBI holds steady", source: "BBC News" },
    { title: "Australia lose Perth Test to India", source: "NDTV Sports" },
    { title: "New smartphone launched", source: "Gadgets 360" },
  ];
  const clusters = clusterArticles(articles);
  assert.equal(clusters.length, 3);
  assert.deepEqual(clusters[0].articles.map((a) => a.source), ["NDTV", "BBC News"]);
  assert.deepEqual(clusters[1].articles.map((a) => a.source), ["BBC News", "NDTV Sports"]);
});

test("topKeywords counts each story once and prefers proper-noun spelling", () => {
  const clusters = [
    { articles: [{ title: "Modi visits Japan" }, { title: "Modi in Japan for summit" }] },
    { articles: [{ title: "Japan earthquake hits coast" }] },
    { articles: [{ title: "Modi speaks on economy" }] },
  ];
  const keywords = topKeywords(clusters);
  assert.deepEqual(keywords, [
    { word: "Japan", stories: 2 },
    { word: "Modi", stories: 2 },
  ]);
});

test("firstSentence trims long text", () => {
  assert.equal(firstSentence("One. Two."), "One.");
  assert.equal(firstSentence("No full stop here"), "No full stop here");
  assert.equal(firstSentence("x".repeat(300)).length, 220);
  assert.equal(firstSentence(""), "");
});
