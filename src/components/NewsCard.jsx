import { useState } from "react";

const timeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function timeAgo(iso, now = Date.now()) {
  if (!iso) return "";
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  if (Math.abs(minutes) < 60) return timeFormat.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return timeFormat.format(hours, "hour");
  return timeFormat.format(Math.round(hours / 24), "day");
}

export default function NewsCard({ article, number, highlighted }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <article className={`card ${highlighted ? "card--highlight" : ""}`} id={`article-${number}`}>
      <a href={article.url} target="_blank" rel="noopener noreferrer" className="card-link">
        <div className="card-media">
          {article.image && !imageFailed ? (
            <img
              src={article.image}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="card-placeholder" aria-hidden="true">
              {article.source?.[0] ?? "N"}
            </div>
          )}
          <span className="card-number" aria-label={`Article ${number}`}>
            {number}
          </span>
        </div>
        <div className="card-body">
          <h3>{article.title}</h3>
          {article.summary && <p>{article.summary}</p>}
          <p className="card-meta">
            {article.source}
            {article.publishedAt && <> · {timeAgo(article.publishedAt)}</>}
          </p>
        </div>
      </a>
    </article>
  );
}
