ALTER TABLE "task" ADD CONSTRAINT task_no_self_review
  CHECK ("assigneeId" IS NULL OR "reviewerId" IS NULL OR "assigneeId" <> "reviewerId");

ALTER TABLE "task" ADD CONSTRAINT task_active_needs_owner CHECK (
  "status" IN ('DRAFT','CANCELLED') OR
  ("assigneeId" IS NOT NULL AND "reviewerId" IS NOT NULL
   AND "dueAt" IS NOT NULL AND "originalDueAt" IS NOT NULL));

ALTER TABLE "note" ADD CONSTRAINT note_one_parent
  CHECK (num_nonnulls("clientId","taskId","meetingId") = 1);

ALTER TABLE "document" ADD CONSTRAINT document_has_parent
  CHECK (num_nonnulls("clientId","taskId") >= 1);

ALTER TABLE "proposal_item" ADD CONSTRAINT proposal_item_positive
  CHECK ("quantity" > 0 AND "unitPrice" >= 0);

ALTER TABLE "user" ADD CONSTRAINT user_role_valid
  CHECK ("role" IN ('ceo','manager','team_lead','member'));

CREATE UNIQUE INDEX one_pending_extension
  ON "extension_request" ("taskId") WHERE "status" = 'PENDING';

CREATE INDEX task_lock_scan ON "task" ("dueAt")
  WHERE "status" IN ('ASSIGNED','IN_PROGRESS','CHANGES_REQUESTED');

CREATE FUNCTION block_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;

CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION block_change();
CREATE TRIGGER task_event_append_only BEFORE UPDATE OR DELETE ON "task_event"
  FOR EACH ROW EXECUTE FUNCTION block_change();
