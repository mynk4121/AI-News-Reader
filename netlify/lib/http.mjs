// Shared helpers for HTTP responses and resilient outbound requests.

export function json(body, { status = 200, cdnSeconds = 0, headers = {} } = {}) {
  const cache =
    cdnSeconds > 0
      ? {
          "Cache-Control": "public, max-age=60",
          // Netlify's CDN caches the response so repeat visitors don't
          // trigger new upstream or Claude calls (cost + latency control).
          "Netlify-CDN-Cache-Control": `public, s-maxage=${cdnSeconds}, stale-while-revalidate=${cdnSeconds}`,
        }
      : { "Cache-Control": "no-store" };

  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cache, ...headers },
  });
}

export function errorResponse(status, code, message) {
  return json({ error: { code, message } }, { status });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Status codes worth retrying: rate limits and transient server errors. */
export const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504, 529]);

/** Exponential backoff with full jitter, honoring a Retry-After header when present. */
export function backoffDelay(attempt, retryAfterHeader, { baseMs = 400, maxMs = 4000, random = Math.random } = {}) {
  const retryAfterSeconds = Number(retryAfterHeader);
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, maxMs);
  }
  const ceiling = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.floor(random() * ceiling);
}

/**
 * fetch() with a per-attempt timeout, retries on transient failures and an
 * overall deadline, so we never exceed the serverless function's time limit.
 */
export async function fetchWithRetry(
  url,
  options = {},
  { attempts = 3, timeoutMs = 8000, deadlineMs = 9000, fetchImpl = fetch, sleepImpl = sleep, now = Date.now } = {},
) {
  const deadline = now() + deadlineMs;
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const remaining = deadline - now();
    if (remaining <= 0) break;

    try {
      const response = await fetchImpl(url, {
        ...options,
        signal: AbortSignal.timeout(Math.min(timeoutMs, remaining)),
      });
      if (!RETRYABLE_STATUS.has(response.status)) return response;
      lastError = new UpstreamError(`Upstream returned ${response.status}`, response.status);
      const delay = backoffDelay(attempt, response.headers.get("retry-after"));
      if (attempt === attempts - 1 || now() + delay >= deadline) break;
      await sleepImpl(delay);
    } catch (error) {
      if (error instanceof UpstreamError) throw error;
      lastError = error; // network error or timeout: retry
      const delay = backoffDelay(attempt, null);
      if (attempt === attempts - 1 || now() + delay >= deadline) break;
      await sleepImpl(delay);
    }
  }
  throw lastError instanceof UpstreamError ? lastError : new UpstreamError(lastError?.message ?? "Request failed", 0);
}

export class UpstreamError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
  }
}
