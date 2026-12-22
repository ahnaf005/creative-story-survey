/** Rules for sandbox (test) participant IDs, which researchers create in the admin area. */

export function sandboxIdError(id: string): string | null {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return `"${id}": use 1-40 letters, digits, _ or -.`;
  if (/^[0-9a-f]{24}$/i.test(id)) return `"${id}" looks like a real Prolific ID. Pick another.`;
  return null;
}

/** E.g. ("TEST_", 1, 10) gives TEST_001 ... TEST_010. */
export function sandboxBatch(prefix: string, from: number, count: number) {
  if (!Number.isInteger(from) || from < 0) throw new Error("Start number must be 0 or more.");
  if (!Number.isInteger(count) || count < 1 || count > 200) throw new Error("Create 1 to 200 at a time.");
  const digits = Math.max(3, String(from + count - 1).length);
  return Array.from({ length: count }, (_, i) => prefix + String(from + i).padStart(digits, "0"));
}
