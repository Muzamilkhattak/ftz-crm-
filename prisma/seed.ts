import "dotenv/config";
import { getEnv } from "../src/lib/env";
import { db } from "../src/server/db";

const DEFAULT_DEPARTMENTS = [
  "Web Development",
  "Graphic Design",
  "Video Editing",
  "Videography",
  "Social Media Management",
];

async function main() {
  const env = getEnv();

  for (const name of DEFAULT_DEPARTMENTS) {
    await db.team.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const existing = await db.user.findUnique({
    where: { email: env.SEED_CEO_EMAIL },
  });

  if (existing) {
    console.log(`CEO user already exists: ${env.SEED_CEO_EMAIL}`);
    return;
  }

  // With Clerk, users are created through Clerk's dashboard/API
  // We'll create a placeholder user in our database
  // The actual Clerk user needs to be created separately
  await db.user.create({
    data: {
      name: env.SEED_CEO_NAME,
      email: env.SEED_CEO_EMAIL,
      role: "ceo",
      clerkId: `seed_${env.SEED_CEO_EMAIL.replace(/[@.]/g, '_')}`,
    },
  });

  console.log(`Seeded CEO user in database: ${env.SEED_CEO_EMAIL}`);
  console.log(`NOTE: You need to create this user in Clerk dashboard separately`);
  console.log(`      The clerkId will need to be updated with the actual Clerk user ID`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
