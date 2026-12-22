"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignments, participants, questionnaireVersions, stories, studySettings } from "@/db/schema";
import { checkAdminLogin, endAdminSession, requireAdmin, startAdminSession } from "@/lib/auth";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rate-limit";
import { sandboxBatch, sandboxIdError } from "@/lib/sandbox";
import { getSettings } from "@/lib/settings";

// Every action except login starts with requireAdmin(): server actions are public endpoints.

export type ActionResult = { message?: string; error?: string } | null;

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

export async function adminLogin(_: ActionResult, form: FormData): Promise<ActionResult> {
  const key = `admin-login:${await clientIp()}`;
  if (isRateLimited(key)) return { error: "Too many failed attempts. Try again in 15 minutes." };
  const username = field(form, "username");
  const password = String(form.get("password") ?? "");
  const admin = username && password ? await checkAdminLogin(username, password) : null;
  if (!admin) {
    recordFailure(key);
    return { error: "Wrong username or password." };
  }
  clearFailures(key);
  await startAdminSession(admin);
  redirect("/admin");
}

export async function adminLogout() {
  await endAdminSession();
  redirect("/admin/login");
}

// --- Sandbox participants ---

export async function createSandbox(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  let ids: string[];
  try {
    ids =
      form.get("mode") === "batch"
        ? sandboxBatch(field(form, "prefix"), Number(field(form, "from")), Number(field(form, "count")))
        : [field(form, "id")];
  } catch (error) {
    return { error: (error as Error).message };
  }
  const invalid = ids.map(sandboxIdError).find(Boolean);
  if (invalid) return { error: invalid };

  const created = await db
    .insert(participants)
    .values(ids.map((prolificId) => ({ prolificId, isSandbox: true })))
    .onConflictDoNothing()
    .returning({ prolificId: participants.prolificId });
  refresh();
  const skipped = ids.length - created.length;
  return {
    message: `Created ${created.length} test user${created.length === 1 ? "" : "s"}${
      skipped ? `; ${skipped} already existed and were skipped` : ""
    }.`,
  };
}

const idsSchema = z.array(z.uuid()).min(1).max(1000);

/** Clears progress so the same test ID starts again at consent. Sandbox participants only. */
export async function resetSandbox(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  const parsed = idsSchema.parse(ids);
  const reset = await db.transaction(async (tx) => {
    const sandbox = await tx
      .select({ id: participants.id })
      .from(participants)
      .where(and(inArray(participants.id, parsed), eq(participants.isSandbox, true)))
      .for("update");
    const sandboxIds = sandbox.map((p) => p.id);
    if (!sandboxIds.length) return 0;
    await tx.delete(assignments).where(inArray(assignments.participantId, sandboxIds)); // answers cascade
    const now = new Date();
    await tx
      .update(participants)
      .set({
        status: "started",
        questionnaireVersionId: null,
        storiesPerParticipant: null,
        consentVersion: null,
        consentAt: null,
        ageRange: null,
        gender: null,
        completionCode: null,
        submittedAt: null,
        createdAt: now,
        lastActiveAt: now,
      })
      .where(inArray(participants.id, sandboxIds));
    return sandboxIds.length;
  });
  refresh();
  return report("Reset", reset, parsed.length);
}

/** Deletes sandbox participants with their stories and answers. Real participants are never touched. */
export async function deleteSandbox(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  const parsed = idsSchema.parse(ids);
  const deleted = await db
    .delete(participants)
    .where(and(inArray(participants.id, parsed), eq(participants.isSandbox, true)))
    .returning({ id: participants.id });
  refresh();
  return report("Deleted", deleted.length, parsed.length);
}

function report(verb: string, done: number, asked: number): ActionResult {
  const message = `${verb} ${done} test user${done === 1 ? "" : "s"}.`;
  return done === asked ? { message } : { error: `${message} ${asked - done} skipped: only test users can be changed.` };
}

// --- Stories ---

const storySchema = z.object({
  storyId: z.int().positive(),
  isActive: z.boolean().optional(),
  mainCharacter: z.string().trim().max(100).nullable().optional(),
});

export async function updateStory(input: z.input<typeof storySchema>): Promise<ActionResult> {
  await requireAdmin();
  const { storyId, isActive, mainCharacter } = storySchema.parse(input);
  await db
    .update(stories)
    .set({ isActive, mainCharacter: mainCharacter === undefined ? undefined : mainCharacter || null })
    .where(eq(stories.id, storyId));
  refresh();
  return { message: "Saved." };
}

// --- Questionnaire and settings ---

export async function activateVersion(versionId: number): Promise<ActionResult> {
  await requireAdmin();
  const id = z.int().positive().parse(versionId);
  await db.transaction(async (tx) => {
    const [version] = await tx.select().from(questionnaireVersions).where(eq(questionnaireVersions.id, id));
    if (!version) throw new Error("No such version");
    await tx.update(questionnaireVersions).set({ isActive: false }).where(eq(questionnaireVersions.isActive, true));
    await tx.update(questionnaireVersions).set({ isActive: true }).where(eq(questionnaireVersions.id, id));
  });
  refresh();
  return { message: `Version ${id} is now active for new participants.` };
}

export async function saveSettings(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const n = Number(form.get("storiesPerParticipant"));
  if (n !== 1 && n !== 2) return { error: "Choose 1 or 2 stories." };
  const chosen = form.getAll("models").map(String);
  const models = (await db.selectDistinct({ model: stories.model }).from(stories)).map((r) => r.model);
  if (!chosen.length) return { error: "Choose at least one model." };
  if (chosen.some((m) => !models.includes(m))) return { error: "Unknown model." };

  await getSettings(db); // makes sure the row exists
  await db
    .update(studySettings)
    .set({ storiesPerParticipant: n, modelsInPool: chosen.length === models.length ? null : chosen.sort() })
    .where(eq(studySettings.id, 1));
  refresh();
  return { message: "Saved. New participants will get these settings." };
}
