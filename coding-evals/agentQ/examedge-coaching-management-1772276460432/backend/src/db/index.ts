import { drizzle } from "drizzle-orm/neon-serverless";
import { neon, type NeonQueryFunction, Pool } from "@neondatabase/serverless";
import * as schema from "./schema.ts";
import * as relations from "./relations.ts";

const databaseUrl = Deno.env.get("DATABASE_URL");
if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is not set");
}

// Use Pool for transaction support (WebSocket mode)
const pool = new Pool({ connectionString: databaseUrl });
export const db = drizzle(pool, { schema: { ...schema, ...relations } });
