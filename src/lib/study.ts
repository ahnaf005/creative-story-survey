import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignments, questionnaireVersions, questions, responses, stories } from "@/db/schema";
import { requireParticipant, type Participant } from "./auth";
import { fillMainCharacter, seededShuffle } from "./question-display";

export type Scale = { min: number; max: number; labels: Record<string, string> };
export type DisplayQuestion = { id: number; text: string };

/**
 * Everything the participant pages show: assigned stories, questions and saved answers.
 * Codes, dimensions, conditions and models are deliberately left out.
 */
const loadStudy = cache(async (participantId: string, versionId: number) => {
  const [[version], questionRows, storyRows, answerRows] = await Promise.all([
    db.select().from(questionnaireVersions).where(eq(questionnaireVersions.id, versionId)),
    db
      .select({ id: questions.id, text: questions.text })
      .from(questions)
      .where(eq(questions.versionId, versionId))
      .orderBy(asc(questions.position)),
    db
      .select({
        position: assignments.position,
        storyId: stories.id,
        text: stories.text,
        mainCharacter: stories.mainCharacter,
      })
      .from(assignments)
      .innerJoin(stories, eq(stories.id, assignments.storyId))
      .where(eq(assignments.participantId, participantId))
      .orderBy(asc(assignments.position)),
    db.select().from(responses).where(eq(responses.participantId, participantId)),
  ]);

  const scale: Scale = { min: version.scaleMin, max: version.scaleMax, labels: version.scaleLabels };
  return {
    scale,
    stories: storyRows.map(({ position, storyId, text, mainCharacter }) => {
      const ordered = version.randomizeOrder
        ? seededShuffle(questionRows, `${participantId}:${position}`)
        : questionRows;
      const answers: Record<number, number> = Object.fromEntries(
        answerRows.filter((r) => r.storyId === storyId).map((r) => [r.questionId, r.value]),
      );
      return {
        position,
        text,
        answers,
        questions: ordered.map(
          (q): DisplayQuestion => ({ id: q.id, text: fillMainCharacter(q.text, mainCharacter) }),
        ),
        complete: questionRows.every((q) => q.id in answers),
      };
    }),
  };
});

/** Where a participant should be right now, given their progress. */
export async function resumePath(p: Pick<Participant, "id" | "status" | "questionnaireVersionId">) {
  if (p.status === "started") return "/consent";
  if (p.status === "submitted") return "/done";
  if (p.status === "consented" || !p.questionnaireVersionId) return "/about-you";
  const study = await loadStudy(p.id, p.questionnaireVersionId);
  const next = study.stories.find((s) => !s.complete);
  return next ? `/story/${next.position}` : "/review";
}

/** Loads the study for a page that needs the given status; anyone else is sent where they belong. */
export async function requireStudy(status: "in_progress" | "submitted") {
  const participant = await requireParticipant();
  if (participant.status !== status || !participant.questionnaireVersionId)
    redirect(await resumePath(participant));
  return { participant, ...(await loadStudy(participant.id, participant.questionnaireVersionId)) };
}
