/**
 * Counts failed attempts per key in memory. Each server instance counts on its own, which is
 * enough to slow down password guessing on a small study site.
 */
const WINDOW_MS = 15 * 60_000;
const LIMIT = 10;
const failures = new Map<string, number[]>();

const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

export function isRateLimited(key: string, now = Date.now()) {
  return recent(key, now).length >= LIMIT;
}

export function recordFailure(key: string, now = Date.now()) {
  if (failures.size > 10_000) failures.clear(); // bound memory
  failures.set(key, [...recent(key, now), now]);
}

export function clearFailures(key: string) {
  failures.delete(key);
}
