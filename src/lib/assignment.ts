import { asc, eq, sql } from "drizzle-orm";
import type { db } from "@/db";
import { assignments, participants, questionnaireVersions, stories } from "@/db/schema";
import { getSettings } from "./settings";

export type Condition = "baseline" | "fid";
export type PoolStory = { id: number; plotId: number; model: string; sim: number; condition: Condition };
/** One past assignment that counts toward balancing. */
export type Exposure = { participantId: string; position: number; story: PoolStory };
export type Rng = () => number;

const CONDITIONS: Condition[] = ["baseline", "fid"];
const LOCK_ID = 727_001; // arbitrary constant, serializes all story assignments

// --- Pure selection logic ---

/** Counts occurrences of composite keys; unseen keys count as 0. */
class Counter {
  private counts = new Map<string, number>();
  add(...key: (string | number)[]) {
    this.counts.set(key.join("|"), this.get(...key) + 1);
  }
  get(...key: (string | number)[]) {
    return this.counts.get(key.join("|")) ?? 0;
  }
}

/** Picks the item with the lowest scores, compared left to right; ties are broken at random. */
function pickLeast<T>(items: T[], scores: (item: T) => number[], rng: Rng): T {
  let best: T[] = [];
  let bestScores: number[] = [];
  for (const item of items) {
    const s = scores(item);
    const diff = best.length ? (s.map((v, i) => v - bestScores[i]).find((d) => d !== 0) ?? 0) : -1;
    if (diff < 0) [best, bestScores] = [[item], s];
    else if (diff === 0) best.push(item);
  }
  return best[Math.floor(rng() * best.length)];
}

const unique = <T>(items: T[]) => [...new Set(items)];
const pairKey = (p: number, q: number) => (p < q ? `${p}-${q}` : `${q}-${p}`);

function countExposures(history: Exposure[]) {
  const c = {
    story: new Counter(),
    plot: new Counter(),
    pair: new Counter(),
    plotCondition: new Counter(),
    conditionModel: new Counter(),
    plotConditionModel: new Counter(),
    first: new Counter(), // condition × model shown at position 1
  };
  const plotsRead = new Map<string, number[]>();
  for (const { participantId, position, story: s } of history) {
    c.story.add(s.id);
    c.plot.add(s.plotId);
    c.plotCondition.add(s.plotId, s.condition);
    c.conditionModel.add(s.condition, s.model);
    c.plotConditionModel.add(s.plotId, s.condition, s.model);
    if (position === 1) c.first.add(s.condition, s.model);
    plotsRead.set(participantId, [...(plotsRead.get(participantId) ?? []), s.plotId]);
  }
  for (const read of plotsRead.values()) if (read.length === 2) c.pair.add(pairKey(read[0], read[1]));
  return c;
}

/** Chooses the stories for one new participant, in reading order. */
export function selectStories(
  pool: PoolStory[],
  history: Exposure[],
  n: number,
  rng: Rng = Math.random,
): PoolStory[] {
  const counts = countExposures(history);
  if (n === 1) return [selectOne(pool, counts, rng)];
  if (n === 2) return selectTwo(pool, counts, rng);
  throw new Error(`Unsupported number of stories: ${n}`);
}

type Counts = ReturnType<typeof countExposures>;

function selectOne(pool: PoolStory[], counts: Counts, rng: Rng): PoolStory {
  if (!pool.length) throw new Error("No active stories in the pool");
  const plot = pickLeast(unique(pool.map((s) => s.plotId)), (p) => [counts.plot.get(p)], rng);
  const inPlot = pool.filter((s) => s.plotId === plot);
  const condition = pickLeast(
    unique(inPlot.map((s) => s.condition)),
    (c) => [counts.plotCondition.get(plot, c)],
    rng,
  );
  return pickLeast(
    inPlot.filter((s) => s.condition === condition),
    (s) => [counts.story.get(s.id), counts.conditionModel.get(condition, s.model)],
    rng,
  );
}

function selectTwo(pool: PoolStory[], counts: Counts, rng: Rng): PoolStory[] {
  const models = unique(pool.map((s) => s.model));
  const find = (plot: number, condition: Condition, model: string) =>
    pool.filter((s) => s.plotId === plot && s.condition === condition && s.model === model);

  // 1. Least-used pair of plots that both have every condition × model.
  const plots = unique(pool.map((s) => s.plotId)).filter((p) =>
    CONDITIONS.every((c) => models.every((m) => find(p, c, m).length)),
  );
  if (plots.length < 2)
    throw new Error("Need at least 2 plots with active stories for every condition and model");
  const pairs = plots.flatMap((p, i) => plots.slice(i + 1).map((q) => [p, q]));
  const [p, q] = pickLeast(
    pairs,
    ([a, b]) => [counts.pair.get(pairKey(a, b)), counts.plot.get(a) + counts.plot.get(b)],
    rng,
  );

  // 2. Which plot is fid, and 3. which model is fid. The models differ unless there is only one.
  const modelPairs =
    models.length === 1
      ? [[models[0], models[0]]]
      : models.flatMap((f) => models.filter((b) => b !== f).map((b) => [f, b]));
  const options = [
    [p, q],
    [q, p],
  ].flatMap(([fidPlot, basePlot]) =>
    modelPairs.map(([fidModel, baseModel]) => ({ fidPlot, basePlot, fidModel, baseModel })),
  );
  const { fidPlot, basePlot, fidModel, baseModel } = pickLeast(
    options,
    (o) => [
      counts.plotCondition.get(o.fidPlot, "fid") + counts.plotCondition.get(o.basePlot, "baseline"),
      counts.conditionModel.get("fid", o.fidModel) + counts.conditionModel.get("baseline", o.baseModel),
      counts.plotConditionModel.get(o.fidPlot, "fid", o.fidModel) +
        counts.plotConditionModel.get(o.basePlot, "baseline", o.baseModel),
    ],
    rng,
  );

  // 4. Least-used simulation of each.
  const leastRead = (candidates: PoolStory[]) =>
    pickLeast(candidates, (s) => [counts.story.get(s.id)], rng);
  const fid = leastRead(find(fidPlot, "fid", fidModel));
  const baseline = leastRead(find(basePlot, "baseline", baseModel));

  // 5. Order, balanced over condition × model at position 1.
  const first = pickLeast([fid, baseline], (s) => [counts.first.get(s.condition, s.model)], rng);
  return first === fid ? [fid, baseline] : [baseline, fid];
}

/** Sandbox participants never count; unsubmitted ones stop counting once expired. */
export function countsTowardBalance(
  a: { isSandbox: boolean; status: string; createdAt: Date },
  now: Date,
  expiryHours: number,
) {
  if (a.isSandbox) return false;
  return a.status === "submitted" || now.getTime() - a.createdAt.getTime() < expiryHours * 3_600_000;
}

// --- Database wrapper ---

export function expiryHours() {
  const hours = Number(process.env.ASSIGNMENT_EXPIRY_HOURS || 2);
  if (!(hours > 0)) throw new Error("ASSIGNMENT_EXPIRY_HOURS must be a positive number");
  return hours;
}

/**
 * Assigns stories to a consented participant and snapshots the study settings onto them.
 * Safe to call twice: a participant who already has stories keeps them.
 */
export async function assignStories(database: Pick<typeof db, "transaction">, participantId: string) {
  return database.transaction(async (tx) => {
    // One assignment at a time, so simultaneous participants can't take the same least-used slot.
    await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_ID})`);

    const existing = await tx
      .select({ storyId: assignments.storyId, position: assignments.position })
      .from(assignments)
      .where(eq(assignments.participantId, participantId))
      .orderBy(asc(assignments.position));
    if (existing.length) return existing;

    const [participant] = await tx
      .select({ status: participants.status })
      .from(participants)
      .where(eq(participants.id, participantId));
    if (participant?.status !== "consented") throw new Error("Participant has not consented");

    const settings = await getSettings(tx);
    const [version] = await tx
      .select({ id: questionnaireVersions.id })
      .from(questionnaireVersions)
      .where(eq(questionnaireVersions.isActive, true));
    if (!version) throw new Error("No active questionnaire version");

    const storyColumns = {
      id: stories.id,
      plotId: stories.plotId,
      model: stories.model,
      sim: stories.sim,
      condition: stories.condition,
    };
    const active = await tx.select(storyColumns).from(stories).where(eq(stories.isActive, true));
    const pool = active.filter((s) => settings.modelsInPool?.includes(s.model) ?? true);

    const past = await tx
      .select({
        participantId: assignments.participantId,
        position: assignments.position,
        createdAt: assignments.createdAt,
        isSandbox: participants.isSandbox,
        status: participants.status,
        story: storyColumns,
      })
      .from(assignments)
      .innerJoin(participants, eq(participants.id, assignments.participantId))
      .innerJoin(stories, eq(stories.id, assignments.storyId));
    const now = new Date();
    const hours = expiryHours();
    const history = past.filter((a) => countsTowardBalance(a, now, hours));

    const n = settings.storiesPerParticipant;
    const chosen = selectStories(pool, history, n).map((s, i) => ({ storyId: s.id, position: i + 1 }));
    await tx.insert(assignments).values(chosen.map((c) => ({ participantId, ...c })));
    await tx
      .update(participants)
      .set({
        status: "in_progress",
        questionnaireVersionId: version.id,
        storiesPerParticipant: n,
        lastActiveAt: now,
      })
      .where(eq(participants.id, participantId));
    return chosen;
  });
}
