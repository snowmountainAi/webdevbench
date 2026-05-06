import { defineConfig } from "drizzle-kit";
// Call the run_database_migration tool to sync the schema


export default defineConfig({
  out: "./backend/src/db",
  schema: "./backend/src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
