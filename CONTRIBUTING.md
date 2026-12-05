# Contributing to Samachar AI

Thanks for helping! Look for issues labelled
[**good first issue**](https://github.com/mynk4121/AI-News-Reader/labels/good%20first%20issue) to get started.

## Set up

```bash
git clone https://github.com/<your-username>/AI-News-Reader.git
cd AI-News-Reader
npm install
npm test          # unit and function tests
npx netlify dev   # app + functions at http://localhost:8888
```

`npm run dev` starts the frontend only (no headlines). Use `netlify dev` to run the news and briefing functions too.

## Add a news source in 1 line

Open [`netlify/lib/feeds.mjs`](netlify/lib/feeds.mjs) and add a source to a category's `sources` list:

```js
{ name: "My Outlet", url: "https://example.com/rss.xml" },
```

RSS 2.0 and Atom feeds both work, and story grouping picks the new source up automatically. Please only add
**public feeds that publishers offer for reuse**, and check the feed loads in your browser first. Every card links back
to the original article, so keep it that way.

## Add a voice command

Voice phrases are turned into commands in [`src/lib/voiceCommands.js`](src/lib/voiceCommands.js), which is a pure
function with tests in [`tests/voiceCommands.test.mjs`](tests/voiceCommands.test.mjs). Add a few example phrases to the
test table first, then make them pass.

## Story grouping and the briefing

The text analysis lives in [`netlify/lib/text.mjs`](netlify/lib/text.mjs) and the ranking in
[`netlify/lib/briefing.mjs`](netlify/lib/briefing.mjs). Both are pure functions with tests, so changes there should come
with a test showing the new behaviour.

## Pull requests

- Keep each pull request focused on one change.
- Make sure `npm test` passes; GitHub Actions also runs the tests and a production build.
- Keep the UI accessible: buttons with labels, readable contrast, and everything usable without voice.

## Ideas

Search, Hindi voice commands, bookmarks and dark mode are open issues. New ideas are welcome: open an issue first so we
can agree on the approach.
