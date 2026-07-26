import { useEffect, useState } from 'react';
import {
  Settings,
  Plus,
  Pencil,
  Trash2,
  Package,
  AlertTriangle,
  Users,
  Factory,
  Shield,
  Save,
  Bell,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Machine, Product, WasteReason, Technician, UserRole, RolePermissions } from '../lib/supabase';
import { ROLE_LABELS } from '../lib/supabase';
import { Modal, ConfirmModal } from '../components/Modal';
import { LoadingSpinner, EmptyState } from '../components/ui';
import { fetchPermissions, clearPermissionsCache } from '../lib/permissions';
import { useNotifications } from '../lib/notifications';
import type { NotificationType } from '../lib/supabase';

type Tab = 'machines' | 'products' | 'waste' | 'technicians' | 'permissions' | 'notifications';

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('machines');
  const [machines, setMachines] = useState<Machine[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [wasteReasons, setWasteReasons] = useState<WasteReason[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);

  const [editModal, setEditModal] = useState<{ open: boolean; type: string; id: string | null; name: string; extra?: string }>({
    open: false,
    type: '',
    id: null,
    name: '',
  });
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; type: string; id: string } | null>(null);
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);
  const [permSaving, setPermSaving] = useState(false);
  const [permSaved, setPermSaved] = useState(false);

  useEffect(() => {
    loadAll();
    fetchPermissions().then(setPermissions);
  }, []);

  async function loadAll() {
    setLoading(true);
    const [m, p, w, t] = await Promise.all([
      supabase.from('machines').select('*').order('packing_type, sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('waste_reasons').select('*'),
      supabase.from('technicians').select('*'),
    ]);
    setMachines(m.data as Machine[]);
    setProducts(p.data as Product[]);
    setWasteReasons(w.data as WasteReason[]);
    setTechnicians(t.data as Technician[]);
    setLoading(false);
  }

  async function handleSave() {
    const { type, id, name, extra } = editModal;
    if (!name.trim()) return;

    if (type === 'machines') {
      if (id) {
        await supabase.from('machines').update({ name, packing_type: extra as 'old' | 'new' }).eq('id', id);
      } else {
        const maxOrder = Math.max(0, ...machines.filter((m) => m.packing_type === (extra as string)).map((m) => m.sort_order));
        await supabase.from('machines').insert({ name, packing_type: extra as 'old' | 'new', sort_order: maxOrder + 1 });
      }
    } else if (type === 'products') {
      if (id) {
        await supabase.from('products').update({ name }).eq('id', id);
      } else {
        const maxOrder = Math.max(0, ...products.map((p) => p.sort_order));
        await supabase.from('products').insert({ name, sort_order: maxOrder + 1 });
      }
    } else if (type === 'waste') {
      if (id) {
        await supabase.from('waste_reasons').update({ name }).eq('id', id);
      } else {
        await supabase.from('waste_reasons').insert({ name });
      }
    } else if (type === 'technicians') {
      if (id) {
        await supabase.from('technicians').update({ name }).eq('id', id);
      } else {
        await supabase.from('technicians').insert({ name });
      }
    }

    setEditModal({ open: false, type: '', id: null, name: '' });
    loadAll();
  }

  async function handleDelete() {
    if (!deleteModal) return;
    const { type, id } = deleteModal;
    const table = type === 'machines' ? 'machines' : type === 'products' ? 'products' : type === 'waste' ? 'waste_reasons' : 'technicians';
    await supabase.from(table).delete().eq('id', id);
    setDeleteModal(null);
    loadAll();
  }

  const { settings, updateSetting } = useNotifications();

  if (loading) return <LoadingSpinner label="جاري تحميل الإعدادات..." />;

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'machines', label: 'الماكينات', icon: <Factory size={18} /> },
    { id: 'products', label: 'المنتجات', icon: <Package size={18} /> },
    { id: 'waste', label: 'أسباب الهالك', icon: <AlertTriangle size={18} /> },
    { id: 'technicians', label: 'الفنيين', icon: <Users size={18} /> },
    { id: 'permissions', label: 'الصلاحيات', icon: <Shield size={18} /> },
    { id: 'notifications', label: 'الإشعارات', icon: <Bell size={18} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Settings size={24} className="text-slate-600" />
        <h1 className="text-2xl font-bold text-slate-800">الإعدادات</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 font-semibold text-sm transition-all border-b-2 whitespace-nowrap ${
              tab === t.id
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === 'machines' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-700">الماكينات</h2>
            <button
              className="btn-primary"
              onClick={() => setEditModal({ open: true, type: 'machines', id: null, name: '', extra: 'old' })}
            >
              <Plus size={18} />
              إضافة ماكينة
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['old', 'new'] as const).map((pt) => (
              <div key={pt} className="card p-4">
                <h3 className="font-bold text-slate-700 mb-3 pb-2 border-b border-slate-200">
                  {pt === 'old' ? 'التعبئة القديمة' : 'التعبئة الجديدة'}
                </h3>
                {machines.filter((m) => m.packing_type === pt).length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-4">لا توجد ماكينات</p>
                ) : (
                  <div className="space-y-2">
                    {machines.filter((m) => m.packing_type === pt).map((m) => (
                      <div key={m.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2.5">
                        <span className="font-semibold text-slate-700 text-sm">{m.name}</span>
                        <div className="flex gap-1">
                          <button
                            onClick={() => setEditModal({ open: true, type: 'machines', id: m.id, name: m.name, extra: m.packing_type })}
                            className="p-1.5 text-brand-600 hover:bg-brand-50 rounded-lg"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, type: 'machines', id: m.id })}
                            className="p-1.5 text-danger-600 hover:bg-danger-50 rounded-lg"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-700">المنتجات</h2>
            <button
              className="btn-primary"
              onClick={() => setEditModal({ open: true, type: 'products', id: null, name: '' })}
            >
              <Plus size={18} />
              إضافة منتج
            </button>
          </div>
          {products.length === 0 ? (
            <EmptyState icon={<Package size={40} />} title="لا توجد منتجات" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {products.map((p) => (
                <div key={p.id} className="card p-3 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{p.name}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setEditModal({ open: true, type: 'products', id: p.id, name: p.name })}
                      className="p-1.5 text-brand-600 hover:bg-brand-50 rounded-lg"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteModal({ open: true, type: 'products', id: p.id })}
                      className="p-1.5 text-danger-600 hover:bg-danger-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'waste' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-700">أسباب الهالك</h2>
            <button
              className="btn-primary"
              onClick={() => setEditModal({ open: true, type: 'waste', id: null, name: '' })}
            >
              <Plus size={18} />
              إضافة سبب هالك
            </button>
          </div>
          {wasteReasons.length === 0 ? (
            <EmptyState icon={<AlertTriangle size={40} />} title="لا توجد أسباب هالك" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {wasteReasons.map((w) => (
                <div key={w.id} className="card p-3 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{w.name}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setEditModal({ open: true, type: 'waste', id: w.id, name: w.name })}
                      className="p-1.5 text-brand-600 hover:bg-brand-50 rounded-lg"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteModal({ open: true, type: 'waste', id: w.id })}
                      className="p-1.5 text-danger-600 hover:bg-danger-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'technicians' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-700">الفنيين</h2>
            <button
              className="btn-primary"
              onClick={() => setEditModal({ open: true, type: 'technicians', id: null, name: '' })}
            >
              <Plus size={18} />
              إضافة فني
            </button>
          </div>
          {technicians.length === 0 ? (
            <EmptyState icon={<Users size={40} />} title="لا يوجد فنيون" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {technicians.map((t) => (
                <div key={t.id} className="card p-3 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{t.name}</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setEditModal({ open: true, type: 'technicians', id: t.id, name: t.name })}
                      className="p-1.5 text-brand-600 hover:bg-brand-50 rounded-lg"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteModal({ open: true, type: 'technicians', id: t.id })}
                      className="p-1.5 text-danger-600 hover:bg-danger-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={editModal.open}
        onClose={() => setEditModal({ open: false, type: '', id: null, name: '' })}
        title={editModal.id ? 'تعديل' : 'إضافة جديد'}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="label">الاسم</label>
            <input
              className="input"
              value={editModal.name}
              onChange={(e) => setEditModal({ ...editModal, name: e.target.value })}
              autoFocus
            />
          </div>
          {editModal.type === 'machines' && (
            <div>
              <label className="label">نوع التعبئة</label>
              <select
                className="input"
                value={editModal.extra ?? 'old'}
                onChange={(e) => setEditModal({ ...editModal, extra: e.target.value })}
              >
                <option value="old">التعبئة القديمة</option>
                <option value="new">التعبئة الجديدة</option>
              </select>
            </div>
          )}
          <div className="flex gap-3 justify-end">
            <button className="btn-secondary" onClick={() => setEditModal({ open: false, type: '', id: null, name: '' })}>
              إلغاء
            </button>
            <button className="btn-primary" onClick={handleSave}>
              حفظ
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        onConfirm={handleDelete}
        title="تأكيد الحذف"
        message="هل أنت متأكد من الحذف؟"
      />

      {/* Permissions Tab */}
      {tab === 'permissions' && permissions && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield size={24} className="text-slate-600" />
              <div>
                <h2 className="font-bold text-slate-800">إدارة الصلاحيات</h2>
                <p className="text-sm text-slate-500">تحديد الأدوار التي يمكنها تعديل وحذف واعتماد التقارير</p>
              </div>
            </div>
          </div>

          <div className="card p-5">
            {([
              { key: 'can_edit_reports', label: 'تعديل التقارير', desc: 'الأدوار التي يمكنها تعديل التقارير الموجودة' },
              { key: 'can_delete_reports', label: 'حذف التقارير', desc: 'الأدوار التي يمكنها حذف التقارير' },
              { key: 'can_approve_reports', label: 'اعتماد التقارير', desc: 'الأدوار التي يمكنها اعتماد التقارير المعلقة' },
            ] as const).map((perm) => (
              <div key={perm.key} className="mb-5 pb-5 border-b border-slate-100 last:border-0 last:mb-0 last:pb-0">
                <h3 className="font-bold text-slate-700 mb-1">{perm.label}</h3>
                <p className="text-xs text-slate-400 mb-3">{perm.desc}</p>
                <div className="flex flex-wrap gap-2">
                  {(['admin', 'supervisor', 'technician', 'assistant', 'counter'] as UserRole[]).map((role) => {
                    const checked = (permissions[perm.key] as string[]).includes(role);
                    return (
                      <button
                        key={role}
                        onClick={() => {
                          setPermissions((prev) => {
                            if (!prev) return prev;
                            const current = prev[perm.key] as string[];
                            const next = checked
                              ? current.filter((r) => r !== role)
                              : [...current, role];
                            return { ...prev, [perm.key]: next };
                          });
                        }}
                        className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all border-2 ${
                          checked
                            ? 'bg-brand-600 text-white border-brand-600'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-brand-300'
                        }`}
                      >
                        {ROLE_LABELS[role]}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {permSaved && (
              <div className="bg-success-50 border border-success-200 text-success-700 px-3 py-2.5 rounded-lg text-sm mb-3">
                تم حفظ الصلاحيات بنجاح
              </div>
            )}

            <button
              className="btn-primary"
              onClick={async () => {
                if (!permissions) return;
                setPermSaving(true);
                setPermSaved(false);
                await supabase
                  .from('role_permissions')
                  .update({
                    can_edit_reports: permissions.can_edit_reports,
                    can_delete_reports: permissions.can_delete_reports,
                    can_approve_reports: permissions.can_approve_reports,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', permissions.id);
                clearPermissionsCache();
                setPermSaving(false);
                setPermSaved(true);
                setTimeout(() => setPermSaved(false), 3000);
              }}
              disabled={permSaving}
            >
              <Save size={18} />
              {permSaving ? 'جاري الحفظ...' : 'حفظ الصلاحيات'}
            </button>
          </div>
        </div>
      )}
      {/* Notifications Tab */}
      {tab === 'notifications' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Bell size={24} className="text-slate-600" />
            <div>
              <h2 className="font-bold text-slate-800">إدارة الإشعارات</h2>
              <p className="text-sm text-slate-500">تحكم في أنواع الإشعارات التي تصل المستخدمين</p>
            </div>
          </div>
          <div className="card p-5 space-y-4">
            {settings.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">لا توجد إعدادات</p>
            ) : (
              settings.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                  <div>
                    <p className="font-bold text-slate-700 text-sm">{s.label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {s.is_enabled ? 'مفعّل' : 'معطّل'} • {s.target_all ? 'يصل للجميع' : 'يصل للدور المحدد فقط'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => updateSetting(s.type as NotificationType, { target_all: !s.target_all })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-2 transition-all ${
                        s.target_all
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-500 border-slate-200 hover:border-brand-300'
                      }`}
                    >
                      {s.target_all ? 'للجميع' : 'للدور المحدد'}
                    </button>
                    <button
                      onClick={() => updateSetting(s.type as NotificationType, { is_enabled: !s.is_enabled })}
                      className={`relative w-12 h-6 rounded-full transition-colors ${s.is_enabled ? 'bg-success-500' : 'bg-slate-300'}`}
                    >
                      <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${s.is_enabled ? 'left-0.5' : 'right-0.5'}`} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
