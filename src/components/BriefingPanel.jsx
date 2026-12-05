export default function BriefingPanel({ state, onGenerate, onRead, canSpeak, label }) {
  const { status, data, error } = state;

  return (
    <section className="briefing" aria-labelledby="briefing-title">
      <div className="briefing-head">
        <div>
          <p className="eyebrow">Quick briefing</p>
          <h2 id="briefing-title">{label} in 60 seconds</h2>
        </div>
        <div className="briefing-actions">
          {status === "ready" && canSpeak && (
            <button type="button" className="ghost" onClick={onRead}>
              Read aloud
            </button>
          )}
          <button type="button" className="primary" onClick={onGenerate} disabled={status === "loading"}>
            {status === "loading" ? "Building…" : status === "ready" ? "Refresh" : "Get briefing"}
          </button>
        </div>
      </div>

      {status === "idle" && (
        <p className="muted">
          See the biggest stories right now, ranked by how many news outlets are covering them, plus trending topics.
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

          {data.keywords?.length > 0 && (
            <ul className="chips" aria-label="Trending topics">
              {data.keywords.map((k) => (
                <li key={k.word} className="chip" title={`In ${k.stories} stories`}>
                  {k.word}
                </li>
              ))}
            </ul>
          )}

          <ol>
            {data.points.map((point, i) => (
              <li key={i}>
                <a href={point.sources[0]?.url} target="_blank" rel="noopener noreferrer" className="point-title">
                  {point.text}
                </a>
                {point.detail && <span className="point-detail"> {point.detail}</span>}
                <span className="point-sources">
                  {point.outlets > 1 ? `Covered by ${point.outlets} outlets: ` : "Source: "}
                  {point.sources.map((s, j) => (
                    <span key={s.url}>
                      {j > 0 && ", "}
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="cite" title={s.title}>
                        {s.source}
                      </a>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
          <p className="muted small">
            Built automatically from live headlines. Stories are grouped and ranked by how widely they're reported.
          </p>
        </div>
      )}
    </section>
  );
}
