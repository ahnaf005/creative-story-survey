# FID Story Survey — project spec for Claude Code

A web app for a reader study run through **Prolific**. Each participant reads N short stories
(N = 1 or 2, set by the researchers) written by LLMs. Some stories come from a plain prompt
(`baseline`) and some from a prompt asking for **free indirect discourse** (`fid`). After each
story the participant answers a 7-point Likert questionnaire. A separate admin area lets the
researchers watch progress, read responses, manage test participants and export data.

This file is the source of truth. If something here conflicts with a later instruction from the
user in chat, follow the user and then update this file to match.

---

## 1. Stack (do not substitute without asking)

- **Next.js** (App Router) + **TypeScript** (strict), npm.
- UI: **MUI (Material UI)** — `@mui/material`, `@emotion/react`, `@emotion/styled`,
  `@mui/material-nextjs` (use `AppRouterCacheProvider` in the root layout so styles render
  correctly on the server), `@mui/icons-material` as needed.
  - **No Tailwind.** If the scaffold included it, remove it (deps, config, `@tailwind`/`@import
    "tailwindcss"` lines in `globals.css`) so the two styling systems don't fight.
  - One shared theme in `src/theme.ts` (palette, typography, shape) wrapped with `ThemeProvider`
    + `CssBaseline`. Pages use theme values and the `sx` prop, not hard-coded colors.
  - Admin tables: **`@mui/x-data-grid`** (free MIT version only, no Pro/Premium features).
  - MUI components that need interactivity go in client components (`"use client"`); keep data
    fetching in server components and pass data down.
- **Neon Postgres** via **Drizzle ORM** + `drizzle-kit`.
  - Use the `drizzle-orm/neon-serverless` driver (`@neondatabase/serverless` `Pool`), **not**
    `neon-http`: story assignment needs interactive transactions.
- Validation: **zod**. Auth cookies: **jose** (signed JWT in httpOnly cookie). Passwords: **bcryptjs**.
- YAML parsing for the questionnaire: **yaml**. Consent and story text (Markdown): **react-markdown**.
- Tests: **vitest** (unit tests for assignment, completion codes, importers).
- Deploy target: **Vercel** (Hobby). Must also run locally with `npm run dev`.
- Keep dependencies minimal beyond the ones listed here.
- Prefer concise, readable code over abstraction layers.

## 2. Environment variables

`.env.local` locally (git-ignored), Vercel project settings in production. Keep `.env.example`
up to date with every variable (no real values).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon **pooled** connection string. Local = Neon `dev` branch. Production = `main`. |
| `SESSION_SECRET` | ≥32 random chars, signs participant and admin cookies. |
| `ADMIN_1_USER`, `ADMIN_1_HASH_B64` | Admin login 1. Hash is a bcrypt hash, **base64-encoded**. |
| `ADMIN_2_USER`, `ADMIN_2_HASH_B64` | Admin login 2. |
| `ADMIN_3_USER`, `ADMIN_3_HASH_B64` | Admin login 3. |
| `ASSIGNMENT_EXPIRY_HOURS` | Default `2`. Unsubmitted assignments older than this stop counting toward balancing. |

Why base64: Next.js expands `$VAR` inside `.env` files, and bcrypt hashes contain `$`, so a raw
hash gets corrupted. Decode with `Buffer.from(v, 'base64').toString()` before `bcrypt.compare`.

Provide `npm run hash-password -- <password>` that prints the base64-encoded bcrypt hash (cost 12).

## 3. Data model (Drizzle, `src/db/schema.ts`)

Use `generate` + `migrate` (versioned SQL in `drizzle/`). **Never use `drizzle-kit push`** against
a database with real data. Never write destructive migrations (dropping columns/tables with data)
without asking the user first.

- **plots**: `id` (int, = plot number from the folder name), `text`.
- **stories**: `id` (serial), `plot_id` → plots, `model` (text, e.g. `gpt-6-luna`), `sim` (int),
  `condition` (`baseline` | `fid`), `text`, `word_count`, `main_character` (text, nullable),
  `is_active` (bool, default true), `source_path`, `imported_at`.
  Unique on (`plot_id`, `model`, `sim`, `condition`).
- **questionnaire_versions**: `id`, `label`, `scale_min`, `scale_max`, `scale_labels` (jsonb),
  `randomize_order` (bool), `is_active` (bool), `source_yaml` (text, the raw file), `created_at`.
  At most one active version (enforce in code and with a partial unique index).
- **questions**: `id`, `version_id` → versions, `code` (e.g. `A1`), `dimension` (e.g.
  `Attention`), `text`, `position` (int), `reverse_scored` (bool), `is_attention_check` (bool),
  `expected_value` (int, nullable; for attention checks). Unique on (`version_id`, `code`).
- **study_settings** (single row): `stories_per_participant` (1 or 2, default 2),
  `models_in_pool` (text[] or null = all models), `consent_version` (text).
- **participants**: `id` (uuid), `prolific_id` (unique), `is_sandbox` (bool),
  `status` (`started` | `consented` | `in_progress` | `submitted`), `questionnaire_version_id`,
  `stories_per_participant` (snapshot at assignment time), `consent_version`, `consent_at`,
  `age_range` (text, a range such as `25-34`, never an exact age) and `gender` (text), both
  nullable, asked on `/about-you` (options in `src/lib/demographics.ts`),
  `prolific_study_id`, `prolific_session_id` (both nullable, from URL params),
  `completion_code` (unique, nullable), `created_at`, `last_active_at`, `submitted_at`.
- **assignments**: `participant_id`, `story_id`, `position` (1..N), `created_at`.
  Unique on (`participant_id`, `position`).
- **responses**: `participant_id`, `story_id`, `question_id`, `value` (int), `updated_at`.
  Unique on (`participant_id`, `story_id`, `question_id`) → upsert on save.

The participant never sees dimensions or codes, but every response row links to `question_id`,
so dimension, code, version, plot, model, sim and condition are always recoverable by join.

## 4. Participant flow

Routes under `/` (no admin chrome, clean reading layout, mobile-friendly, large readable serif
for stories, max ~70ch line length). Use MUI `Container`, `Paper`/`Card`, `Stepper` (to show
progress, e.g. Consent → Story 1 → Story 2 → Submit, labelled without dimension names),
`Button`, `Snackbar` for "Saved" feedback, and `Dialog` for the submit confirmation.

1. **`/` login.** Single field: Prolific ID. Pre-fill from `?PROLIFIC_PID=` and store
   `STUDY_ID` / `SESSION_ID` URL params if present. Trim whitespace. Real Prolific IDs are
   24 hex characters: reject other formats **unless** the ID already exists as a sandbox
   participant. No password. Sets a signed participant cookie.
   - New ID → create participant (`started`).
   - Existing, not submitted → resume where they left off.
   - Existing, submitted → read-only view of their answers plus their completion code.
2. **`/consent`.** Text from `content/consent.md` (rendered markdown). Checkbox + "I agree".
   Record `consent_at` and `consent_version`. Declining shows a short exit message, stores nothing else.
   Then **`/about-you`**: age range and gender, both required but with "Prefer not to say".
3. **Assignment** happens once, right after `/about-you` (section 5). Snapshot the active
   questionnaire version and `stories_per_participant` onto the participant.
4. **`/story/[position]`** for position 1..N: the story text, then (below, or on a following
   step) all questions of the participant's questionnaire version.
   - Replace `[MC]` in question text with the story's `main_character`; if null, use
     "the main character".
   - Show only question text and the Likert scale. **Never** render dimension names, codes or section titles.
   - If the version has `randomize_order`, shuffle question order per participant per story with
     a seed derived from (participant id, position) so the order is stable on reload.
   - Likert: MUI `RadioGroup` drawn as a row of 7 numbered tiles (also one row on phones), shown
     as 1..7 but stored raw as `scale_min..scale_max` (−3..+3), labels from `scale_labels`
     under the ends and the midpoint ("Neutral"). One neutral color for all options. Keyboard accessible.
   - **Autosave** each answer (debounced upsert), with no popup. A bar fixed to the bottom of the
     screen shows progress, save status and a "Save and continue later" button.
     Update `last_active_at` on every save.
   - "Next" requires every question on that story answered.
5. **`/review`** (optional summary) → **Submit**. Confirm dialog ("you can't change answers after
   submitting"). Submission is a single transaction: verify all N × questions answered, set
   `status = submitted`, `submitted_at`, generate `completion_code`. Idempotent: a second submit
   returns the existing code, never a new one.
6. **`/done`**: shows the completion code with a copy button and instructions to paste it into
   Prolific. Revisiting later shows the same page plus read-only answers.

Server-side checks on **every** mutating request: participant cookie valid, participant not
submitted, story belongs to the participant's assignments, question belongs to their version,
value within scale. Never trust the client.

**Completion code:** unique, unguessable, readable. Format `FID-` + base36 timestamp + `-` +
6 chars from a crypto-random alphabet without ambiguous characters (no 0/O/1/I/L). Retry on the
(very unlikely) unique-constraint collision.

## 5. Story assignment (balanced randomization) — `src/lib/assignment.ts`

Goal: spread exposure evenly over plots, plot pairs, conditions, models and sims, while staying
random. Run inside **one transaction** guarded by `pg_advisory_xact_lock(<constant>)` so two
participants starting at the same moment can't both take the same least-used slot.

Exposure counts include assignments of participants who are **not sandbox** and are either
submitted or created within `ASSIGNMENT_EXPIRY_HOURS`. The pool is active stories whose model is
in `models_in_pool` (or all models when null).

Let N = `stories_per_participant`.

- **N = 2:**
  1. Over all unordered plot pairs {p, q}, p ≠ q, where both plots have ≥1 eligible story for
     every condition × model in the pool, find the minimum pair count. Among pairs at that minimum, prefer the ones
     with the lowest summed single-plot counts; break remaining ties uniformly at random.
  2. One story is `fid`, the other `baseline`. Choose which plot gets `fid` so that per-plot
     condition counts stay balanced (lower count wins; tie = random).
  3. The two stories come from **different models** (currently one `gpt-5.5`, one `gpt-6-luna`), so
     nobody reads two long stories. Which model gets `fid` is balanced across the study (less-used
     model/condition pairing wins; tie = random), so model is not confounded with condition.
     If the pool has only one model, both stories come from it.
  4. Within each (plot, condition, model), pick the sim with the fewest exposures; tie = random.
  5. Order (which story is position 1) balances the four combinations of first condition × first
     model: the less-used of the two possible orders wins; tie = random. This counterbalances
     order against both condition and model.
- **N = 1:** pick the plot with fewest exposures (tie = random), then the condition with fewer
  exposures for that plot (tie = random), then the least-used (model, sim) as above.

Write the selection as pure functions over count maps plus an injectable RNG, so vitest can
cover it: balance over many simulated participants, never the same plot twice, exactly one
`fid` + one `baseline` and two different models when N = 2, model × condition and order balanced, sandbox participants excluded from counts, expired
assignments excluded.

## 6. Admin area — `/admin`

Login form (username + password) checked against the 3 env admins with `bcrypt.compare`.
Signed admin cookie, 12h expiry. Protect every `/admin` page **and** every admin API route/server
action in code (do not rely on middleware alone). Simple per-IP rate limit on login attempts.

Layout: MUI `AppBar` + side `Drawer` navigation. Tables use `DataGrid` (sorting, filtering,
pagination built in).

Pages:
- **Overview:** counts by status, sandbox vs real, current `stories_per_participant`, active
  questionnaire version, exposure table (plot × condition, and plot-pair matrix for N = 2).
- **Participants:** table with Prolific ID, sandbox flag, status, assigned stories (plot / model /
  sim / condition), created / last active / submitted times, completion code. Filter by status
  and sandbox. Click through to a participant detail page.
- **Participant detail:** their answers per story, showing code, dimension, question text,
  raw value (−3..+3), normalized value (+4 → 1..7) and reverse-scored value where relevant.
  Per-dimension means. Attention-check pass/fail.
- **Sandbox:** create sandbox IDs (single or batch, e.g. `TEST_001…TEST_010`), **reset** sandbox
  participants (keeps the ID, removes assignments and answers, back to `started` so they redo
  consent → about-you → new stories), and delete sandbox participants (cascades to assignments and
  responses). Reset and delete are allowed **only** for sandbox participants (checked server-side);
  real participants cannot be reset or deleted from the UI. There is no reset in the participant area.
- **Scores:** mean / SD / n of Likert scores by dimension × condition (plus fid − baseline), with
  filters for model and plot. Real participants only by default, toggle to include sandbox;
  "submitted only" (default on) and "exclude failed attention check" toggles. Use normalized 1..7
  with reverse-scored items flipped; attention checks are not scored.
- **Stories:** browse plots → models → sims → baseline/fid text. Show word count and exposure
  count. Edit `main_character` and toggle `is_active`.
- **Questionnaire:** list versions, show items (code, dimension, text, flags), mark one version
  active. Read-only otherwise; new versions come from the YAML importer.
- **Settings:** `stories_per_participant` (1 or 2) and `models_in_pool`. Show a warning that
  changes affect only participants who start afterwards.
- **Export:** CSV downloads.
  - `responses_long.csv`: one row per answer with prolific_id, is_sandbox, status, position,
    story_id, plot, model, sim, condition, word_count, version, question code, question position,
    dimension, reverse_scored, is_attention_check, raw value, normalized value, scored value,
    attention_passed (attention items only), timestamps.
  - `participants.csv`: one row per participant (incl. age range, gender, assigned stories,
    attention checks passed / total).
  - Both include sandbox rows, flagged by `is_sandbox`; filter them out in analysis. Served by
    `GET /api/admin/export/[file]` (admin session required, `no-store`). Text cells that start
    with `= + - @` are prefixed with `'` to block spreadsheet formula injection.

## 7. Importers (run by the user or Claude Code from the terminal)

### `npm run import:stories -- <path-to-output/openai>`
Source repo layout (from `creative-story-generation-with-llm`):
```
output/openai/plot<P>/<model>/simulation<S>/
  plot.txt                      # plot text, identical within a plot
  baseline.txt                  # condition = baseline
  free_indirect_discourse.txt   # condition = fid
  prompt.txt | model_name.txt   # metadata, either may be present; ignore
```
- Upsert plots by number and stories by (plot, model, sim, condition). Idempotent: re-running
  changes nothing unless text changed (then update text and word_count, and print a warning
  listing those stories, since participants may already have read them).
- Ignore anything outside `plot*/<model>/simulation*/` (e.g. older `run_*` folders).
- Print a summary table: plots, stories per model × condition, min/mean/max word counts.
- Flags: `--dry-run`, `--models gpt-6-luna,gpt-5.5` to import only some models.

### `npm run import:questionnaire -- <file.yaml> [--activate]`
- Validates with zod (unique codes, scale bounds, required fields) and fails loudly on errors.
- Always creates a **new** version; never edits an existing one (responses depend on exact wording).
- `--activate` makes it the active version for participants who start afterwards. Existing
  participants keep the version they started with.
- Format: see `questionnaire.yaml` in the repo root (the starting instrument).

### `npm run import:main-characters -- <file.csv>`
CSV with `plot,model,sim,condition,main_character` to fill `[MC]` names in bulk.

## 8. Code layout

```
src/app/(participant)/...      participant pages
src/app/admin/...              admin pages
src/app/api/...                route handlers (only where server actions don't fit, e.g. CSV)
src/db/schema.ts, src/db/index.ts
src/lib/assignment.ts          pure selection logic + transactional wrapper
src/lib/auth.ts                participant + admin sessions
src/lib/completion-code.ts
src/lib/study.ts               loads a participant's stories, questions, answers; resume path
src/lib/scoring.ts             normalization, reverse scoring, dimension means
src/lib/admin-data.ts          admin queries (overview, participants, scores, stories, CSV)
src/lib/csv.ts, sandbox.ts, rate-limit.ts   CSV writer, sandbox ID rules, login rate limit
src/app/admin/actions.ts       admin server actions (each calls requireAdmin)
src/theme.ts                   MUI theme
scripts/                       importers, hash-password
content/consent.md
questionnaire.yaml
drizzle/                       generated migrations (committed)
```

## 9. Working rules for Claude Code

- Run `npm run lint`, `npx tsc --noEmit` and `npm test` before saying a task is done.
- Database changes: edit `schema.ts` → `npx drizzle-kit generate` → show the SQL to the user →
  `npx drizzle-kit migrate`. Only ever migrate the database in the current `DATABASE_URL`; never
  point at production unless the user explicitly says so.
- Never print, log or commit secrets or connection strings. `.env*` (except `.env.example`) stays git-ignored.
- Never delete real (non-sandbox) participant data. Ask first before any bulk change to
  responses, participants or stories that have exposures.
- Keep this file up to date when the spec changes.

## 10. Build order

1. Scaffold check, deps (incl. MUI setup and theme; remove Tailwind if present), `.env.example`,
   Drizzle config, schema, first migration.
2. Importers (`import:stories`, `import:questionnaire`) + `hash-password`. Import real data into `dev`.
3. Assignment logic with vitest tests.
4. Participant flow end to end (login → consent → stories → submit → done).
5. Admin auth, then admin pages in the order listed in section 6, export last.
6. Seed 5 sandbox IDs, walk through the full flow for N = 2 and N = 1, then deploy to Vercel.
