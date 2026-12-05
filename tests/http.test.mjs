import assert from "node:assert/strict";
import { test } from "node:test";
import { backoffDelay, fetchWithRetry, UpstreamError } from "../netlify/lib/http.mjs";

const res = (status, headers = {}) => new Response("{}", { status, headers });

function fakeClock() {
  let t = 0;
  return { now: () => t, sleepImpl: async (ms) => void (t += ms) };
}

test("backoff grows exponentially and honours Retry-After", () => {
  const max = () => 0.999;
  assert.ok(backoffDelay(0, null, { random: max }) < backoffDelay(2, null, { random: max }));
  assert.equal(backoffDelay(0, "2"), 2000);
  assert.equal(backoffDelay(0, "60"), 4000); // capped
});

test("retries 429 and 529, then succeeds", async () => {
  const replies = [res(429), res(529), res(200)];
  let calls = 0;
  const response = await fetchWithRetry("https://x", {}, {
    attempts: 3,
    fetchImpl: async () => replies[calls++],
    ...fakeClock(),
  });
  assert.equal(response.status, 200);
  assert.equal(calls, 3);
});

test("does not retry a 400 (deterministic error)", async () => {
  let calls = 0;
  const response = await fetchWithRetry("https://x", {}, {
    fetchImpl: async () => (calls++, res(400)),
    ...fakeClock(),
  });
  assert.equal(response.status, 400);
  assert.equal(calls, 1);
});

test("gives up after the attempt limit with an UpstreamError", async () => {
  let calls = 0;
  await assert.rejects(
    fetchWithRetry("https://x", {}, { attempts: 2, fetchImpl: async () => (calls++, res(503)), ...fakeClock() }),
    (error) => error instanceof UpstreamError && error.status === 503,
  );
  assert.equal(calls, 2);
});

test("retries network errors", async () => {
  let calls = 0;
  const response = await fetchWithRetry("https://x", {}, {
    fetchImpl: async () => {
      calls++;
      if (calls === 1) throw new TypeError("fetch failed");
      return res(200);
    },
    ...fakeClock(),
  });
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
});

test("stops retrying when the deadline would be exceeded", async () => {
  let calls = 0;
  await assert.rejects(
    fetchWithRetry("https://x", {}, {
      attempts: 5,
      deadlineMs: 1000,
      fetchImpl: async () => (calls++, res(429, { "retry-after": "3" })),
      ...fakeClock(),
    }),
    UpstreamError,
  );
  assert.equal(calls, 1);
});
