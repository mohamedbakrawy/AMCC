import { useState } from 'react';
import { User, Mail, LogOut, Save, CheckCircle, Shield } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';
import { supabase } from '../lib/supabase';
import { ROLE_LABELS } from '../lib/supabase';
import type { UserRole } from '../lib/supabase';

const roleColors: Record<UserRole, string> = {
  admin: 'bg-brand-100 text-brand-700',
  supervisor: 'bg-accent-100 text-accent-700',
  technician: 'bg-slate-100 text-slate-600',
  assistant: 'bg-warning-100 text-warning-700',
  counter: 'bg-success-100 text-success-700',
};

export function AccountPage() {
  const { user, signOut, refreshUser } = useAuth();
  const { navigate } = useRouter();
  const [editName, setEditName] = useState(user?.full_name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function handleSaveProfile() {
    if (!user) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    const { error } = await supabase
      .from('app_users')
      .update({ full_name: editName })
      .eq('id', user.id);
    if (error) {
      setError(error.message);
    } else {
      setSaved(true);
      await refreshUser();
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  }

  function handleSignOut() {
    signOut();
    navigate('/login');
  }

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <User size={24} className="text-slate-600" />
        <h1 className="text-2xl font-bold text-slate-800">حسابي</h1>
      </div>

      {/* Profile Card */}
      <div className="card p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center font-bold text-2xl shrink-0">
            {user.full_name?.charAt(0) ?? '?'}
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-lg text-slate-800 truncate">{user.full_name || 'مستخدم'}</h2>
            <p className="text-sm text-slate-400 truncate" dir="ltr">{user.email}</p>
            <span className={`badge mt-1 ${roleColors[user.role]}`}>{ROLE_LABELS[user.role]}</span>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label">الاسم الكامل</label>
            <div className="relative">
              <User size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input pr-10"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="الاسم الكامل"
              />
            </div>
          </div>

          <div>
            <label className="label">البريد الإلكتروني</label>
            <div className="relative">
              <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input pr-10 bg-slate-50"
                value={user.email}
                disabled
                dir="ltr"
              />
            </div>
            <p className="text-xs text-slate-400 mt-1">لا يمكن تغيير البريد الإلكتروني</p>
          </div>

          <div>
            <label className="label">الصلاحية</label>
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-slate-400" />
              <span className={`badge ${roleColors[user.role]}`}>{ROLE_LABELS[user.role]}</span>
              <p className="text-xs text-slate-400">يتم تغيير الصلاحية بواسطة مدير النظام</p>
            </div>
          </div>

          {error && (
            <div className="bg-danger-50 border border-danger-200 text-danger-700 px-3 py-2.5 rounded-lg text-sm">
              {error}
            </div>
          )}

          {saved && (
            <div className="flex items-center gap-2 bg-success-50 border border-success-200 text-success-700 px-3 py-2.5 rounded-lg text-sm">
              <CheckCircle size={16} />
              تم حفظ التغييرات بنجاح
            </div>
          )}

          <button className="btn-primary" onClick={handleSaveProfile} disabled={saving}>
            <Save size={18} />
            {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </button>
        </div>
      </div>

      {/* Logout Card */}
      <div className="card p-6">
        <h3 className="font-bold text-slate-700 mb-2">تسجيل الخروج</h3>
        <p className="text-sm text-slate-500 mb-4">سيتم تسجيل خروجك من الحساب والعودة لصفحة تسجيل الدخول.</p>
        <button className="btn-secondary text-danger-600 border-danger-200 hover:bg-danger-50" onClick={handleSignOut}>
          <LogOut size={18} />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}
