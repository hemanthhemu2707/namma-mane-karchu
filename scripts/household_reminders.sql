-- Additive, re-runnable migration on the existing device subscriptions.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE expance.tbl_push_subscriptions
  ADD COLUMN IF NOT EXISTS reminder_preferences jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS reminder_slots jsonb NOT NULL DEFAULT '{}';
COMMIT;
