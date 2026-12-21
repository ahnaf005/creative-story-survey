import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { questionnaireVersions, questions } from "../src/db/schema";
import { parseQuestionnaire } from "./lib/questionnaire";
import { run } from "./lib/run";

run(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { activate: { type: "boolean", default: false } },
  });
  if (positionals.length !== 1)
    throw new Error("Usage: npm run import:questionnaire -- <file.yaml> [--activate]");

  const sourceYaml = readFileSync(positionals[0], "utf8");
  const q = parseQuestionnaire(sourceYaml);

  const versionId = await db.transaction(async (tx) => {
    if (values.activate)
      await tx
        .update(questionnaireVersions)
        .set({ isActive: false })
        .where(eq(questionnaireVersions.isActive, true));
    const [version] = await tx
      .insert(questionnaireVersions)
      .values({
        label: q.label,
        scaleMin: q.scale.min,
        scaleMax: q.scale.max,
        scaleLabels: q.scale.labels,
        randomizeOrder: q.randomize_order,
        isActive: values.activate,
        sourceYaml,
      })
      .returning({ id: questionnaireVersions.id });
    await tx.insert(questions).values(
      q.questions.map((item, i) => ({
        versionId: version.id,
        code: item.code,
        dimension: item.dimension,
        text: item.text,
        position: i + 1,
        reverseScored: item.reverse_scored,
        isAttentionCheck: item.is_attention_check,
        expectedValue: item.expected_value,
      })),
    );
    return version.id;
  });

  const state = values.activate ? "active" : "not active";
  console.log(`Created version ${versionId} "${q.label}" with ${q.questions.length} questions (${state}).`);
});
