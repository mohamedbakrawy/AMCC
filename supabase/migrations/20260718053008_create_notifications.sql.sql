/*
# Create notifications table

1. New Tables
- `notifications`
  - `id` (uuid, primary key)
  - `type` (text: 'signup' | 'report_new' | 'report_edit' | 'instruction')
  - `title` (text)
  - `body` (text)
  - `target_role` (text: role that should see it, null = all)
  - `is_read` (boolean default false)
  - `actor_id` (uuid, who triggered it, nullable)
  - `actor_name` (text, cached name)
  - `resource_id` (uuid, optional related resource)
  - `created_at` (timestamptz)
2. Security
- Enable RLS
- All authenticated users can read notifications (shared feed)
- All authenticated users can update is_read on any notification (mark as read)
- All authenticated users can insert (so signup from anon works, use anon+authenticated)
*/

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  target_role text,
  is_read boolean NOT NULL DEFAULT false,
  actor_id uuid,
  actor_name text,
  resource_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_select_all" ON notifications;
CREATE POLICY "notif_select_all" ON notifications FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "notif_insert_all" ON notifications;
CREATE POLICY "notif_insert_all" ON notifications FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "notif_update_all" ON notifications;
CREATE POLICY "notif_update_all" ON notifications FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "notif_delete_all" ON notifications;
CREATE POLICY "notif_delete_all" ON notifications FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications (is_read);
