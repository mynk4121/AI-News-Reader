export default function Header({ voice, status, onListen, onStop }) {
  return (
    <header className="header">
      <div className="brand">
        <img src="/favicon.svg" alt="" width="40" height="40" />
        <div>
          <h1>Samachar AI</h1>
          <p className="tagline">Today's news, briefed by AI. Just ask.</p>
        </div>
      </div>

      <div className="voice">
        {voice.supported ? (
          <button
            type="button"
            className={`mic ${voice.listening ? "mic--on" : ""}`}
            onClick={voice.listening ? undefined : onListen}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Listening" : "Speak a command"}
          >
            <span aria-hidden="true">🎙</span>
            {voice.listening ? "Listening…" : "Speak"}
          </button>
        ) : (
          <span className="muted small">Voice commands need Chrome, Edge or Safari</span>
        )}
        {voice.speaking && (
          <button type="button" className="ghost" onClick={onStop}>
            Stop reading
          </button>
        )}
        <p className="voice-status" aria-live="polite">
          {voice.error ?? status}
        </p>
      </div>
    </header>
  );
}
