import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";
import * as schema from "./schema.ts";
import * as relations from "./relations.ts";

const databaseUrl = Deno.env.get("DATABASE_URL");
if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is not set");
}

// Use Pool for transaction support (WebSocket mode)
const pool = new Pool({ connectionString: databaseUrl });
export const db = drizzle(pool, { schema: { ...schema, ...relations } });

// Re-export everything for convenience
export * from "./schema.ts";
export * from "./relations.ts";
