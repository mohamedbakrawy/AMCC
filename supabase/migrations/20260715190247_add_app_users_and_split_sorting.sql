/*
# Add app_users table and split sorting columns

## Overview
1. Creates `app_users` table for email+name login (no password).
   Admin assigns roles (admin/supervisor/technician).
2. Splits `report_sorting` into separate old/new packing sorting columns.

## New Tables
- `app_users`: id, email (unique), full_name, role, created_at

## Modified Tables
- `report_sorting`: adds old_lanes, old_amber, old_sorted_by, new_lanes, new_amber, new_sorted_by columns

## Security
- RLS enabled on app_users, anon+authenticated full CRUD
*/

-- ============================================
-- app_users table
-- ============================================
CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'technician' CHECK (role IN ('technician', 'supervisor', 'admin')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_users_select" ON app_users;
CREATE POLICY "app_users_select" ON app_users FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "app_users_insert" ON app_users;
CREATE POLICY "app_users_insert" ON app_users FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "app_users_update" ON app_users;
CREATE POLICY "app_users_update" ON app_users FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "app_users_delete" ON app_users;
CREATE POLICY "app_users_delete" ON app_users FOR DELETE
  TO anon, authenticated USING (true);

-- Seed a default admin
INSERT INTO app_users (email, full_name, role)
VALUES ('admin@factory.com', 'مدير النظام', 'admin')
ON CONFLICT (email) DO NOTHING;

-- ============================================
-- report_sorting: add split columns
-- ============================================
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS old_lanes_bags int NOT NULL DEFAULT 0;
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS old_amber_bags int NOT NULL DEFAULT 0;
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS old_sorted_by text NOT NULL DEFAULT '';
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS new_lanes_bags int NOT NULL DEFAULT 0;
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS new_amber_bags int NOT NULL DEFAULT 0;
ALTER TABLE report_sorting ADD COLUMN IF NOT EXISTS new_sorted_by text NOT NULL DEFAULT '';
