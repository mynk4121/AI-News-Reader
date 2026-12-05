// Thin client for the Netlify Functions API.

async function getJson(path, signal) {
  const response = await fetch(path, { signal, headers: { Accept: "application/json" } });
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON response (e.g. running `vite` without the functions)
  }
  if (!response.ok || !body) {
    const error = new Error(body?.error?.message ?? "Something went wrong. Please try again.");
    error.code = body?.error?.code ?? "network";
    throw error;
  }
  return body;
}

export const fetchNews = (category, signal) => getJson(`/api/news/${encodeURIComponent(category)}`, signal);
export const fetchBriefing = (category, signal) => getJson(`/api/briefing/${encodeURIComponent(category)}`, signal);
