import { useState } from 'react';
import { Bell, CheckCheck, Filter, Trash2 } from 'lucide-react';
import { useNotifications } from '../lib/notifications';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { ROLE_LABELS } from '../lib/supabase';
import type { NotificationType } from '../lib/supabase';
import { LoadingSpinner, EmptyState } from '../components/ui';

const TYPE_LABELS: Record<NotificationType, string> = {
  signup: 'تسجيل مستخدم',
  report_new: 'تقرير جديد',
  report_edit: 'تعديل تقرير',
  report_pending: 'بانتظار الاعتماد',
  report_approved: 'اعتماد تقرير',
  report_deleted: 'حذف تقرير',
  instruction: 'تعليمات',
  user_approved: 'موافقة على مستخدم',
  user_added: 'إضافة مستخدم',
};

const TYPE_COLORS: Record<NotificationType, string> = {
  signup: 'bg-accent-100 text-accent-700',
  report_new: 'bg-brand-100 text-brand-700',
  report_edit: 'bg-slate-100 text-slate-600',
  report_pending: 'bg-warning-100 text-warning-700',
  report_approved: 'bg-success-100 text-success-700',
  report_deleted: 'bg-danger-100 text-danger-700',
  instruction: 'bg-accent-100 text-accent-700',
  user_approved: 'bg-success-100 text-success-700',
  user_added: 'bg-brand-100 text-brand-700',
};

export function NotificationsPage() {
  const { user } = useAuth();
  const { notifications, visibleNotifications, unreadCount, markAsRead, markAllAsRead, refresh } = useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeletingId(id);
    await supabase.from('notifications').delete().eq('id', id);
    setDeletingId(null);
    refresh();
  }

  async function handleClearAll() {
    if (!confirm('هل أنت متأكد من حذف كل الإشعارات؟')) return;
    const ids = visibleNotifications.map((n) => n.id);
    if (ids.length === 0) return;
    await supabase.from('notifications').delete().in('id', ids);
    refresh();
  }

  const filtered = filter === 'unread' ? visibleNotifications.filter((n) => !n.is_read) : visibleNotifications;

  if (!notifications.length) return <LoadingSpinner label="جاري تحميل الإشعارات..." />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Bell size={24} className="text-slate-600" />
          <h1 className="text-2xl font-bold text-slate-800">الإشعارات</h1>
          {unreadCount > 0 && (
            <span className="badge bg-danger-100 text-danger-700">{unreadCount} غير مقروء</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 rounded-lg p-1">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${filter === 'all' ? 'bg-white text-slate-800 shadow' : 'text-slate-500'}`}
            >
              الكل
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${filter === 'unread' ? 'bg-white text-slate-800 shadow' : 'text-slate-500'}`}
            >
              غير المقروءة
            </button>
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllAsRead} className="btn-secondary text-sm">
              <CheckCheck size={16} />
              تعليم الكل كمقروء
            </button>
          )}
          {visibleNotifications.length > 0 && (
            <button onClick={handleClearAll} className="btn-ghost text-danger-600 hover:bg-danger-50 text-sm" title="حذف الكل">
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Bell size={40} />} title={filter === 'unread' ? 'لا توجد إشعارات غير مقروءة' : 'لا توجد إشعارات'} />
      ) : (
        <div className="space-y-2">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`card p-4 flex gap-3 transition-all ${!n.is_read ? 'border-r-4 border-r-brand-500 bg-brand-50/30' : ''}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${TYPE_COLORS[n.type] ?? 'bg-slate-100 text-slate-600'}`}>
                <Bell size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <p className="font-bold text-slate-800 text-sm">{n.title}</p>
                  <span className={`badge text-[10px] ${TYPE_COLORS[n.type] ?? 'bg-slate-100 text-slate-600'}`}>
                    {TYPE_LABELS[n.type] ?? n.type}
                  </span>
                  {n.target_role && (
                    <span className="badge text-[10px] bg-slate-100 text-slate-500">
                      {ROLE_LABELS[n.target_role as keyof typeof ROLE_LABELS] ?? n.target_role}
                    </span>
                  )}
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand-500" />}
                </div>
                <p className="text-sm text-slate-600 mb-1.5">{n.body}</p>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="text-[11px] text-slate-400">
                    {new Date(n.created_at).toLocaleString('ar-EG')}
                    {n.actor_name && <span className="mr-2">• بواسطة {n.actor_name}</span>}
                  </p>
                  <div className="flex items-center gap-1">
                    {!n.is_read && (
                      <button onClick={() => markAsRead(n.id)} className="text-xs text-brand-600 hover:text-brand-700 font-semibold px-2 py-1 rounded hover:bg-brand-50">
                        تعليم كمقروء
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(n.id)}
                      disabled={deletingId === n.id}
                      className="text-xs text-danger-500 hover:text-danger-700 font-semibold px-2 py-1 rounded hover:bg-danger-50 disabled:opacity-50"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {user && visibleNotifications.length > 0 && (
        <p className="text-center text-xs text-slate-400">
          عرض {filtered.length} من {visibleNotifications.length} إشعار
        </p>
      )}
    </div>
  );
}
