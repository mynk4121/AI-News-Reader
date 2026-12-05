export default function BriefingPanel({ state, onGenerate, onRead, canSpeak, label }) {
  const { status, data, error } = state;

  return (
    <section className="briefing" aria-labelledby="briefing-title">
      <div className="briefing-head">
        <div>
          <p className="eyebrow">AI briefing</p>
          <h2 id="briefing-title">{label} in 60 seconds</h2>
        </div>
        <div className="briefing-actions">
          {status === "ready" && canSpeak && (
            <button type="button" className="ghost" onClick={onRead}>
              Read aloud
            </button>
          )}
          <button type="button" className="primary" onClick={onGenerate} disabled={status === "loading"}>
            {status === "loading" ? "Writing…" : status === "ready" ? "Refresh" : "Generate briefing"}
          </button>
        </div>
      </div>

      {status === "idle" && (
        <p className="muted">
          Get a short, neutral summary of these headlines, written by Claude, with a link to every source.
        </p>
      )}

      {status === "loading" && (
        <div className="skeleton-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}

      {status === "error" && <p className="error-text">{error}</p>}

      {status === "ready" && data && (
        <div className="briefing-body">
          <p className="overview">{data.overview}</p>
          <ol>
            {data.points.map((point, i) => (
              <li key={i}>
                {point.text}{" "}
                {point.sources.map((s) => (
                  <a
                    key={s.id}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cite"
                    title={s.title}
                  >
                    [{s.id}]
                  </a>
                ))}
              </li>
            ))}
          </ol>
          <p className="muted small">
            AI-generated from the headlines below. Check the linked articles for full details.
          </p>
        </div>
      )}
    </section>
  );
}
