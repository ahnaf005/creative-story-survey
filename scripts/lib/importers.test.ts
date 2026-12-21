import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseMainCharacters } from "./main-characters";
import { parseQuestionnaire } from "./questionnaire";
import { diffStories, scanStories, summarize } from "./stories";

describe("scanStories", () => {
  let root: string;
  const write = (dir: string, files: Record<string, string>) => {
    mkdirSync(join(root, dir), { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(root, dir, name), text);
  };
  const files = { "plot.txt": "A plot", "baseline.txt": "one two\r\nthree\n", "free_indirect_discourse.txt": "one two" };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "stories-"));
    write("plot2/model-a/simulation1", files);
    write("plot10/model-b/simulation3", files);
  });
  afterEach(() => rmSync(root, { recursive: true }));

  it("reads both conditions and ignores other folders", () => {
    write("plot2/model-a/run_1", files);
    write("plots_old/model-a/simulation1", files);
    const { plots, stories } = scanStories(root);
    expect([...plots.keys()]).toEqual([2, 10]);
    expect(stories).toHaveLength(4);
    expect(stories[0]).toEqual({
      plotId: 2, model: "model-a", sim: 1, condition: "baseline", text: "one two\nthree", wordCount: 3,
      sourcePath: "plot2/model-a/simulation1/baseline.txt",
    });
  });

  it("filters by model and rejects unknown models", () => {
    expect(scanStories(root, ["model-b"]).stories.map((s) => s.plotId)).toEqual([10, 10]);
    expect(() => scanStories(root, ["nope"])).toThrow('model "nope" not found');
  });

  it("reports missing, empty and inconsistent files together", () => {
    write("plot2/model-a/simulation2", { "plot.txt": "Another plot", "baseline.txt": "  \n" });
    expect(() => scanStories(root)).toThrow(/differs from[\s\S]*baseline.txt: empty[\s\S]*discourse.txt: cannot be read/);
  });

  it("diffs against existing stories, so re-importing is a no-op", () => {
    const { stories } = scanStories(root);
    expect(diffStories(stories, stories)).toEqual({ added: [], changed: [], unchanged: 4 });
    const existing = stories.slice(1).map((s, i) => (i === 0 ? { ...s, text: "old" } : s));
    const diff = diffStories(stories, existing);
    expect(diff.added).toEqual([stories[0]]);
    expect(diff.changed.map((c) => c.story)).toEqual([stories[1]]);
    expect(diff.unchanged).toBe(2);
  });

  it("summarizes word counts per model and condition", () => {
    expect(summarize(scanStories(root).stories)[0]).toEqual({
      model: "model-a", condition: "baseline", stories: 1, plots: 1, minWords: 3, meanWords: 3, maxWords: 3,
    });
  });
});

describe("parseQuestionnaire", () => {
  const yaml = (questions: string, scale = '{ min: -3, max: 3, labels: { "-3": No, "3": Yes } }') =>
    `label: Test\nscale: ${scale}\nquestions:\n${questions}`;
  const q1 = "  - { code: A1, dimension: D, text: T }\n";

  it("accepts the real instrument", () => {
    const q = parseQuestionnaire(readFileSync("questionnaire.yaml", "utf8"));
    expect(q.questions).toHaveLength(36);
    expect(q.questions.filter((x) => x.reverse_scored).map((x) => x.code)).toEqual(["NU1", "NU2", "NU3"]);
    expect(q.questions.filter((x) => x.is_attention_check)).toMatchObject([{ code: "AC1", expected_value: -3 }]);
  });

  it.each([
    ["duplicate codes", yaml(q1 + q1), "duplicate code A1"],
    ["missing text", yaml("  - { code: A1, dimension: D }"), "text"],
    ["misspelled keys", yaml("  - { code: A1, dimension: D, text: T, reversed: true }"), "reversed"],
    ["attention check without a value", yaml("  - { code: A1, dimension: D, text: T, is_attention_check: true }"), "need expected_value"],
    ["expected value off the scale", yaml("  - { code: A1, dimension: D, text: T, is_attention_check: true, expected_value: 4 }"), "outside the scale"],
    ["inverted scale", yaml(q1, "{ min: 3, max: -3, labels: {} }"), "min must be below max"],
    ["missing endpoint label", yaml(q1, '{ min: -3, max: 3, labels: { "3": Yes } }'), "endpoint -3"],
  ])("rejects %s", (_, source, message) => {
    expect(() => parseQuestionnaire(source)).toThrow(message);
  });
});

describe("parseMainCharacters", () => {
  const header = "plot,model,sim,condition,main_character\n";

  it("parses quoted names, BOM and CRLF", () => {
    expect(parseMainCharacters("\uFEFF" + header.trim() + '\r\n1,gpt-5.5,2,fid,"Smith, ""Al"""\r\n\r\n')).toEqual([
      { plotId: 1, model: "gpt-5.5", sim: 2, condition: "fid", mainCharacter: 'Smith, "Al"' },
    ]);
  });

  it.each([
    ["missing columns", "plot,model\n1,a", "missing columns: sim"],
    ["bad condition", header + "1,a,1,other,Jo", "CSV line 2"],
    ["empty name", header + "1,a,1,fid,", "CSV line 2"],
    ["duplicates", header + "1,a,1,fid,Jo\n1,a,1,fid,Al", "duplicate story"],
  ])("rejects %s", (_, csv, message) => {
    expect(() => parseMainCharacters(csv)).toThrow(message);
  });
});
