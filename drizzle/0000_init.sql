CREATE TYPE "public"."condition" AS ENUM('baseline', 'fid');--> statement-breakpoint
CREATE TYPE "public"."participant_status" AS ENUM('started', 'consented', 'in_progress', 'submitted');--> statement-breakpoint
CREATE TABLE "assignments" (
	"participant_id" uuid NOT NULL,
	"story_id" integer NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_participant_id_position_pk" PRIMARY KEY("participant_id","position"),
	CONSTRAINT "assignments_participant_story_unique" UNIQUE("participant_id","story_id")
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prolific_id" text NOT NULL,
	"is_sandbox" boolean DEFAULT false NOT NULL,
	"status" "participant_status" DEFAULT 'started' NOT NULL,
	"questionnaire_version_id" integer,
	"stories_per_participant" integer,
	"consent_version" text,
	"consent_at" timestamp with time zone,
	"age_range" text,
	"gender" text,
	"prolific_study_id" text,
	"prolific_session_id" text,
	"completion_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_active_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "participants_prolific_id_unique" UNIQUE("prolific_id"),
	CONSTRAINT "participants_completion_code_unique" UNIQUE("completion_code"),
	CONSTRAINT "participants_n_check" CHECK ("participants"."stories_per_participant" in (1, 2))
);
--> statement-breakpoint
CREATE TABLE "plots" (
	"id" integer PRIMARY KEY NOT NULL,
	"text" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questionnaire_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"scale_min" integer NOT NULL,
	"scale_max" integer NOT NULL,
	"scale_labels" jsonb NOT NULL,
	"randomize_order" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"source_yaml" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "questionnaire_versions_scale_check" CHECK ("questionnaire_versions"."scale_min" < "questionnaire_versions"."scale_max")
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"version_id" integer NOT NULL,
	"code" text NOT NULL,
	"dimension" text NOT NULL,
	"text" text NOT NULL,
	"position" integer NOT NULL,
	"reverse_scored" boolean DEFAULT false NOT NULL,
	"is_attention_check" boolean DEFAULT false NOT NULL,
	"expected_value" integer,
	CONSTRAINT "questions_version_code_unique" UNIQUE("version_id","code"),
	CONSTRAINT "questions_expected_value_check" CHECK (not "questions"."is_attention_check" or "questions"."expected_value" is not null)
);
--> statement-breakpoint
CREATE TABLE "responses" (
	"participant_id" uuid NOT NULL,
	"story_id" integer NOT NULL,
	"question_id" integer NOT NULL,
	"value" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "responses_participant_id_story_id_question_id_pk" PRIMARY KEY("participant_id","story_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "stories" (
	"id" serial PRIMARY KEY NOT NULL,
	"plot_id" integer NOT NULL,
	"model" text NOT NULL,
	"sim" integer NOT NULL,
	"condition" "condition" NOT NULL,
	"text" text NOT NULL,
	"word_count" integer NOT NULL,
	"main_character" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"source_path" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stories_source_unique" UNIQUE("plot_id","model","sim","condition")
);
--> statement-breakpoint
CREATE TABLE "study_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"stories_per_participant" integer DEFAULT 2 NOT NULL,
	"models_in_pool" text[],
	"consent_version" text DEFAULT 'v1' NOT NULL,
	CONSTRAINT "study_settings_single_row" CHECK ("study_settings"."id" = 1),
	CONSTRAINT "study_settings_n_check" CHECK ("study_settings"."stories_per_participant" in (1, 2))
);
--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_questionnaire_version_fk" FOREIGN KEY ("questionnaire_version_id") REFERENCES "public"."questionnaire_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_version_id_questionnaire_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."questionnaire_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responses" ADD CONSTRAINT "responses_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responses" ADD CONSTRAINT "responses_assignment_fk" FOREIGN KEY ("participant_id","story_id") REFERENCES "public"."assignments"("participant_id","story_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_plot_id_plots_id_fk" FOREIGN KEY ("plot_id") REFERENCES "public"."plots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "questionnaire_versions_one_active" ON "questionnaire_versions" USING btree ("is_active") WHERE "questionnaire_versions"."is_active";