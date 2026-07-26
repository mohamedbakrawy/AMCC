CREATE TABLE IF NOT EXISTS notification_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL UNIQUE,
  label text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  target_all boolean NOT NULL DEFAULT true,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_settings_select" ON notification_settings;
CREATE POLICY "notif_settings_select" ON notification_settings FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "notif_settings_update" ON notification_settings;
CREATE POLICY "notif_settings_update" ON notification_settings FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "notif_settings_insert" ON notification_settings;
CREATE POLICY "notif_settings_insert" ON notification_settings FOR INSERT
  TO authenticated WITH CHECK (true);

INSERT INTO notification_settings (type, label, is_enabled, target_all) VALUES
  ('signup', 'تسجيل مستخدم جديد', true, true),
  ('report_new', 'إنشاء تقرير جديد', true, true),
  ('report_edit', 'تعديل تقرير', true, true),
  ('instruction', 'إضافة تعليمات', true, true)
ON CONFLICT (type) DO NOTHING;
