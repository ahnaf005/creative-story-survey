/** Replaces [MC] with the story's main character, or "the main character" if it has none. */
export function fillMainCharacter(text: string, mainCharacter: string | null) {
  const filled = text.replaceAll("[MC]", () => mainCharacter ?? "the main character");
  return text.startsWith("[MC]") ? filled[0].toUpperCase() + filled.slice(1) : filled;
}

/** Shuffles deterministically: the same seed always gives the same order. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  // An FNV-1a hash of the seed drives a mulberry32 generator.
  let state = 0x811c9dc5;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 0x01000193);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
