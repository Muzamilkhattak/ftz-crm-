import { db } from "../server/db";

export async function runCleanupJob(now: Date = new Date()): Promise<{
  sessionsDeleted: number;
  verificationsDeleted: number;
}> {
  // Since we migrated to Clerk, we no longer manage sessions and verifications
  // Clerk handles session management automatically
  return {
    sessionsDeleted: 0,
    verificationsDeleted: 0,
  };
}
