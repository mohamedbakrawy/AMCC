ALTER TABLE app_users ADD COLUMN IF NOT EXISTS is_approved boolean NOT NULL DEFAULT true;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS approved_by uuid;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS approved_at timestamptz;

-- Existing users are already approved
UPDATE app_users SET is_approved = true WHERE is_approved IS NULL;
