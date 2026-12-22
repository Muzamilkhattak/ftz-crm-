-- Safe additive table for 1-to-1 Team Chat
CREATE TABLE IF NOT EXISTS "direct_message" (
  "id" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "recipientId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "readAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "direct_message_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "direct_message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "direct_message_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "direct_message_senderId_recipientId_createdAt_idx"
  ON "direct_message"("senderId", "recipientId", "createdAt");

CREATE INDEX IF NOT EXISTS "direct_message_recipientId_readAt_idx"
  ON "direct_message"("recipientId", "readAt");
