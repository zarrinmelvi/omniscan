-- Add OTP fields for the self-service email-change flow.
-- email_change_code_hash stores a bcrypt hash of the 6-digit code sent to the
-- user's current email. email_change_code_expires_at marks the 10-minute window.
-- Both are cleared once the email is successfully updated.

ALTER TABLE "User" ADD COLUMN "email_change_code_hash"       TEXT;
ALTER TABLE "User" ADD COLUMN "email_change_code_expires_at" TIMESTAMP(3);
