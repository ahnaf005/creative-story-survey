import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { stories } from "../src/db/schema";
import { parseMainCharacters } from "./lib/main-characters";
import { run } from "./lib/run";
import { storyKey } from "./lib/stories";

run(async () => {
  const { positionals } = parseArgs({ allowPositionals: true });
  if (positionals.length !== 1)
    throw new Error("Usage: npm run import:main-characters -- <file.csv>");

  const rows = parseMainCharacters(readFileSync(positionals[0], "utf8"));
  const updated = await db.transaction(async (tx) => {
    const byKey = new Map((await tx.select().from(stories)).map((s) => [storyKey(s), s]));
    const unknown = rows.filter((r) => !byKey.has(storyKey(r)));
    if (unknown.length)
      throw new Error(`Nothing written. Stories not in the database:\n  ${unknown.map(storyKey).join("\n  ")}`);

    const changes = rows.filter((r) => byKey.get(storyKey(r))!.mainCharacter !== r.mainCharacter);
    for (const r of changes)
      await tx
        .update(stories)
        .set({ mainCharacter: r.mainCharacter })
        .where(eq(stories.id, byKey.get(storyKey(r))!.id));
    return changes.length;
  });
  console.log(`Main characters: ${updated} updated, ${rows.length - updated} already set.`);
});
