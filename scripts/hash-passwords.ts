import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function hashPasswords() {
  console.log('Hashing passwords for existing users...');
  
  try {
    const users = await prisma.user.findMany({
      where: {
        password: null,
      },
    });
    
    console.log(`Found ${users.length} users without passwords`);
    
    // Default password from env
    const defaultPassword = process.env.SEED_CEO_PASSWORD || "ChangeMe123456!";
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);
    
    for (const user of users) {
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
      
      console.log(`  Updated ${user.email}`);
    }
    
    // Remove clerkId column
    console.log('\nRemoving clerkId column...');
    await prisma.$executeRaw`ALTER TABLE "user" DROP COLUMN IF EXISTS "clerkId"`;
    
    console.log(`\nCompleted! All users now have hashed passwords.`);
    console.log(`Default password: ${defaultPassword}`);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

hashPasswords();
