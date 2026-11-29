-- Apply once to an existing database. Resolve duplicate case-insensitive
-- email addresses before creating the unique index.
ALTER TABLE expance.tbl_email_otp
  ALTER COLUMN otp TYPE VARCHAR(100),
  ALTER COLUMN email TYPE VARCHAR(255),
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS attempt_count INT NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_email_lower_unique
  ON expance.tbluser (LOWER(us_email_add));
