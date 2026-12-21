import { describe, expect, it } from "vitest";
import {
  countsTowardBalance,
  selectStories,
  type Condition,
  type Exposure,
  type PoolStory,
  type Rng,
} from "./assignment";

/** Small seeded RNG (mulberry32), so simulations are reproducible. */
function seeded(seed: number): Rng {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePool(plots = 12, models = ["long", "short"], sims = 5): PoolStory[] {
  const pool: PoolStory[] = [];
  for (let plotId = 1; plotId <= plots; plotId++)
    for (const model of models)
      for (let sim = 1; sim <= sims; sim++)
        for (const condition of ["baseline", "fid"] as Condition[])
          pool.push({ id: pool.length + 1, plotId, model, sim, condition });
  return pool;
}

function simulate(pool: PoolStory[], participants: number, n: number, rng: Rng) {
  const history: Exposure[] = [];
  const picks: PoolStory[][] = [];
  for (let i = 0; i < participants; i++) {
    const chosen = selectStories(pool, history, n, rng);
    picks.push(chosen);
    chosen.forEach((story, j) => history.push({ participantId: `p${i}`, position: j + 1, story }));
  }
  return picks;
}

/** Max − min count over all expected keys, so keys that never occur count as 0. */
function spread(keys: string[], expected: string[]) {
  const counts = new Map(expected.map((k) => [k, 0]));
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  expect(counts.size).toBe(expected.length);
  return Math.max(...counts.values()) - Math.min(...counts.values());
}

const SEEDS = [1, 2, 3, 4, 5];
const CELLS = ["fid|long", "fid|short", "baseline|long", "baseline|short"];
const cell = (s: PoolStory) => `${s.condition}|${s.model}`;
const range = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

describe("two stories", () => {
  const pool = makePool();

  it.each(SEEDS)("always gives different plots, both conditions and both models (seed %i)", (seed) => {
    for (const pair of simulate(pool, 200, 2, seeded(seed))) {
      expect(pair).toHaveLength(2);
      expect(pair[0].plotId).not.toBe(pair[1].plotId);
      expect(pair.map((s) => s.condition).sort()).toEqual(["baseline", "fid"]);
      expect(pair.map((s) => s.model).sort()).toEqual(["long", "short"]);
    }
  });

  it.each(SEEDS)("stays balanced at every sample size (seed %i)", (seed) => {
    const all = simulate(pool, 240, 2, seeded(seed));
    const pairs = range(12).flatMap((p) => range(12).filter((q) => +p < +q).map((q) => `${p}-${q}`));
    for (const size of [24, 40, 66, 100, 120, 240]) {
      const picks = all.slice(0, size);
      const read = picks.flat();
      const pairKeys = picks.map((s) => s.map((x) => x.plotId).sort((a, b) => a - b).join("-"));
      expect(spread(pairKeys, pairs)).toBeLessThanOrEqual(1);
      expect(spread(read.map((s) => String(s.plotId)), range(12))).toBeLessThanOrEqual(2);
      expect(spread(read.map(cell), CELLS)).toBeLessThanOrEqual(2);
      // The four reading groups: which condition × model comes first
      expect(spread(picks.map((s) => cell(s[0])), CELLS)).toBeLessThanOrEqual(2);
      for (const plot of range(12)) {
        const conditions = read.filter((s) => String(s.plotId) === plot).map((s) => s.condition);
        expect(spread(conditions, ["fid", "baseline"])).toBeLessThanOrEqual(3);
      }
    }
    // 480 readings over 240 stories: ideal is 2 each.
    expect(spread(all.flat().map((s) => String(s.id)), range(240))).toBeLessThanOrEqual(3);
  });

  it("skips plots that lack a condition for some model", () => {
    const partial = pool.filter((s) => !(s.plotId === 1 && s.condition === "baseline" && s.model === "long"));
    expect(simulate(partial, 150, 2, seeded(1)).flat().some((s) => s.plotId === 1)).toBe(false);
  });

  it("uses one model for both stories when the pool has only one", () => {
    for (const pair of simulate(makePool(4, ["only"]), 30, 2, seeded(1))) {
      expect(pair[0].plotId).not.toBe(pair[1].plotId);
      expect(pair.map((s) => s.condition).sort()).toEqual(["baseline", "fid"]);
    }
  });

  it("fails clearly when the pool is too small", () => {
    expect(() => selectStories(makePool(1), [], 2)).toThrow("at least 2 plots");
    expect(() => selectStories([], [], 2)).toThrow("at least 2 plots");
  });
});

describe("one story", () => {
  it.each(SEEDS)("balances plots, conditions, models and stories (seed %i)", (seed) => {
    const read = simulate(makePool(), 480, 1, seeded(seed)).flat();
    expect(spread(read.map((s) => String(s.plotId)), range(12))).toBe(0);
    expect(spread(read.map((s) => s.condition), ["fid", "baseline"])).toBe(0);
    expect(spread(read.map(cell), CELLS)).toBe(0);
    expect(spread(read.map((s) => String(s.id)), range(240))).toBe(0);
  });

  it("fails clearly on an empty pool", () => {
    expect(() => selectStories([], [], 1)).toThrow("No active stories");
  });
});

it("still counts past readings of stories that have since been deactivated", () => {
  const pool = makePool(2, ["m"], 1);
  const retired = { ...pool[0], id: 999 }; // plot 1
  const history = [{ participantId: "p", position: 1, story: retired }];
  for (const seed of SEEDS) expect(selectStories(pool, history, 1, seeded(seed))[0].plotId).toBe(2);
});

describe("countsTowardBalance", () => {
  const now = new Date("2026-01-01T12:00:00Z");
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3_600_000);

  it.each([
    ["recent, in progress", { isSandbox: false, status: "in_progress", createdAt: at(1) }, true],
    ["expired, in progress", { isSandbox: false, status: "in_progress", createdAt: at(2) }, false],
    ["old but submitted", { isSandbox: false, status: "submitted", createdAt: at(99) }, true],
    ["sandbox, recent", { isSandbox: true, status: "in_progress", createdAt: at(0) }, false],
    ["sandbox, submitted", { isSandbox: true, status: "submitted", createdAt: at(0) }, false],
  ])("%s", (_, assignment, expected) => {
    expect(countsTowardBalance(assignment, now, 2)).toBe(expected);
  });
});
