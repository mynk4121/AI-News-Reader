# Samachar AI 🗞️🎙️

**A voice-controlled news reader that writes AI briefings of the day's headlines with Claude, served from serverless functions on Netlify.**

[![Tests](https://github.com/mynk4121/AI-News-Reader/actions/workflows/test.yml/badge.svg)](https://github.com/mynk4121/AI-News-Reader/actions/workflows/test.yml)
[![Netlify Status](https://img.shields.io/badge/deploy-Netlify-00C7B7?logo=netlify&logoColor=white)](#deploy-to-netlify)

🔗 **Live demo:** _add your Netlify URL here after deploying_

<!-- Add a screenshot or GIF after deploying: docs/screenshot.png -->

---

## Features

- **8 news categories:** Top stories, India, World, Business, Technology, Science, Health and Sport, from BBC News RSS feeds.
- **AI briefing in 60 seconds:** Claude turns the headlines into a short, neutral summary. Every point links to its source articles.
- **Hands-free voice control:** say *"show technology news"*, *"read the briefing"*, *"read headlines"*, *"open article three"* or *"stop"*. Uses the browser's built-in Web Speech API, so there are no extra keys or SDKs.
- **Read aloud:** listen to the briefing or any article summary.
- **Responsive and accessible:** keyboard-friendly, screen-reader labels, reduced-motion support.

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + Vite<br/>Web Speech API] -->|GET /api/news/:category| N[Netlify Function<br/>news]
    U -->|GET /api/briefing/:category| B[Netlify Function<br/>briefing]
    N -->|RSS| F[(BBC News feeds)]
    B -->|RSS| F
    B -->|Messages API + tool use| C[Claude API]
    CDN[Netlify CDN cache] -.caches responses.- N
    CDN -.caches responses.- B
```

The browser never talks to Claude directly. The API key lives only in the Netlify function's environment.

## Production engineering highlights

| Concern | How it's handled |
| --- | --- |
| **Secrets** | `ANTHROPIC_API_KEY` exists only server-side; `.env` is git-ignored |
| **Abuse and SSRF** | The server fetches articles itself from an allowlist of feeds; clients can't send arbitrary text to Claude or make the server fetch arbitrary URLs |
| **Structured output** | Claude is required to call a `publish_briefing` tool with a JSON schema, so there's no fragile text parsing |
| **Prompt injection** | Article text is escaped and marked as untrusted data; source links come from our feed data, never from model output; invalid citations are dropped |
| **Reliability** | Retries with exponential backoff and jitter on 429/5xx/529, honoring `Retry-After`; per-attempt timeouts; a deadline that fits Netlify's 10s function limit |
| **Failure handling** | `stop_reason` checks (`max_tokens`, `refusal`) and typed error codes; users get friendly messages while details go to the logs |
| **Cost and latency** | Netlify CDN caches news for 10 min and briefings for 15 min, so each category costs at most a few Claude calls per hour however many people visit; uses the fast, low-cost Haiku model |
| **Observability** | One structured JSON log line per briefing with latency and input/output tokens |
| **Testing** | 34 tests with Node's built-in test runner (RSS parsing, retry logic, output validation, voice commands, end-to-end handlers), run in GitHub Actions |

## Tech stack

React 18 · Vite · Netlify Functions (Node 22) · Claude API (Anthropic) · Web Speech API · GitHub Actions

## Project structure

```
├── netlify/
│   ├── functions/
│   │   ├── news.mjs        # GET /api/news/:category
│   │   └── briefing.mjs    # GET /api/briefing/:category (Claude)
│   └── lib/                # Feeds allowlist, RSS parser, retry/HTTP helpers, briefing prompt + validation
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
cp .env.example .env          # then paste your Anthropic API key into .env

npm install -g netlify-cli
netlify dev                   # runs the app and the functions together at http://localhost:8888
```

`npm run dev` starts only the frontend (without the API). Use `netlify dev` to get headlines and briefings.

Run the tests with:

```bash
npm test
```

## Deploy to Netlify

1. Push this repo to GitHub.
2. In Netlify, choose **Add new site → Import an existing project** and select this repository. `netlify.toml` already sets the build command (`npm run build`), the publish folder (`dist`) and the functions folder.
3. Under **Site configuration → Environment variables**, add `ANTHROPIC_API_KEY` (get one at [console.anthropic.com](https://console.anthropic.com)). Optionally set `ANTHROPIC_MODEL`.
4. Deploy. Without a key the app still works: headlines load and the briefing panel explains that AI briefings aren't set up.

Tip: set a monthly spend limit in the Anthropic Console. CDN caching keeps usage low, but a hard cap is good practice.

## Voice commands

| Say | Does |
| --- | --- |
| "Show technology news" / "cricket" | Switch category |
| "Read the briefing" / "business summary" | Generate and read the AI briefing |
| "Read headlines" | Read the top 5 headlines aloud |
| "Open article three" | Open that article in a new tab |
| "Read article two" | Read that article's summary |
| "Stop" | Stop reading |
| "Help" | List the commands |

Voice input works in Chrome, Edge and Safari. Firefox doesn't support speech recognition, but every feature is also available with buttons.

## Roadmap

- [ ] More sources per category (The Hindu, Reuters) with de-duplication
- [ ] Offline eval set to score briefing faithfulness in CI
- [ ] Multilingual briefings (Hindi)

## Credits

Headlines and summaries © BBC, from their public RSS feeds, with each card linking to the original article. Briefings are generated by Claude and may contain mistakes, so check the linked sources.

## License

[MIT](LICENSE)
