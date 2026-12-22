import "server-only";
import { asc, count, desc, eq, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  assignments,
  participants,
  plots,
  questionnaireVersions,
  questions,
  responses,
  stories,
} from "@/db/schema";
import { countsTowardBalance, expiryHours } from "./assignment";
import { toCsv } from "./csv";
import { dimensionMeans, normalize, scoreValue } from "./scoring";
import { getSettings } from "./settings";

type StoryInfo = { plotId: number; model: string; sim: number; condition: string };
export const storyLabel = (s: StoryInfo) => `Plot ${s.plotId} · ${s.model} · sim ${s.sim} · ${s.condition}`;

const tally = (map: Record<string, number>, key: string) => {
  map[key] = (map[key] ?? 0) + 1;
};

const allModels = async () =>
  (await db.selectDistinct({ model: stories.model }).from(stories).orderBy(stories.model)).map((r) => r.model);

/** Every answer with everything needed to analyze it. */
function responseRows(where?: SQL) {
  return db
    .select({
      participantId: participants.id,
      prolificId: participants.prolificId,
      isSandbox: participants.isSandbox,
      status: participants.status,
      submittedAt: participants.submittedAt,
      position: assignments.position,
      storyId: stories.id,
      plotId: stories.plotId,
      model: stories.model,
      sim: stories.sim,
      condition: stories.condition,
      wordCount: stories.wordCount,
      versionId: questions.versionId,
      code: questions.code,
      dimension: questions.dimension,
      text: questions.text,
      questionPosition: questions.position,
      reverseScored: questions.reverseScored,
      isAttentionCheck: questions.isAttentionCheck,
      expectedValue: questions.expectedValue,
      scaleMin: questionnaireVersions.scaleMin,
      scaleMax: questionnaireVersions.scaleMax,
      value: responses.value,
      updatedAt: responses.updatedAt,
    })
    .from(responses)
    .innerJoin(participants, eq(participants.id, responses.participantId))
    .innerJoin(
      assignments,
      sql`${assignments.participantId} = ${responses.participantId} and ${assignments.storyId} = ${responses.storyId}`,
    )
    .innerJoin(stories, eq(stories.id, responses.storyId))
    .innerJoin(questions, eq(questions.id, responses.questionId))
    .innerJoin(questionnaireVersions, eq(questionnaireVersions.id, questions.versionId))
    .where(where)
    .orderBy(asc(participants.createdAt), asc(assignments.position), asc(questions.position));
}

type ResponseRow = Awaited<ReturnType<typeof responseRows>>[number];

/** Adds normalized (1..7) and scored values. Attention checks get pass/fail instead of a score. */
function withScores(r: ResponseRow) {
  const scale = { min: r.scaleMin, max: r.scaleMax };
  return {
    ...r,
    normalized: normalize(r.value, scale),
    scored: r.isAttentionCheck ? null : scoreValue(r.value, scale, r.reverseScored),
    passed: r.isAttentionCheck ? r.value === r.expectedValue : null,
  };
}

/** Assigned stories per participant, in reading order. */
async function assignedStories(participantId?: string) {
  const rows = await db
    .select({
      participantId: assignments.participantId,
      position: assignments.position,
      storyId: stories.id,
      plotId: stories.plotId,
      model: stories.model,
      sim: stories.sim,
      condition: stories.condition,
      wordCount: stories.wordCount,
    })
    .from(assignments)
    .innerJoin(stories, eq(stories.id, assignments.storyId))
    .where(participantId ? eq(assignments.participantId, participantId) : undefined)
    .orderBy(asc(assignments.position));
  const byParticipant = new Map<string, typeof rows>();
  for (const r of rows) byParticipant.set(r.participantId, [...(byParticipant.get(r.participantId) ?? []), r]);
  return byParticipant;
}

async function attentionByParticipant() {
  const rows = await db
    .select({
      participantId: responses.participantId,
      total: count(),
      passed: sql<number>`count(*) filter (where ${responses.value} = ${questions.expectedValue})`.mapWith(Number),
    })
    .from(responses)
    .innerJoin(questions, eq(questions.id, responses.questionId))
    .where(eq(questions.isAttentionCheck, true))
    .groupBy(responses.participantId);
  return new Map(rows.map((r) => [r.participantId, r]));
}

// --- Overview ---

export async function getOverview() {
  const [statusRows, settings, [activeVersion], plotRows, models, history] = await Promise.all([
    db
      .select({ status: participants.status, isSandbox: participants.isSandbox, n: count() })
      .from(participants)
      .groupBy(participants.status, participants.isSandbox),
    getSettings(db),
    db
      .select({ id: questionnaireVersions.id, label: questionnaireVersions.label })
      .from(questionnaireVersions)
      .where(eq(questionnaireVersions.isActive, true)),
    db.select({ id: plots.id }).from(plots).orderBy(plots.id),
    allModels(),
    db
      .select({
        participantId: assignments.participantId,
        position: assignments.position,
        createdAt: assignments.createdAt,
        isSandbox: participants.isSandbox,
        status: participants.status,
        plotId: stories.plotId,
        model: stories.model,
        condition: stories.condition,
      })
      .from(assignments)
      .innerJoin(participants, eq(participants.id, assignments.participantId))
      .innerJoin(stories, eq(stories.id, assignments.storyId)),
  ]);

  // The same counts the assignment algorithm balances on.
  const hours = expiryHours();
  const now = new Date();
  const counted = history.filter((a) => countsTowardBalance(a, now, hours));
  const plotCondition: Record<string, number> = {};
  const modelCondition: Record<string, number> = {};
  const readFirst: Record<string, number> = {};
  const pairs: Record<string, number> = {};
  const plotsRead = new Map<string, number[]>();
  for (const a of counted) {
    tally(plotCondition, `${a.plotId}|${a.condition}`);
    tally(modelCondition, `${a.model}|${a.condition}`);
    if (a.position === 1) tally(readFirst, `${a.model}|${a.condition}`);
    plotsRead.set(a.participantId, [...(plotsRead.get(a.participantId) ?? []), a.plotId]);
  }
  for (const read of plotsRead.values())
    if (read.length === 2) tally(pairs, read.toSorted((x, y) => x - y).join("-"));

  return {
    statusRows,
    settings,
    activeVersion: activeVersion ?? null,
    plotIds: plotRows.map((p) => p.id),
    models,
    counts: { plotCondition, modelCondition, readFirst, pairs },
    countedParticipants: plotsRead.size,
    expiryHours: hours,
  };
}

// --- Participants ---

export async function listParticipants(sandboxOnly = false) {
  const [rows, assigned, attention] = await Promise.all([
    db
      .select()
      .from(participants)
      .where(sandboxOnly ? eq(participants.isSandbox, true) : undefined)
      .orderBy(desc(participants.createdAt)),
    assignedStories(),
    attentionByParticipant(),
  ]);
  return rows.map((p) => {
    const check = attention.get(p.id);
    return {
      id: p.id,
      prolificId: p.prolificId,
      isSandbox: p.isSandbox,
      status: p.status,
      versionId: p.questionnaireVersionId,
      ageRange: p.ageRange,
      gender: p.gender,
      stories: (assigned.get(p.id) ?? []).map(storyLabel).join("  |  "),
      attention: check ? `${check.passed}/${check.total}` : "",
      completionCode: p.completionCode,
      createdAt: p.createdAt,
      lastActiveAt: p.lastActiveAt,
      submittedAt: p.submittedAt,
    };
  });
}

export type ParticipantRow = Awaited<ReturnType<typeof listParticipants>>[number];

export async function getParticipantDetail(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [[participant], rows, assigned] = await Promise.all([
    db.select().from(participants).where(eq(participants.id, id)),
    responseRows(eq(responses.participantId, id)),
    assignedStories(id),
  ]);
  if (!participant) return null;
  const scored = rows.map(withScores);
  return {
    participant,
    stories: (assigned.get(id) ?? []).map((story) => {
      const items = scored.filter((r) => r.storyId === story.storyId);
      return {
        position: story.position,
        label: storyLabel(story),
        wordCount: story.wordCount,
        items,
        means: dimensionMeans(items),
        attention: items.filter((r) => r.isAttentionCheck),
      };
    }),
  };
}

// --- Scores ---

export async function getScoreData() {
  const [rows, models, plotRows] = await Promise.all([
    responseRows(),
    allModels(),
    db.select({ id: plots.id }).from(plots).orderBy(plots.id),
  ]);
  const scored = rows.map(withScores);

  const firstPosition = new Map<string, number>();
  for (const r of scored)
    if (!r.isAttentionCheck)
      firstPosition.set(r.dimension, Math.min(firstPosition.get(r.dimension) ?? Infinity, r.questionPosition));
  const dimensions = [...firstPosition].sort((a, b) => a[1] - b[1]).map(([d]) => d);

  const failedAttention = new Set(scored.filter((r) => r.passed === false).map((r) => r.participantId));
  const readings = new Map<string, { meta: Omit<Reading, "means">; items: typeof scored }>();
  for (const r of scored) {
    const key = `${r.participantId}:${r.storyId}`;
    if (!readings.has(key))
      readings.set(key, {
        meta: {
          isSandbox: r.isSandbox,
          submitted: r.status === "submitted",
          failedAttention: failedAttention.has(r.participantId),
          model: r.model,
          plotId: r.plotId,
          condition: r.condition,
        },
        items: [],
      });
    readings.get(key)!.items.push(r);
  }
  return {
    dimensions,
    models,
    plotIds: plotRows.map((p) => p.id),
    readings: [...readings.values()].map(({ meta, items }): Reading => ({ ...meta, means: dimensionMeans(items) })),
  };
}

export type Reading = {
  isSandbox: boolean;
  submitted: boolean;
  failedAttention: boolean;
  model: string;
  plotId: number;
  condition: "baseline" | "fid";
  means: Record<string, number>;
};

// --- Stories ---

export async function listStories() {
  const [rows, exposure] = await Promise.all([
    db
      .select({
        id: stories.id,
        plotId: stories.plotId,
        model: stories.model,
        sim: stories.sim,
        condition: stories.condition,
        wordCount: stories.wordCount,
        mainCharacter: stories.mainCharacter,
        isActive: stories.isActive,
      })
      .from(stories)
      .orderBy(stories.plotId, stories.model, stories.sim, stories.condition),
    storyExposure(),
  ]);
  return rows.map((s) => ({ ...s, ...(exposure.get(s.id) ?? { assigned: 0, submitted: 0 }) }));
}

export type StoryRow = Awaited<ReturnType<typeof listStories>>[number];

/** Readings by real participants: all assigned, and those who submitted. */
async function storyExposure(storyId?: number) {
  const rows = await db
    .select({
      storyId: assignments.storyId,
      assigned: count(),
      submitted: sql<number>`count(*) filter (where ${participants.status} = 'submitted')`.mapWith(Number),
    })
    .from(assignments)
    .innerJoin(participants, eq(participants.id, assignments.participantId))
    .where(
      storyId === undefined
        ? eq(participants.isSandbox, false)
        : sql`not ${participants.isSandbox} and ${assignments.storyId} = ${storyId}`,
    )
    .groupBy(assignments.storyId);
  return new Map(rows.map(({ storyId, ...r }) => [storyId, r]));
}

export async function getStory(id: number) {
  const [[story], exposure] = await Promise.all([
    db
      .select({ story: stories, plotText: plots.text })
      .from(stories)
      .innerJoin(plots, eq(plots.id, stories.plotId))
      .where(eq(stories.id, id)),
    storyExposure(id),
  ]);
  return story ? { ...story.story, plotText: story.plotText, ...(exposure.get(id) ?? { assigned: 0, submitted: 0 }) } : null;
}

// --- Questionnaire and settings ---

export async function listVersions() {
  const [versions, items, usage] = await Promise.all([
    db
      .select({
        id: questionnaireVersions.id,
        label: questionnaireVersions.label,
        scaleMin: questionnaireVersions.scaleMin,
        scaleMax: questionnaireVersions.scaleMax,
        scaleLabels: questionnaireVersions.scaleLabels,
        randomizeOrder: questionnaireVersions.randomizeOrder,
        isActive: questionnaireVersions.isActive,
        createdAt: questionnaireVersions.createdAt,
      })
      .from(questionnaireVersions)
      .orderBy(desc(questionnaireVersions.id)),
    db.select().from(questions).orderBy(asc(questions.versionId), asc(questions.position)),
    db
      .select({ versionId: participants.questionnaireVersionId, n: count() })
      .from(participants)
      .groupBy(participants.questionnaireVersionId),
  ]);
  return versions.map((v) => ({
    ...v,
    participants: usage.find((u) => u.versionId === v.id)?.n ?? 0,
    questions: items
      .filter((q) => q.versionId === v.id)
      .map((q) => ({
        id: q.id,
        code: q.code,
        dimension: q.dimension,
        text: q.text,
        reverseScored: q.reverseScored,
        isAttentionCheck: q.isAttentionCheck,
        expectedValue: q.expectedValue,
      })),
  }));
}

export type VersionRow = Awaited<ReturnType<typeof listVersions>>[number];

export async function getSettingsData() {
  const [settings, models] = await Promise.all([getSettings(db), allModels()]);
  return { settings, models };
}

// --- CSV export ---

export async function responsesCsv() {
  const rows = (await responseRows()).map(withScores);
  return toCsv(
    [
      "prolific_id", "is_sandbox", "status", "position", "story_id", "plot", "model", "sim", "condition",
      "word_count", "version", "question_code", "question_position", "dimension", "reverse_scored",
      "is_attention_check", "raw_value", "normalized_value", "scored_value", "attention_passed",
      "answered_at", "submitted_at",
    ],
    rows.map((r) => [
      r.prolificId, r.isSandbox, r.status, r.position, r.storyId, r.plotId, r.model, r.sim, r.condition,
      r.wordCount, r.versionId, r.code, r.questionPosition, r.dimension, r.reverseScored,
      r.isAttentionCheck, r.value, r.normalized, r.scored, r.passed, r.updatedAt, r.submittedAt,
    ]),
  );
}

export async function participantsCsv() {
  const [rows, assigned, attention] = await Promise.all([
    db.select().from(participants).orderBy(asc(participants.createdAt)),
    assignedStories(),
    attentionByParticipant(),
  ]);
  const storyColumns = [1, 2].flatMap((i) =>
    ["id", "plot", "model", "sim", "condition", "word_count"].map((c) => `story_${i}_${c}`),
  );
  return toCsv(
    [
      "prolific_id", "is_sandbox", "status", "age_range", "gender", "version", "stories_per_participant",
      ...storyColumns, "attention_passed", "attention_total", "consent_version", "consent_at",
      "prolific_study_id", "prolific_session_id", "completion_code", "created_at", "last_active_at",
      "submitted_at",
    ],
    rows.map((p) => {
      const read = assigned.get(p.id) ?? [];
      const check = attention.get(p.id);
      return [
        p.prolificId, p.isSandbox, p.status, p.ageRange, p.gender, p.questionnaireVersionId,
        p.storiesPerParticipant,
        ...[0, 1].flatMap((i) => {
          const s = read[i];
          return s ? [s.storyId, s.plotId, s.model, s.sim, s.condition, s.wordCount] : Array(6).fill(null);
        }),
        check?.passed, check?.total, p.consentVersion, p.consentAt, p.prolificStudyId, p.prolificSessionId,
        p.completionCode, p.createdAt, p.lastActiveAt, p.submittedAt,
      ];
    }),
  );
}
