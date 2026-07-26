/*
# Fix approved_by / created_by FK constraints

## Problem
The reports table has FK constraints on approved_by and created_by referencing
auth.users(id), but the app uses the app_users table (not Supabase Auth).
Setting approved_by to an app_users.id fails the FK constraint, blocking approval.

## Fix
Drop the auth.users FKs and re-create them referencing app_users(id).
*/

ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_approved_by_fkey;
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_created_by_fkey;

ALTER TABLE reports ADD CONSTRAINT reports_approved_by_fkey
  FOREIGN KEY (approved_by) REFERENCES app_users(id) ON DELETE SET NULL;
ALTER TABLE reports ADD CONSTRAINT reports_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES app_users(id) ON DELETE SET NULL;
