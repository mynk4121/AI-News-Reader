import assert from "node:assert/strict";
import { test } from "node:test";
import { parseVoiceCommand } from "../src/lib/voiceCommands.js";

const cases = [
  ["Show me technology news", { type: "category", category: "technology" }],
  ["cricket", { type: "category", category: "sport" }],
  ["Read the briefing", { type: "briefing" }],
  ["Give me a business summary", { type: "briefing", category: "business" }],
  ["Read headlines", { type: "readHeadlines" }],
  ["read the world headlines", { type: "readHeadlines", category: "world" }],
  ["Open article three", { type: "open", index: 3 }],
  ["open article for", { type: "open", index: 4 }],
  ["open the second story", { type: "open", index: 2 }],
  ["Read article 12", { type: "readArticle", index: 12 }],
  ["Stop", { type: "stop" }],
  ["what are the commands", { type: "help" }],
];

for (const [phrase, expected] of cases) {
  test(`"${phrase}"`, () => assert.deepEqual(parseVoiceCommand(phrase), expected));
}

test("unknown or empty input returns null", () => {
  assert.equal(parseVoiceCommand("what's the weather"), null);
  assert.equal(parseVoiceCommand(""), null);
  assert.equal(parseVoiceCommand(undefined), null);
});
