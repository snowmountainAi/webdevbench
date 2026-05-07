import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { branches, subjects, rooms } from "./schema.ts";

const databaseUrl = Deno.env.get("DATABASE_URL");
if (!databaseUrl) {
  console.error("DATABASE_URL environment variable is not set");
  Deno.exit(1);
}

const sql = neon(databaseUrl);
const db = drizzle({ client: sql });

async function seed() {
  console.log("🌱 Starting database seed...");

  // 1. Seed branches
  console.log("  → Inserting branches...");
  const insertedBranches = await db.insert(branches).values([
    {
      name: "SmartCoach Koramangala",
      address: "100 Feet Road, Koramangala",
      city: "Bangalore",
      isActive: true,
    },
    {
      name: "SmartCoach Whitefield",
      address: "ITPL Main Road, Whitefield",
      city: "Bangalore",
      isActive: true,
    },
  ]).onConflictDoNothing().returning();
  console.log(`    ✓ Inserted ${insertedBranches.length} branches`);

  // 2. Seed subjects
  console.log("  → Inserting subjects...");
  const insertedSubjects = await db.insert(subjects).values([
    { name: "Physics", examType: "JEE" },
    { name: "Physics", examType: "NEET" },
    { name: "Chemistry", examType: "JEE" },
    { name: "Chemistry", examType: "NEET" },
    { name: "Mathematics", examType: "JEE" },
    { name: "Biology", examType: "NEET" },
  ]).onConflictDoNothing().returning();
  console.log(`    ✓ Inserted ${insertedSubjects.length} subjects`);

  // 3. Seed rooms (need branch IDs)
  // Fetch all branches to get their IDs
  const allBranches = await db.select().from(branches);
  const koramangala = allBranches.find((b) => b.name.includes("Koramangala"));
  const whitefield = allBranches.find((b) => b.name.includes("Whitefield"));

  if (!koramangala || !whitefield) {
    console.error("Could not find branches for room seeding");
    Deno.exit(1);
  }

  console.log("  → Inserting rooms...");
  const insertedRooms = await db.insert(rooms).values([
    { name: "Room A", branchId: koramangala.id, capacity: 40, isActive: true },
    { name: "Room B", branchId: koramangala.id, capacity: 35, isActive: true },
    { name: "Room C", branchId: koramangala.id, capacity: 30, isActive: true },
    { name: "Room A", branchId: whitefield.id, capacity: 40, isActive: true },
    { name: "Room B", branchId: whitefield.id, capacity: 35, isActive: true },
    { name: "Room C", branchId: whitefield.id, capacity: 30, isActive: true },
  ]).onConflictDoNothing().returning();
  console.log(`    ✓ Inserted ${insertedRooms.length} rooms`);

  console.log("✅ Seed completed successfully!");
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  Deno.exit(1);
});
