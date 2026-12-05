import { useCallback, useEffect, useRef, useState } from "react";
import BriefingPanel from "./components/BriefingPanel.jsx";
import CategoryTabs from "./components/CategoryTabs.jsx";
import Header from "./components/Header.jsx";
import NewsCard from "./components/NewsCard.jsx";
import { useVoice } from "./hooks/useVoice.js";
import { fetchBriefing, fetchNews } from "./lib/api.js";
import { labelFor } from "./lib/categories.js";
import { parseVoiceCommand } from "./lib/voiceCommands.js";

const HELP_TEXT =
  "Try: show technology news, read the briefing, read headlines, open article three, or stop.";

export default function App() {
  const [category, setCategory] = useState("top");
  const [news, setNews] = useState({ status: "loading", articles: [], error: null });
  const [briefing, setBriefing] = useState({ status: "idle", data: null, error: null });
  const [highlighted, setHighlighted] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState(HELP_TEXT);
  const pendingAction = useRef(null); // a voice action to run once the next category has loaded

  const handleTranscriptRef = useRef(() => {});
  const voice = useVoice({ onTranscript: (t) => handleTranscriptRef.current(t) });
  const { speak, stopSpeaking } = voice;

  // Load headlines whenever the category changes.
  useEffect(() => {
    const controller = new AbortController();
    setNews((prev) => ({ ...prev, status: "loading", error: null }));
    setBriefing({ status: "idle", data: null, error: null });
    setHighlighted(null);

    fetchNews(category, controller.signal)
      .then((data) => setNews({ status: "ready", articles: data.articles, error: null }))
      .catch((error) => {
        if (error.name !== "AbortError") setNews({ status: "error", articles: [], error: error.message });
      });
    return () => controller.abort();
  }, [category, reloadKey]);

  const generateBriefing = useCallback(
    async ({ readAloud = false } = {}) => {
      setBriefing({ status: "loading", data: null, error: null });
      try {
        const data = await fetchBriefing(category);
        setBriefing({ status: "ready", data, error: null });
        if (readAloud) speak(briefingToSpeech(data));
      } catch (error) {
        setBriefing({ status: "error", data: null, error: error.message });
        if (readAloud) speak(error.message);
      }
    },
    [category, speak],
  );

  const readHeadlines = useCallback(() => {
    const top = news.articles.slice(0, 5);
    if (top.length === 0) return;
    setHighlighted(1);
    speak(`Top ${labelFor(category)} headlines. ` + top.map((a, i) => `Article ${i + 1}: ${a.title}.`).join(" "));
  }, [news.articles, category, speak]);

  const runCommand = useCallback(
    (command) => {
      switch (command.type) {
        case "category":
          setCategory(command.category);
          setStatus(`Showing ${labelFor(command.category)}.`);
          break;
        case "briefing":
          if (command.category && command.category !== category) {
            pendingAction.current = "briefing";
            setCategory(command.category);
          } else {
            void generateBriefing({ readAloud: true });
          }
          setStatus("Building your briefing…");
          break;
        case "readHeadlines":
          if (command.category && command.category !== category) {
            pendingAction.current = "headlines";
            setCategory(command.category);
          } else {
            readHeadlines();
          }
          break;
        case "open":
        case "readArticle": {
          const article = news.articles[command.index - 1];
          if (!article) {
            speak(`There's no article ${command.index}. Try a number from 1 to ${news.articles.length}.`);
            return;
          }
          setHighlighted(command.index);
          document.getElementById(`article-${command.index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
          if (command.type === "open") {
            window.open(article.url, "_blank", "noopener,noreferrer");
            setStatus(`Opened article ${command.index}.`);
          } else {
            speak(`${article.title}. ${article.summary}`);
          }
          break;
        }
        case "stop":
          stopSpeaking();
          setStatus("Stopped.");
          break;
        default:
          speak(HELP_TEXT);
          setStatus(HELP_TEXT);
      }
    },
    [category, generateBriefing, news.articles, readHeadlines, speak, stopSpeaking],
  );

  // Run a queued voice action once the new category's headlines have arrived.
  useEffect(() => {
    if (news.status !== "ready" || !pendingAction.current) return;
    const action = pendingAction.current;
    pendingAction.current = null;
    if (action === "briefing") void generateBriefing({ readAloud: true });
    if (action === "headlines") readHeadlines();
  }, [news.status, generateBriefing, readHeadlines]);

  handleTranscriptRef.current = (transcript) => {
    const command = parseVoiceCommand(transcript);
    if (!command) {
      setStatus(`Heard "${transcript}". ${HELP_TEXT}`);
      return;
    }
    setStatus(`Heard "${transcript}".`);
    runCommand(command);
  };

  return (
    <div className="page">
      <Header voice={voice} status={status} onListen={voice.listen} onStop={stopSpeaking} />
      <CategoryTabs active={category} onChange={setCategory} />

      <main className="layout">
        <BriefingPanel
          state={briefing}
          label={labelFor(category)}
          canSpeak={voice.canSpeak}
          onGenerate={() => generateBriefing()}
          onRead={() => speak(briefingToSpeech(briefing.data))}
        />

        <section aria-labelledby="headlines-title">
          <h2 id="headlines-title" className="section-title">
            {labelFor(category)} headlines
          </h2>

          {news.status === "loading" && (
            <div className="grid" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="card card--skeleton" />
              ))}
            </div>
          )}

          {news.status === "error" && (
            <div className="empty">
              <p>{news.error}</p>
              <button type="button" className="primary" onClick={() => setReloadKey((k) => k + 1)}>
                Try again
              </button>
            </div>
          )}

          {news.status === "ready" && (
            <div className="grid">
              {news.articles.map((article, i) => (
                <NewsCard key={article.url} article={article} number={i + 1} highlighted={highlighted === i + 1} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        Live headlines from BBC News, NDTV, Al Jazeera and NPR public RSS feeds. Built by{" "}
        <a href="https://github.com/mynk4121" target="_blank" rel="noopener noreferrer">
          mynk4121
        </a>
        .
      </footer>
    </div>
  );
}

function briefingToSpeech(data) {
  if (!data) return "";
  return [data.overview, ...data.points.map((p, i) => `Story ${i + 1}: ${p.text}.`)].join(" ");
}
