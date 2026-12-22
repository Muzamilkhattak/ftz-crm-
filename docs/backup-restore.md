# PostgreSQL Backup & Restore Verification (Step 5.4)

Per `docs/02-TRD.md`, Coolify runs daily encrypted `pg_dump` backups to a separate R2 bucket (30 days retention).

## Clean Restore Procedure

```bash
# 1. Start a clean PostgreSQL 18 instance (do NOT target production)
createdb crm_restore_test

# 2. Restore the latest dump from R2 into the clean database
pg_restore --clean --if-exists --no-owner -d "$RESTORE_DATABASE_URL" latest.dump

# 3. Verify migrations and run the test suite against the restored DB
DATABASE_URL="$RESTORE_DATABASE_URL" npx prisma migrate deploy
DATABASE_URL="$RESTORE_DATABASE_URL" npm test
```
