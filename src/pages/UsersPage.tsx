import { useEffect, useState } from 'react';
import { Users, Pencil, CheckCircle, Plus, Link2, Unlink, UserCheck, UserX, Clock, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { AppUser, UserRole, Technician } from '../lib/supabase';
import { ROLE_LABELS } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Modal } from '../components/Modal';
import { LoadingSpinner, EmptyState } from '../components/ui';
import { createNotification } from '../lib/notifications';

export function UsersPage() {
  const { user: currentUser, refreshUser } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [editUser, setEditUser] = useState<AppUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('technician');
  const [editTechId, setEditTechId] = useState<string>('');
  const [addOpen, setAddOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('technician');
  const [newTechId, setNewTechId] = useState<string>('');

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);
    const [uRes, tRes] = await Promise.all([
      supabase.from('app_users').select('*').order('created_at'),
      supabase.from('technicians').select('*').order('name'),
    ]);
    setUsers(uRes.data as AppUser[]);
    setTechnicians(tRes.data as Technician[]);
    setLoading(false);
  }

  async function handleSave() {
    if (!editUser) return;
    await supabase
      .from('app_users')
      .update({
        full_name: editName,
        role: editRole,
        technician_id: editTechId || null,
      })
      .eq('id', editUser.id);
    setEditUser(null);
    loadUsers();
    if (editUser.id === currentUser?.id) refreshUser();
  }

  async function handleAdd() {
    if (!newEmail.trim() || !newName.trim()) return;
    const { data } = await supabase.from('app_users').insert({
      email: newEmail.toLowerCase().trim(),
      full_name: newName,
      role: newRole,
      technician_id: newTechId || null,
    }).select().single();
    setAddOpen(false);
    setNewEmail('');
    setNewName('');
    setNewRole('technician');
    setNewTechId('');
    loadUsers();
    if (data) {
      await createNotification({
        type: 'user_added',
        title: 'إضافة مستخدم جديد',
        body: `${currentUser?.full_name ?? 'مدير'} أضاف مستخدم: ${newName} (${ROLE_LABELS[newRole]})`,
        target_role: null,
        actor_id: currentUser?.id ?? null,
        actor_name: currentUser?.full_name ?? null,
        resource_id: data.id,
      });
    }
  }

  async function handleApprove(u: AppUser) {
    await supabase.from('app_users').update({ is_approved: true, approved_by: currentUser?.id ?? null, approved_at: new Date().toISOString() }).eq('id', u.id);
    loadUsers();
    await createNotification({
      type: 'user_approved',
      title: 'موافقة على مستخدم',
      body: `${currentUser?.full_name ?? 'مدير'} وافق على حساب ${u.full_name}`,
      target_role: 'admin',
      actor_id: currentUser?.id ?? null,
      actor_name: currentUser?.full_name ?? null,
      resource_id: u.id,
    });
  }

  async function handleReject(u: AppUser) {
    await supabase.from('app_users').delete().eq('id', u.id);
    loadUsers();
  }

  async function handleDelete(u: AppUser) {
    if (!confirm(`هل أنت متأكد من حذف المستخدم "${u.full_name}"؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    await supabase.from('app_users').delete().eq('id', u.id);
    loadUsers();
  }

  async function handleUnlink(u: AppUser) {
    await supabase.from('app_users').update({ technician_id: null }).eq('id', u.id);
    loadUsers();
  }

  if (loading) return <LoadingSpinner label="جاري تحميل المستخدمين..." />;

  const roleColors: Record<UserRole, string> = {
    admin: 'bg-brand-100 text-brand-700',
    supervisor: 'bg-accent-100 text-accent-700',
    technician: 'bg-slate-100 text-slate-600',
    assistant: 'bg-warning-100 text-warning-700',
    counter: 'bg-success-100 text-success-700',
  };

  const allRoles: UserRole[] = ['admin', 'supervisor', 'technician', 'assistant', 'counter'];

  function techName(id: string | null): string | null {
    if (!id) return null;
    return technicians.find((t) => t.id === id)?.name ?? null;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Users size={24} className="text-slate-600" />
          <h1 className="text-2xl font-bold text-slate-800">إدارة المستخدمين</h1>
        </div>
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={18} />
          إضافة مستخدم
        </button>
      </div>

      {users.length === 0 ? (
        <EmptyState icon={<Users size={40} />} title="لا يوجد مستخدمون" />
      ) : (
        <>
        {users.filter((u) => !u.is_approved).length > 0 && (
          <div className="card p-4 border-2 border-warning-200 bg-warning-50">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={20} className="text-warning-600" />
              <h3 className="font-bold text-slate-800">طلبات تسجيل بانتظار الموافقة</h3>
              <span className="badge bg-warning-100 text-warning-700">{users.filter((u) => !u.is_approved).length}</span>
            </div>
            <div className="space-y-2">
              {users.filter((u) => !u.is_approved).map((u) => (
                <div key={u.id} className="flex items-center gap-3 bg-white rounded-lg p-3">
                  <div className="w-10 h-10 rounded-full bg-warning-100 text-warning-600 flex items-center justify-center font-bold shrink-0">
                    {u.full_name?.charAt(0) ?? '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 truncate">{u.full_name}</p>
                    <p className="text-xs text-slate-400 truncate" dir="ltr">{u.email}</p>
                  </div>
                  <button onClick={() => handleApprove(u)} className="btn-secondary text-success-600 hover:bg-success-50 text-sm">
                    <UserCheck size={16} /> موافقة
                  </button>
                  <button onClick={() => handleReject(u)} className="btn-ghost text-danger-600 hover:bg-danger-50 p-2" title="حذف الطلب">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u) => {
            const linkedTech = techName(u.technician_id);
            return (
              <div key={u.id} className="card p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-11 h-11 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center font-bold text-lg shrink-0">
                    {u.full_name?.charAt(0) ?? '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-800 truncate">{u.full_name || 'بدون اسم'}</p>
                    <p className="text-xs text-slate-400 truncate" dir="ltr">{u.email}</p>
                  </div>
                  {u.id === currentUser?.id && (
                    <CheckCircle size={18} className="text-success-500 shrink-0" />
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${roleColors[u.role]}`}>{ROLE_LABELS[u.role]}</span>
                    {linkedTech && (
                      <span className="flex items-center gap-1 text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded-lg">
                        <Link2 size={12} />
                        {linkedTech}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditUser(u);
                        setEditName(u.full_name);
                        setEditRole(u.role);
                        setEditTechId(u.technician_id ?? '');
                      }}
                      className="btn-secondary flex-1"
                    >
                      <Pencil size={16} />
                      تعديل
                    </button>
                    {linkedTech && (
                      <button
                        onClick={() => handleUnlink(u)}
                        className="btn-ghost p-2 text-slate-400 hover:text-danger-600"
                        title="إلغاء الربط بالفني"
                      >
                        <Unlink size={16} />
                      </button>
                    )}
                    {u.id !== currentUser?.id && (
                      <button
                        onClick={() => handleDelete(u)}
                        className="btn-ghost p-2 text-slate-400 hover:text-danger-600 hover:bg-danger-50"
                        title="حذف المستخدم"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}

      {/* Edit Modal */}
      <Modal
        open={!!editUser}
        onClose={() => setEditUser(null)}
        title="تعديل المستخدم"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">الاسم الكامل</label>
            <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
          </div>
          <div>
            <label className="label">المسمى الوظيفي</label>
            <select className="input" value={editRole} onChange={(e) => setEditRole(e.target.value as UserRole)}>
              {allRoles.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">ربط بفني (اختياري)</label>
            <select className="input" value={editTechId} onChange={(e) => setEditTechId(e.target.value)}>
              <option value="">بدون ربط</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <p className="text-xs text-slate-400 mt-1">يربط حساب المستخدم باسم فني في التقارير</p>
          </div>
          <div className="flex gap-3 justify-end">
            <button className="btn-secondary" onClick={() => setEditUser(null)}>إلغاء</button>
            <button className="btn-primary" onClick={handleSave}>حفظ</button>
          </div>
        </div>
      </Modal>

      {/* Add Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="إضافة مستخدم جديد"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">البريد الإلكتروني</label>
            <input className="input" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} dir="ltr" placeholder="example@factory.com" />
          </div>
          <div>
            <label className="label">الاسم الكامل</label>
            <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="أدخل الاسم" />
          </div>
          <div>
            <label className="label">المسمى الوظيفي</label>
            <select className="input" value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
              {allRoles.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">ربط بفني (اختياري)</label>
            <select className="input" value={newTechId} onChange={(e) => setNewTechId(e.target.value)}>
              <option value="">بدون ربط</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 justify-end">
            <button className="btn-secondary" onClick={() => setAddOpen(false)}>إلغاء</button>
            <button className="btn-primary" onClick={handleAdd}>إضافة</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
