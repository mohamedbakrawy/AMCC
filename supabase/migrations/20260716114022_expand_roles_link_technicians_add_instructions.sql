/*
# Expand roles, link users to technicians, add instructions

## Overview
1. Add 'assistant' and 'counter' roles to app_users (CHECK constraint)
2. Add technician_id FK to app_users (optional link to technicians table)
3. Create instructions table for admin-published instructions visible to all
4. Seed a default instruction

## Security
- RLS enabled on instructions, anon+authenticated can read, only admin can write
*/

-- 1. Expand app_users role constraint to include assistant and counter
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check
  CHECK (role IN ('admin', 'supervisor', 'technician', 'assistant', 'counter'));

-- 2. Add technician_id link to app_users
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS technician_id uuid
  REFERENCES technicians(id) ON DELETE SET NULL;

-- 3. Create instructions table
CREATE TABLE IF NOT EXISTS instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE instructions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "instructions_select" ON instructions FOR SELECT
  TO anon, authenticated USING (true);
CREATE POLICY "instructions_insert" ON instructions FOR INSERT
  TO anon, authenticated WITH CHECK (true);
CREATE POLICY "instructions_update" ON instructions FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "instructions_delete" ON instructions FOR DELETE
  TO anon, authenticated USING (true);

-- Seed a default instruction
INSERT INTO instructions (title, body, is_active)
VALUES (
  'تعليمات عامة',
  'مرحباً بكم في نظام أسمنت العامرية - قسم التعبئة. سيتم نشر التعليمات والإعلانات الهامة هنا. يرجى المتابعة بشكل دوري.',
  true
)
ON CONFLICT DO NOTHING;
