"use server";

import { redirect } from "next/navigation";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignments, participants, questionnaireVersions, questions, responses } from "@/db/schema";
import { assignStories } from "@/lib/assignment";
import { getParticipantId, requireParticipant, startParticipantSession } from "@/lib/auth";
import { generateCompletionCode } from "@/lib/completion-code";
import { demographicsSchema } from "@/lib/demographics";
import { getSettings } from "@/lib/settings";
import { resumePath } from "@/lib/study";

export type FormState = { error: string } | null;

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const entered = field(form, "prolificId");
  const isProlificId = /^[0-9a-f]{24}$/i.test(entered);
  const prolificId = isProlificId ? entered.toLowerCase() : entered;
  const invalid = {
    error: "That doesn't look like a Prolific ID. It has 24 characters, using only 0-9 and a-f.",
  };
  if (!prolificId || prolificId.length > 100) return invalid;

  if (isProlificId)
    await db
      .insert(participants)
      .values({
        prolificId,
        prolificStudyId: field(form, "studyId").slice(0, 100) || null,
        prolificSessionId: field(form, "sessionId").slice(0, 100) || null,
      })
      .onConflictDoNothing();
  const [participant] = await db
    .select()
    .from(participants)
    .where(eq(participants.prolificId, prolificId));
  // Other formats are only accepted for sandbox participants created by the researchers.
  if (!participant || (!isProlificId && !participant.isSandbox)) return invalid;

  await startParticipantSession(participant.id);
  redirect(await resumePath(participant));
}

export async function giveConsent(_: FormState, form: FormData): Promise<FormState> {
  const participant = await requireParticipant();
  if (form.get("agree") !== "on") return { error: "Please tick the box to agree." };
  const { consentVersion } = await getSettings(db);
  const now = new Date();
  await db
    .update(participants)
    .set({ status: "consented", consentVersion, consentAt: now, lastActiveAt: now })
    .where(and(eq(participants.id, participant.id), eq(participants.status, "started")));
  redirect("/about-you");
}

export async function saveAboutYou(_: FormState, form: FormData): Promise<FormState> {
  const participant = await requireParticipant();
  if (participant.status !== "consented") redirect(await resumePath(participant));
  const parsed = demographicsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Please answer both questions." };
  await db
    .update(participants)
    .set(parsed.data)
    .where(and(eq(participants.id, participant.id), eq(participants.status, "consented")));
  await assignStories(db, participant.id);
  redirect("/story/1");
}

const answersSchema = z.object({
  position: z.int().positive(),
  answers: z.array(z.tuple([z.int(), z.int()])).min(1).max(500),
});

export type SaveResult = { ok: true } | { ok: false; redirectTo: string };

/** Saves [questionId, value] pairs for the story at this position. */
export async function saveAnswers(position: number, answers: [number, number][]): Promise<SaveResult> {
  const input = answersSchema.parse({ position, answers });
  const id = await getParticipantId();
  if (!id) return { ok: false, redirectTo: "/" };

  return db.transaction(async (tx): Promise<SaveResult> => {
    // Locking the row means a save can never land during or after submission.
    const [participant] = await tx.select().from(participants).where(eq(participants.id, id)).for("update");
    if (participant?.status === "submitted") return { ok: false, redirectTo: "/done" };
    if (participant?.status !== "in_progress" || !participant.questionnaireVersionId)
      return { ok: false, redirectTo: "/" };

    const [assignment] = await tx
      .select({ storyId: assignments.storyId })
      .from(assignments)
      .where(and(eq(assignments.participantId, id), eq(assignments.position, input.position)));
    const allowed = await tx
      .select({
        id: questions.id,
        min: questionnaireVersions.scaleMin,
        max: questionnaireVersions.scaleMax,
      })
      .from(questions)
      .innerJoin(questionnaireVersions, eq(questionnaireVersions.id, questions.versionId))
      .where(eq(questions.versionId, participant.questionnaireVersionId));
    const byId = new Map(allowed.map((q) => [q.id, q]));
    const valid = input.answers.every(([questionId, value]) => {
      const q = byId.get(questionId);
      return q && value >= q.min && value <= q.max;
    });
    if (!assignment || !valid) throw new Error("Invalid answers");

    const now = new Date();
    await tx
      .insert(responses)
      .values(
        [...new Map(input.answers)].map(([questionId, value]) => ({
          participantId: id,
          storyId: assignment.storyId,
          questionId,
          value,
          updatedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: [responses.participantId, responses.storyId, responses.questionId],
        set: { value: sql`excluded.value`, updatedAt: now },
      });
    await tx.update(participants).set({ lastActiveAt: now }).where(eq(participants.id, id));
    return { ok: true };
  });
}

/** Returns false if answers are missing. Submitting again keeps the original code. */
async function submitOnce(id: string) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(participants).where(eq(participants.id, id)).for("update");
    if (p.status === "submitted") return true;
    if (p.status !== "in_progress" || !p.questionnaireVersionId || !p.storiesPerParticipant) return false;

    const [{ asked }] = await tx
      .select({ asked: count() })
      .from(questions)
      .where(eq(questions.versionId, p.questionnaireVersionId));
    const [{ answered }] = await tx
      .select({ answered: count() })
      .from(responses)
      .innerJoin(questions, eq(questions.id, responses.questionId))
      .where(and(eq(responses.participantId, id), eq(questions.versionId, p.questionnaireVersionId)));
    if (!asked || answered !== asked * p.storiesPerParticipant) return false;

    const now = new Date();
    await tx
      .update(participants)
      .set({
        status: "submitted",
        submittedAt: now,
        lastActiveAt: now,
        completionCode: generateCompletionCode(),
      })
      .where(eq(participants.id, id));
    return true;
  });
}

function isUniqueViolation(error: unknown) {
  const cause = error instanceof Error ? (error.cause ?? error) : null;
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "23505";
}

export async function submitStudy() {
  const { id } = await requireParticipant();
  let submitted = false;
  for (let attempt = 1; ; attempt++) {
    try {
      submitted = await submitOnce(id);
      break;
    } catch (error) {
      // Only possible if two completion codes collide; try again with a new one.
      if (!isUniqueViolation(error) || attempt === 5) throw error;
    }
  }
  redirect(submitted ? "/done" : "/review");
}
