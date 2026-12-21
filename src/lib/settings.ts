import type { db } from "@/db";
import { studySettings } from "@/db/schema";

/** Returns the single settings row, creating it with defaults on first use. */
export async function getSettings(tx: Pick<typeof db, "insert" | "select">) {
  await tx.insert(studySettings).values({}).onConflictDoNothing();
  const [settings] = await tx.select().from(studySettings);
  return settings;
}
