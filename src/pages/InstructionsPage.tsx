import { useEffect, useState } from 'react';
import { ClipboardList, Plus, Pencil, Trash2, Save, X, Pin } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Instruction } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { createNotification } from '../lib/notifications';
import { LoadingSpinner, EmptyState, ErrorBanner } from '../components/ui';
import { ConfirmModal } from '../components/Modal';

export function InstructionsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadInstructions();
  }, []);

  async function loadInstructions() {
    setLoading(true);
    const { data, error } = await supabase
      .from('instructions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setInstructions(data as Instruction[]);
    setLoading(false);
  }

  async function handleSaveEdit() {
    if (!editId) return;
    setSaving(true);
    const { error } = await supabase
      .from('instructions')
      .update({ title: editTitle, body: editBody, is_active: editActive, updated_at: new Date().toISOString() })
      .eq('id', editId);
    if (error) setError(error.message);
    else {
      setEditId(null);
      loadInstructions();
    }
    setSaving(false);
  }

  async function handleAdd() {
    if (!newTitle.trim() || !newBody.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from('instructions')
      .insert({ title: newTitle, body: newBody, is_active: true, created_by: user?.id ?? null });
    if (error) setError(error.message);
    else {
      await createNotification({
        type: 'instruction',
        title: 'تعليمة جديدة',
        body: `${user?.full_name ?? 'مدير'} نشر تعليمة: ${newTitle}`,
        actor_id: user?.id ?? null,
        actor_name: user?.full_name ?? null,
      });
      setAddOpen(false);
      setNewTitle('');
      setNewBody('');
      loadInstructions();
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteId) return;
    await supabase.from('instructions').delete().eq('id', deleteId);
    setDeleteId(null);
    loadInstructions();
  }

  if (loading) return <LoadingSpinner label="جاري تحميل التعليمات..." />;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardList size={24} className="text-slate-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-800">التعليمات</h1>
            <p className="text-sm text-slate-500">التعليمات والإعلانات العامة</p>
          </div>
        </div>
        {isAdmin && (
          <button className="btn-primary" onClick={() => setAddOpen(true)}>
            <Plus size={18} />
            إضافة تعليمة
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {instructions.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={48} />}
          title="لا توجد تعليمات"
          subtitle={isAdmin ? "ابدأ بإضافة تعليمة جديدة" : "لم يتم نشر أي تعليمات بعد"}
        />
      ) : (
        <div className="space-y-4">
          {instructions.map((inst) => {
            const isEditing = editId === inst.id;
            return (
              <div
                key={inst.id}
                className={`card p-5 transition-all ${!inst.is_active ? 'opacity-60' : ''}`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      className="input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="عنوان التعليمة"
                    />
                    <textarea
                      className="input min-h-[120px] resize-y"
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      placeholder="نص التعليمة"
                    />
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={editActive}
                        onChange={(e) => setEditActive(e.target.checked)}
                        className="w-4 h-4 accent-brand-600"
                      />
                      نشطة (مرئية للمستخدمين)
                    </label>
                    <div className="flex gap-2">
                      <button className="btn-primary" onClick={handleSaveEdit} disabled={saving}>
                        <Save size={16} />
                        حفظ
                      </button>
                      <button className="btn-secondary" onClick={() => setEditId(null)}>
                        <X size={16} />
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {inst.is_active && <Pin size={16} className="text-brand-500 shrink-0" />}
                        <h3 className="font-bold text-slate-800 text-lg">{inst.title}</h3>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setEditId(inst.id);
                              setEditTitle(inst.title);
                              setEditBody(inst.body);
                              setEditActive(inst.is_active);
                            }}
                            className="btn-ghost p-2"
                            title="تعديل"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => setDeleteId(inst.id)}
                            className="btn-ghost p-2 text-danger-600 hover:bg-danger-50"
                            title="حذف"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">{inst.body}</p>
                    <p className="text-xs text-slate-400 mt-3">
                      {new Date(inst.created_at).toLocaleDateString('ar-EG')}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="card p-6 w-full max-w-lg">
            <h2 className="font-bold text-lg text-slate-800 mb-4">إضافة تعليمة جديدة</h2>
            <div className="space-y-4">
              <div>
                <label className="label">العنوان</label>
                <input
                  className="input"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="عنوان التعليمة"
                  autoFocus
                />
              </div>
              <div>
                <label className="label">النص</label>
                <textarea
                  className="input min-h-[120px] resize-y"
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="نص التعليمة"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button className="btn-secondary" onClick={() => setAddOpen(false)}>إلغاء</button>
                <button className="btn-primary" onClick={handleAdd} disabled={saving}>
                  <Plus size={16} />
                  {saving ? 'جاري الإضافة...' : 'إضافة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="حذف التعليمة"
        message="هل أنت متأكد من حذف هذه التعليمة؟"
      />
    </div>
  );
}
