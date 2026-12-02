-- Add pending_email to User for the secure email-change flow.
-- Holds the requested new address until verified; cleared after update.

ALTER TABLE "User" ADD COLUMN "pending_email" TEXT;
