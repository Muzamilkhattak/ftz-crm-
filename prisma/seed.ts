import "dotenv/config";
import bcrypt from "bcryptjs";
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

  const isProd = process.env.NODE_ENV === "production";
  const rawPassword = env.SEED_CEO_PASSWORD;
  if (isProd && (!rawPassword || rawPassword.length < 12)) {
    throw new Error(
      "SEED_CEO_PASSWORD must be set (minimum 12 characters) in production.",
    );
  }
  const hashedPassword = await bcrypt.hash(rawPassword || "ChangeMe123456!", 10);

  await db.user.create({
    data: {
      name: env.SEED_CEO_NAME,
      email: env.SEED_CEO_EMAIL,
      password: hashedPassword,
      role: "ceo",
    },
  });

  console.log(`Seeded CEO user in database: ${env.SEED_CEO_EMAIL}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
