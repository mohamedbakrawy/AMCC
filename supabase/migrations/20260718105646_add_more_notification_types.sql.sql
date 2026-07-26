INSERT INTO notification_settings (type, label, is_enabled, target_all) VALUES
  ('report_pending', 'تقرير بانتظار الاعتماد', true, false),
  ('report_approved', 'اعتماد تقرير', true, false),
  ('report_deleted', 'حذف تقرير', true, false),
  ('user_approved', 'موافقة على مستخدم', true, false),
  ('user_added', 'إضافة مستخدم جديد', true, true)
ON CONFLICT (type) DO NOTHING;
