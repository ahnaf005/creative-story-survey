import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const conditionEnum = pgEnum("condition", ["baseline", "fid"]);
export const participantStatusEnum = pgEnum("participant_status", [
  "started",
  "consented",
  "in_progress",
  "submitted",
]);

export const plots = pgTable("plots", {
  id: integer("id").primaryKey(), // plot number from the folder name
  text: text("text").notNull(),
});

export const stories = pgTable(
  "stories",
  {
    id: serial("id").primaryKey(),
    plotId: integer("plot_id")
      .notNull()
      .references(() => plots.id),
    model: text("model").notNull(),
    sim: integer("sim").notNull(),
    condition: conditionEnum("condition").notNull(),
    text: text("text").notNull(),
    wordCount: integer("word_count").notNull(),
    mainCharacter: text("main_character"),
    isActive: boolean("is_active").notNull().default(true),
    sourcePath: text("source_path").notNull(),
    importedAt: timestamptz("imported_at").notNull().defaultNow(),
  },
  (t) => [unique("stories_source_unique").on(t.plotId, t.model, t.sim, t.condition)],
);

export const questionnaireVersions = pgTable(
  "questionnaire_versions",
  {
    id: serial("id").primaryKey(),
    label: text("label").notNull(),
    scaleMin: integer("scale_min").notNull(),
    scaleMax: integer("scale_max").notNull(),
    scaleLabels: jsonb("scale_labels").$type<Record<string, string>>().notNull(),
    randomizeOrder: boolean("randomize_order").notNull().default(false),
    isActive: boolean("is_active").notNull().default(false),
    sourceYaml: text("source_yaml").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("questionnaire_versions_one_active").on(t.isActive).where(sql`${t.isActive}`),
    check("questionnaire_versions_scale_check", sql`${t.scaleMin} < ${t.scaleMax}`),
  ],
);

export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    versionId: integer("version_id")
      .notNull()
      .references(() => questionnaireVersions.id),
    code: text("code").notNull(),
    dimension: text("dimension").notNull(),
    text: text("text").notNull(),
    position: integer("position").notNull(),
    reverseScored: boolean("reverse_scored").notNull().default(false),
    isAttentionCheck: boolean("is_attention_check").notNull().default(false),
    expectedValue: integer("expected_value"), // attention checks only
  },
  (t) => [
    unique("questions_version_code_unique").on(t.versionId, t.code),
    check(
      "questions_expected_value_check",
      sql`not ${t.isAttentionCheck} or ${t.expectedValue} is not null`,
    ),
  ],
);

export const studySettings = pgTable(
  "study_settings",
  {
    id: integer("id").primaryKey().default(1), // single row
    storiesPerParticipant: integer("stories_per_participant").notNull().default(2),
    modelsInPool: text("models_in_pool").array(), // null = all models
    consentVersion: text("consent_version").notNull().default("v1"),
  },
  (t) => [
    check("study_settings_single_row", sql`${t.id} = 1`),
    check("study_settings_n_check", sql`${t.storiesPerParticipant} in (1, 2)`),
  ],
);

export const participants = pgTable(
  "participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prolificId: text("prolific_id").notNull().unique(),
    isSandbox: boolean("is_sandbox").notNull().default(false),
    status: participantStatusEnum("status").notNull().default("started"),
    // Snapshots, set at assignment time
    questionnaireVersionId: integer("questionnaire_version_id"),
    storiesPerParticipant: integer("stories_per_participant"),
    consentVersion: text("consent_version"),
    consentAt: timestamptz("consent_at"),
    // Demographics, not collected in the UI yet. Text until the answer options are decided.
    ageRange: text("age_range"), // a range such as "25-34", never an exact age
    gender: text("gender"),
    prolificStudyId: text("prolific_study_id"),
    prolificSessionId: text("prolific_session_id"),
    completionCode: text("completion_code").unique(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    lastActiveAt: timestamptz("last_active_at").notNull().defaultNow(),
    submittedAt: timestamptz("submitted_at"),
  },
  (t) => [
    // Named by hand: the generated name exceeds Postgres's 63-character limit.
    foreignKey({
      name: "participants_questionnaire_version_fk",
      columns: [t.questionnaireVersionId],
      foreignColumns: [questionnaireVersions.id],
    }),
    check("participants_n_check", sql`${t.storiesPerParticipant} in (1, 2)`),
  ],
);

export const assignments = pgTable(
  "assignments",
  {
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    storyId: integer("story_id")
      .notNull()
      .references(() => stories.id),
    position: integer("position").notNull(), // 1..N
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.participantId, t.position] }),
    unique("assignments_participant_story_unique").on(t.participantId, t.storyId),
  ],
);

export const responses = pgTable(
  "responses",
  {
    participantId: uuid("participant_id").notNull(),
    storyId: integer("story_id").notNull(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    value: integer("value").notNull(), // raw scale value
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.participantId, t.storyId, t.questionId] }),
    // A response can only exist for a story assigned to that participant.
    foreignKey({
      name: "responses_assignment_fk",
      columns: [t.participantId, t.storyId],
      foreignColumns: [assignments.participantId, assignments.storyId],
    }).onDelete("cascade"),
  ],
);
