import { z } from "zod";

const PREFER_NOT = "Prefer not to say";
export const SELF_DESCRIBE = "Self-describe";

export const AGE_RANGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+", PREFER_NOT] as const;
export const GENDERS = ["Woman", "Man", "Non-binary", SELF_DESCRIBE, PREFER_NOT] as const;

/** Validates the form and folds a self-description into the stored gender text. */
export const demographicsSchema = z
  .object({
    ageRange: z.enum(AGE_RANGES),
    gender: z.enum(GENDERS),
    genderText: z.string().trim().max(100).default(""),
  })
  .transform(({ ageRange, gender, genderText }) => ({
    ageRange,
    gender: gender === SELF_DESCRIBE && genderText ? `${SELF_DESCRIBE}: ${genderText}` : gender,
  }));
