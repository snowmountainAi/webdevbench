/**
 * Seed script for ExamEdge Coaching Management
 * Seeds: branches, subjects, fee_plans
 * 
 * Run with: deno run -A src/db/seed.ts
 */

import { db } from "./index.ts";
import { branches, subjects, feePlans } from "./schema.ts";

async function seed() {
  console.log("🌱 Starting seed...\n");

  // 1. Seed Branches
  console.log("Seeding branches...");
  const branchData = [
    { name: "Kothrud", code: "kothrud", address: "Kothrud, Pune" },
    { name: "Hinjewadi", code: "hinjewadi", address: "Hinjewadi, Pune" },
    { name: "Wakad", code: "wakad", address: "Wakad, Pune" },
  ] as const;

  for (const branch of branchData) {
    await db.insert(branches).values(branch).onConflictDoNothing();
  }
  console.log(`  ✅ ${branchData.length} branches seeded`);

  // 2. Seed Subjects
  console.log("Seeding subjects...");
  const subjectData = [
    { name: "Physics", code: "PHY" },
    { name: "Chemistry", code: "CHE" },
    { name: "Mathematics", code: "MAT" },
    { name: "Biology", code: "BIO" },
    { name: "English", code: "ENG" },
    { name: "Hindi", code: "HIN" },
  ] as const;

  for (const subject of subjectData) {
    await db.insert(subjects).values(subject).onConflictDoNothing();
  }
  console.log(`  ✅ ${subjectData.length} subjects seeded`);

  // 3. Seed Fee Plans
  console.log("Seeding fee plans...");
  const feePlanData = [
    { name: "JEE Monthly", courseType: "JEE" as const, planType: "monthly" as const, amount: 5000, discountPercentage: 0 },
    { name: "NEET Monthly", courseType: "NEET" as const, planType: "monthly" as const, amount: 4500, discountPercentage: 0 },
    { name: "JEE Yearly", courseType: "JEE" as const, planType: "yearly" as const, amount: 54000, discountPercentage: 10 },
    { name: "NEET Yearly", courseType: "NEET" as const, planType: "yearly" as const, amount: 48600, discountPercentage: 10 },
  ];

  for (const plan of feePlanData) {
    await db.insert(feePlans).values(plan).onConflictDoNothing();
  }
  console.log(`  ✅ ${feePlanData.length} fee plans seeded`);

  console.log("\n🎉 Seed complete!");
  Deno.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  Deno.exit(1);
});
