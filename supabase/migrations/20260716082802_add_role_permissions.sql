/*
# Add configurable role permissions

## Overview
Creates a singleton `role_permissions` table so the admin can configure which roles
can edit and delete reports. This replaces the hard-coded role checks.

## New Tables
- `role_permissions`: id (singleton), can_edit_reports, can_delete_reports (arrays of roles)

## Security
- RLS enabled, anon+authenticated full CRUD (app-level enforcement)
*/

CREATE TABLE IF NOT EXISTS role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  can_edit_reports text[] NOT NULL DEFAULT ARRAY['technician', 'supervisor', 'admin'],
  can_delete_reports text[] NOT NULL DEFAULT ARRAY['admin'],
  can_approve_reports text[] NOT NULL DEFAULT ARRAY['supervisor', 'admin'],
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "role_permissions_select" ON role_permissions FOR SELECT
  TO anon, authenticated USING (true);
CREATE POLICY "role_permissions_insert" ON role_permissions FOR INSERT
  TO anon, authenticated WITH CHECK (true);
CREATE POLICY "role_permissions_update" ON role_permissions FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "role_permissions_delete" ON role_permissions FOR DELETE
  TO anon, authenticated USING (true);

-- Seed singleton row
INSERT INTO role_permissions (id, can_edit_reports, can_delete_reports, can_approve_reports)
VALUES (gen_random_uuid(), ARRAY['technician', 'supervisor', 'admin'], ARRAY['admin'], ARRAY['supervisor', 'admin'])
ON CONFLICT DO NOTHING;
