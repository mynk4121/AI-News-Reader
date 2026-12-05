# Samachar AI 🗞️🎙️

**A voice-controlled live news reader. It merges free public feeds from several outlets, groups the same story across publishers, and builds a 60-second briefing of the biggest stories. No API keys needed.**

[![Tests](https://github.com/mynk4121/AI-News-Reader/actions/workflows/test.yml/badge.svg)](https://github.com/mynk4121/AI-News-Reader/actions/workflows/test.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-samachar--ai.netlify.app-00C7B7?logo=netlify&logoColor=white)](https://samachar-ai.netlify.app)

### 🔗 Live demo: [samachar-ai.netlify.app](https://samachar-ai.netlify.app)

<p align="center">
  <a href="https://samachar-ai.netlify.app">
    <img src="docs/demo.gif" alt="Samachar AI demo: a voice command switches to Technology news, then the quick briefing ranks the top stories by outlet coverage" width="900" />
  </a>
</p>
<p align="center"><sub>Demo animation with sample data. Open the live site for today's real headlines.</sub></p>

---

## Features

- **Live news from several outlets:** BBC News, NDTV, Al Jazeera and NPR, across 8 categories (Top stories, India, World, Business, Technology, Science, Health, Sport).
- **Cross-outlet story grouping:** when several publishers report the same story, it appears once, with an "Also on" list linking to each version.
- **60-second briefing:** the biggest stories ranked by how many outlets cover them, plus trending topics. It's built from real headlines only, so it never invents anything.
- **Hands-free voice control:** say *"show technology news"*, *"read the briefing"*, *"read headlines"*, *"open article three"* or *"stop"*. Uses the browser's built-in Web Speech API.
- **Read aloud:** listen to the briefing or any article summary.
- **No keys, no cost:** everything uses free public RSS feeds and browser APIs.
- **Responsive and accessible:** keyboard-friendly, screen-reader labels, reduced-motion support.

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + Vite<br/>Web Speech API] -->|GET /api/news/:category| N[Netlify Function<br/>news]
    U -->|GET /api/briefing/:category| B[Netlify Function<br/>briefing]
    N --> M[Merge + group stories<br/>text analysis]
    B --> M
    M -->|parallel RSS requests| F[(BBC · NDTV · Al Jazeera · NPR)]
    CDN[Netlify CDN cache] -.caches responses.- N
    CDN -.caches responses.- B
```

## How the briefing works

The briefing is **extractive**: it ranks and links real headlines and never writes new text.

1. **Tokenise** each headline: lowercase it, remove common words, and apply light stemming so that "elections" matches "election".
2. **Group** headlines that share at least two distinctive words, using the overlap coefficient ≥ 0.5. This catches the same story told by different outlets.
3. **Rank** stories by the number of different outlets covering them, then by group size and recency.
4. **Trending topics** are the words that appear across the most separate stories.

All of this lives in [`netlify/lib/text.mjs`](netlify/lib/text.mjs) and [`netlify/lib/briefing.mjs`](netlify/lib/briefing.mjs) and is covered by unit tests.

## Engineering highlights

| Concern | How it's handled |
| --- | --- |
| **Resilience** | Each category fetches several feeds in parallel (`Promise.allSettled`). If one outlet is down, the others still load, and failures are logged |
| **Reliability** | Retries with exponential backoff and jitter on 429/5xx, honoring `Retry-After`; per-request timeouts; an overall deadline that fits Netlify's function time limit |
| **Security** | Feeds come from a fixed allowlist, so clients can't make the server fetch arbitrary URLs (SSRF). Only `http(s)` links are accepted. Security headers are set in `netlify.toml` |
| **Performance and cost** | Netlify's CDN caches responses for 5–10 minutes, so feeds are fetched a few times an hour however many people visit. There are no paid APIs |
| **Robust parsing** | A dependency-free parser for RSS 2.0 and Atom handles CDATA, HTML entities and several image formats |
| **Observability** | Structured JSON logs with latency, story counts and failed sources |
| **Testing** | 41 tests with Node's built-in test runner (parsing, retries, story grouping, ranking, voice commands, end-to-end handlers), run in GitHub Actions on every push |

## Tech stack

React 18 · Vite · Netlify Functions (Node 22) · Web Speech API · GitHub Actions

## Project structure

```
├── netlify/
│   ├── functions/
│   │   ├── news.mjs        # GET /api/news/:category
│   │   └── briefing.mjs    # GET /api/briefing/:category
│   └── lib/
│       ├── feeds.mjs       # Allowlist of outlets per category
│       ├── rss.mjs         # RSS + Atom parser
│       ├── news.mjs        # Parallel fetch, merge, de-duplicate
│       ├── text.mjs        # Tokenising, story grouping, keywords
│       ├── briefing.mjs    # Story ranking and briefing
│       └── http.mjs        # Retries, backoff, JSON responses
├── src/
│   ├── components/         # Header, CategoryTabs, NewsCard, BriefingPanel
│   ├── hooks/useVoice.js   # Speech recognition + synthesis
│   ├── lib/                # API client, voice command parser
│   └── App.jsx
├── tests/                  # node:test suites
└── netlify.toml            # Build, functions and security headers
```

## Run locally

Requires Node 20+ (22 recommended).

```bash
git clone https://github.com/mynk4121/AI-News-Reader.git
cd AI-News-Reader
npm install

npm install -g netlify-cli
netlify dev                   # runs the app and the functions together at http://localhost:8888
```

`npm run dev` starts only the frontend (without the API). Use `netlify dev` to get live headlines.

Run the tests with:

```bash
npm test
```

## Deploy to Netlify

1. Push this repo to GitHub.
2. In Netlify, choose **Add new site → Import an existing project** and select this repository.
3. Click **Deploy**. `netlify.toml` already sets the build command, publish folder and functions, and there are no environment variables to configure.

## Adding a news source

Add a feed to a category in [`netlify/lib/feeds.mjs`](netlify/lib/feeds.mjs):

```js
technology: {
  label: "Technology",
  sources: [BBC("news/technology/rss.xml"), NPR(1019), { name: "My Outlet", url: "https://example.com/feed.xml" }],
},
```

RSS 2.0 and Atom feeds both work. Grouping and ranking pick the new source up automatically.

## Voice commands

| Say | Does |
| --- | --- |
| "Show technology news" / "cricket" | Switch category |
| "Read the briefing" / "business summary" | Build and read the briefing |
| "Read headlines" | Read the top 5 headlines aloud |
| "Open article three" | Open that article in a new tab |
| "Read article two" | Read that article's summary |
| "Stop" | Stop reading |
| "Help" | List the commands |

Voice input works in Chrome, Edge and Safari. Firefox doesn't support speech recognition, but every feature is also available with buttons.

## Roadmap

- [ ] Source filter and search
- [ ] Hindi feeds and a Hindi voice option
- [ ] Bookmark stories for later (stored in the browser)

## Credits

Headlines and summaries belong to their publishers (BBC News, NDTV, Al Jazeera, NPR) and come from their public RSS feeds. Every story links to the original article.

## Contributing

Contributions are welcome, from new news sources to voice commands. See [CONTRIBUTING.md](CONTRIBUTING.md) and the
[good first issues](https://github.com/mynk4121/AI-News-Reader/labels/good%20first%20issue) to get started.

## License

[MIT](LICENSE)

---

<p align="center"><strong>If Samachar AI helped you keep up with the news, a ⭐ helps others find it.</strong></p>
