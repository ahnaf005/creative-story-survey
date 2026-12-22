import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";
import { clearFailures, isRateLimited, recordFailure } from "./rate-limit";
import { sandboxBatch, sandboxIdError } from "./sandbox";
import { conditionTable, dimensionMeans, normalize, scoreValue, summarize } from "./scoring";

const scale = { min: -3, max: 3 };

describe("scoring", () => {
  it("normalizes -3..3 to 1..7 and flips reverse-scored items", () => {
    expect([-3, 0, 3].map((v) => normalize(v, scale))).toEqual([1, 4, 7]);
    expect([-3, 0, 3].map((v) => scoreValue(v, scale, true))).toEqual([7, 4, 1]);
    expect(scoreValue(2, scale, false)).toBe(6);
  });

  it("summarizes with the sample standard deviation", () => {
    expect(summarize([])).toEqual({ n: 0, mean: null, sd: null });
    expect(summarize([5])).toEqual({ n: 1, mean: 5, sd: null });
    const s = summarize([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(s.mean).toBe(5);
    expect(s.sd).toBeCloseTo(2.138, 3);
  });

  it("averages dimensions and skips unscored attention checks", () => {
    expect(
      dimensionMeans([
        { dimension: "A", scored: 2 },
        { dimension: "A", scored: 5 },
        { dimension: "B", scored: 7 },
        { dimension: "Check", scored: null },
      ]),
    ).toEqual({ A: 3.5, B: 7 });
  });

  it("counts each reading once per condition", () => {
    const table = conditionTable(
      [
        { condition: "fid", means: { A: 6 } },
        { condition: "fid", means: { A: 4, B: 1 } },
        { condition: "baseline", means: { A: 2 } },
      ],
      ["A", "B"],
    );
    expect(table[0]).toEqual({ dimension: "A", fid: { n: 2, mean: 5, sd: Math.SQRT2 }, baseline: { n: 1, mean: 2, sd: null } });
    expect(table[1].baseline.n).toBe(0);
  });
});

describe("toCsv", () => {
  it("quotes, escapes and neutralizes formulas, but keeps negative numbers", () => {
    const date = new Date("2026-01-02T03:04:05Z");
    expect(toCsv(["a", "b"], [["x,y", 'say "hi"'], [-3, "=SUM(A1)"], [null, date], [true, "line\nbreak"]])).toBe(
      'a,b\r\n"x,y","say ""hi"""\r\n-3,\'=SUM(A1)\r\n,2026-01-02T03:04:05.000Z\r\ntrue,"line\nbreak"\r\n',
    );
  });
});

describe("sandbox IDs", () => {
  it("builds padded batches", () => {
    expect(sandboxBatch("TEST_", 1, 3)).toEqual(["TEST_001", "TEST_002", "TEST_003"]);
    expect(sandboxBatch("T", 998, 3)).toEqual(["T0998", "T0999", "T1000"]);
    expect(() => sandboxBatch("T", 1, 0)).toThrow();
    expect(() => sandboxBatch("T", 1, 201)).toThrow();
  });

  it("rejects odd characters and real-looking Prolific IDs", () => {
    expect(sandboxIdError("TEST_001")).toBeNull();
    expect(sandboxIdError("has space")).toMatch(/letters/);
    expect(sandboxIdError("")).toMatch(/letters/);
    expect(sandboxIdError("5f1a2b3c4d5e6f7a8b9c0d1e")).toMatch(/real Prolific ID/);
  });
});

describe("rate limit", () => {
  it("blocks after 10 failures within 15 minutes, then forgets them", () => {
    const t = 1_000_000;
    for (let i = 0; i < 9; i++) recordFailure("ip", t + i);
    expect(isRateLimited("ip", t + 10)).toBe(false);
    recordFailure("ip", t + 10);
    expect(isRateLimited("ip", t + 11)).toBe(true);
    expect(isRateLimited("other", t + 11)).toBe(false);
    expect(isRateLimited("ip", t + 15 * 60_000 + 11)).toBe(false);
    recordFailure("ip2", t);
    clearFailures("ip2");
    expect(isRateLimited("ip2", t)).toBe(false);
  });
});
