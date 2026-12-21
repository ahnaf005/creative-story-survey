import { parseArgs } from "node:util";
import { count, eq } from "drizzle-orm";
import { db } from "../src/db";
import { assignments, plots, stories } from "../src/db/schema";
import { run } from "./lib/run";
import { diffStories, scanStories, storyKey, summarize } from "./lib/stories";

run(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "dry-run": { type: "boolean", default: false }, models: { type: "string" } },
  });
  if (positionals.length !== 1)
    throw new Error("Usage: npm run import:stories -- <path-to-output/openai> [--dry-run] [--models a,b]");

  const models = values.models?.split(",").map((m) => m.trim()).filter(Boolean);
  const scanned = scanStories(positionals[0], models);
  console.table(summarize(scanned.stories));

  await db.transaction(async (tx) => {
    const oldPlots = new Map((await tx.select().from(plots)).map((p) => [p.id, p.text]));
    const scannedPlots = [...scanned.plots].map(([id, text]) => ({ id, text }));
    const newPlots = scannedPlots.filter((p) => !oldPlots.has(p.id));
    const changedPlots = scannedPlots.filter((p) => oldPlots.has(p.id) && oldPlots.get(p.id) !== p.text);
    const { added, changed, unchanged } = diffStories(scanned.stories, await tx.select().from(stories));

    console.log(`Plots:   ${newPlots.length} new, ${changedPlots.length} changed`);
    console.log(`Stories: ${added.length} new, ${changed.length} changed, ${unchanged} unchanged`);

    if (changedPlots.length)
      console.warn(`\nWARNING: plot text changed for: ${changedPlots.map((p) => p.id).join(", ")}`);
    if (changed.length) {
      const exposure = new Map(
        (
          await tx
            .select({ storyId: assignments.storyId, n: count() })
            .from(assignments)
            .groupBy(assignments.storyId)
        ).map((r) => [r.storyId, r.n]),
      );
      console.warn("\nWARNING: story text changed. Participants may already have read the old text:");
      for (const { story, existing } of changed)
        console.warn(`  ${storyKey(story)} (assigned to ${exposure.get(existing.id) ?? 0} participants)`);
    }

    if (values["dry-run"]) return console.log("\nDry run: nothing written.");

    if (newPlots.length) await tx.insert(plots).values(newPlots);
    for (const p of changedPlots) await tx.update(plots).set({ text: p.text }).where(eq(plots.id, p.id));
    if (added.length) await tx.insert(stories).values(added);
    for (const { story, existing } of changed)
      await tx
        .update(stories)
        .set({ text: story.text, wordCount: story.wordCount, importedAt: new Date() })
        .where(eq(stories.id, existing.id));
    console.log("\nSaving...");
  });
  if (!values["dry-run"]) console.log("Import complete.");
});
