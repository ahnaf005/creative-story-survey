import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Condition = "baseline" | "fid";
export type StoryFile = {
  plotId: number;
  model: string;
  sim: number;
  condition: Condition;
  text: string;
  wordCount: number;
  sourcePath: string;
};

const FILES: Record<Condition, string> = {
  baseline: "baseline.txt",
  fid: "free_indirect_discourse.txt",
};

export const storyKey = (s: Pick<StoryFile, "plotId" | "model" | "sim" | "condition">) =>
  [s.plotId, s.model, s.sim, s.condition].join("|");

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

const readText = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n").trim();

const subdirs = (path: string) =>
  readdirSync(path, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

/** Reads plot<P>/<model>/simulation<S>/ and ignores everything else. Throws listing every problem. */
export function scanStories(root: string, models?: string[]) {
  const plots = new Map<number, string>();
  const stories: StoryFile[] = [];
  const problems: string[] = [];
  const seenModels = new Set<string>();

  const read = (path: string) => {
    try {
      const text = readText(join(root, path));
      if (text) return text;
      problems.push(`${path}: empty`);
    } catch {
      problems.push(`${path}: cannot be read`);
    }
  };

  for (const plotDir of subdirs(root)) {
    const plotId = Number(/^plot(\d+)$/.exec(plotDir)?.[1] ?? NaN);
    if (Number.isNaN(plotId)) continue;
    for (const model of subdirs(join(root, plotDir))) {
      for (const simDir of subdirs(join(root, plotDir, model))) {
        const sim = Number(/^simulation(\d+)$/.exec(simDir)?.[1] ?? NaN);
        if (Number.isNaN(sim)) continue;
        seenModels.add(model);
        if (models && !models.includes(model)) continue;

        const dir = `${plotDir}/${model}/${simDir}`;
        const plotText = read(`${dir}/plot.txt`);
        if (plotText) {
          if ((plots.get(plotId) ?? plotText) !== plotText)
            problems.push(`${dir}/plot.txt: differs from the other copies of plot ${plotId}`);
          plots.set(plotId, plotText);
        }
        for (const condition of ["baseline", "fid"] as const) {
          const sourcePath = `${dir}/${FILES[condition]}`;
          const text = read(sourcePath);
          if (text)
            stories.push({ plotId, model, sim, condition, text, wordCount: countWords(text), sourcePath });
        }
      }
    }
  }

  for (const m of models ?? []) if (!seenModels.has(m)) problems.push(`model "${m}" not found`);
  if (!problems.length && !stories.length) problems.push("no stories found");
  if (problems.length) throw new Error(`Cannot import from ${root}:\n  ${problems.join("\n  ")}`);
  return { plots, stories };
}

/** Splits scanned stories into new, changed and unchanged relative to the database. */
export function diffStories<T extends Pick<StoryFile, "plotId" | "model" | "sim" | "condition" | "text">>(
  scanned: StoryFile[],
  existing: T[],
) {
  const byKey = new Map(existing.map((s) => [storyKey(s), s]));
  const added: StoryFile[] = [];
  const changed: { story: StoryFile; existing: T }[] = [];
  let unchanged = 0;
  for (const story of scanned) {
    const old = byKey.get(storyKey(story));
    if (!old) added.push(story);
    else if (old.text !== story.text) changed.push({ story, existing: old });
    else unchanged++;
  }
  return { added, changed, unchanged };
}

export function summarize(stories: StoryFile[]) {
  const groups = new Map<string, StoryFile[]>();
  for (const s of stories) {
    const key = `${s.model}|${s.condition}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()].map((g) => {
    const words = g.map((s) => s.wordCount);
    return {
      model: g[0].model,
      condition: g[0].condition,
      stories: g.length,
      plots: new Set(g.map((s) => s.plotId)).size,
      minWords: Math.min(...words),
      meanWords: Math.round(words.reduce((a, b) => a + b, 0) / words.length),
      maxWords: Math.max(...words),
    };
  });
}
