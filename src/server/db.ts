import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { recordOperation } from "./live-version";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter }).$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          const result = await query(args);
          recordOperation(operation, result);
          return result;
        },
      },
    },
  }) as unknown as PrismaClient;
}

function getOrCreatePrismaClient(): PrismaClient {
  const cached = globalForPrisma.prisma;
  // Recreate cached client in dev if schema was regenerated with new models
  if (
    cached &&
    "announcement" in cached &&
    "leaveRequest" in cached &&
    "officeNetworkConfig" in cached
  ) {
    return cached;
  }
  return createPrismaClient();
}

export const db = getOrCreatePrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
