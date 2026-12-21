import { parse } from "yaml";
import { z } from "zod";

const nonEmpty = z.string().trim().min(1);

const questionnaireSchema = z
  .strictObject({
    label: nonEmpty,
    randomize_order: z.boolean().default(false),
    scale: z.strictObject({
      min: z.int(),
      max: z.int(),
      labels: z.record(z.string(), nonEmpty),
    }),
    questions: z
      .array(
        z.strictObject({
          code: nonEmpty,
          dimension: nonEmpty,
          text: nonEmpty,
          reverse_scored: z.boolean().default(false),
          is_attention_check: z.boolean().default(false),
          expected_value: z.int().optional(),
        }),
      )
      .min(1),
  })
  .superRefine(({ scale, questions }, ctx) => {
    const issue = (message: string, path: PropertyKey[]) =>
      ctx.addIssue({ code: "custom", message, path });
    const inScale = (v: number) => Number.isInteger(v) && v >= scale.min && v <= scale.max;

    if (scale.min >= scale.max) issue("min must be below max", ["scale"]);
    for (const key of Object.keys(scale.labels))
      if (!inScale(Number(key))) issue("label is not a value on the scale", ["scale", "labels", key]);
    for (const end of [scale.min, scale.max])
      if (!(String(end) in scale.labels)) issue(`missing label for endpoint ${end}`, ["scale", "labels"]);

    const codes = new Set<string>();
    questions.forEach((q, i) => {
      const at = ["questions", i];
      if (codes.has(q.code)) issue(`duplicate code ${q.code}`, at);
      codes.add(q.code);
      if (q.is_attention_check !== (q.expected_value !== undefined))
        issue(`${q.code}: attention checks, and only those, need expected_value`, at);
      if (q.expected_value !== undefined && !inScale(q.expected_value))
        issue(`${q.code}: expected_value is outside the scale`, at);
    });
  });

export function parseQuestionnaire(source: string) {
  const result = questionnaireSchema.safeParse(parse(source));
  if (!result.success) throw new Error(`Invalid questionnaire:\n${z.prettifyError(result.error)}`);
  return result.data;
}
