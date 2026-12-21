import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Variables already set in the shell take precedence over .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
