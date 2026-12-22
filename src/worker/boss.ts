import PgBoss from "pg-boss";

let bossInstance: PgBoss | null = null;

export function getBoss(): PgBoss {
  if (!bossInstance) {
    bossInstance = new PgBoss({
      connectionString: process.env.DATABASE_URL!,
      schema: "pgboss",
    });
  }
  return bossInstance;
}
