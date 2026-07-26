import { useEffect, useState } from 'react';
import { ListChecks, Plus, Eye, Pencil, Trash2, Calendar, Filter, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Report, Shift, Period } from '../lib/supabase';
import { SHIFT_LABELS, PERIOD_LABELS } from '../lib/supabase';
import { Link, useRouter } from '../lib/router';
import { LoadingSpinner, EmptyState, StatusBadge } from '../components/ui';
import { ConfirmModal } from '../components/Modal';
import { useAuth } from '../lib/auth';
import { fetchPermissions, canEdit, canDelete, canApprove } from '../lib/permissions';
import type { RolePermissions } from '../lib/supabase';

interface ReportRow extends Report {
  old_tech_name: string | null;
  new_tech_name: string | null;
  total_tons: number;
  total_waste_bags: number;
  waste_rate: number;
}

export function ReportsListPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filterShift, setFilterShift] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPeriod, setFilterPeriod] = useState<string>('all');
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);

  const userRole = user?.role ?? 'technician';
  const canEditReports = permissions ? canEdit(permissions, userRole) : false;
  const canDeleteReports = permissions ? canDelete(permissions, userRole) : false;
  const canApproveReports = permissions ? canApprove(permissions, userRole) : false;

  useEffect(() => {
    loadReports();
    fetchPermissions().then(setPermissions);
  }, []);

  async function loadReports() {
    setLoading(true);
    const { data, error } = await supabase
      .from('reports')
      .select(`
        *,
        old_tech:technicians!old_packing_technician_id(name),
        new_tech:technicians!new_packing_technician_id(name)
      `)
      .order('report_date', { ascending: false })
      .order('shift', { ascending: false });

    if (error) {
      setLoading(false);
      return;
    }

    const reportIds = (data ?? []).map((r) => r.id);
    let reportProducts: any[] = [];
    let wasteData: any[] = [];

    if (reportIds.length > 0) {
      const [rpRes] = await Promise.all([
        supabase.from('report_products').select('id, report_id, production_tons').in('report_id', reportIds),
      ]);
      reportProducts = rpRes.data ?? [];
      const rpIds = reportProducts.map((rp) => rp.id);
      if (rpIds.length > 0) {
        const { data: wd } = await supabase.from('report_waste').select('report_product_id, bags_count').in('report_product_id', rpIds);
        wasteData = wd ?? [];
      }
    }

    const rows: ReportRow[] = (data ?? []).map((r) => {
      const rps = reportProducts.filter((rp) => rp.report_id === r.id);
      const totalTons = rps.reduce((s: number, rp: any) => s + Number(rp.production_tons), 0);
      const totalBags = totalTons * 20;
      const rpIds = rps.map((rp) => rp.id);
      const totalWasteBags = wasteData
        .filter((w) => rpIds.includes(w.report_product_id))
        .reduce((s: number, w: any) => s + w.bags_count, 0);
      return {
        ...r,
        old_tech_name: (r as any).old_tech?.name ?? null,
        new_tech_name: (r as any).new_tech?.name ?? null,
        total_tons: totalTons,
        total_waste_bags: totalWasteBags,
        waste_rate: totalBags > 0 ? totalWasteBags / totalBags : 0,
      };
    });

    setReports(rows);
    setLoading(false);
  }

  async function handleDelete() {
    if (!deleteId) return;
    await supabase.from('reports').delete().eq('id', deleteId);
    setReports((prev) => prev.filter((r) => r.id !== deleteId));
    setDeleteId(null);
  }

  async function handleApprove(reportId: string) {
    const { error } = await supabase
      .from('reports')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: user?.id ?? null,
      })
      .eq('id', reportId);
    if (error) {
      alert('فشل الاعتماد: ' + error.message);
      return;
    }
    loadReports();
  }

  const filtered = reports.filter((r) => {
    if (filterShift !== 'all' && r.shift !== filterShift) return false;
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (filterPeriod !== 'all' && r.period !== filterPeriod) return false;
    if (filterDateFrom && r.report_date < filterDateFrom) return false;
    if (filterDateTo && r.report_date > filterDateTo) return false;
    return true;
  });

  function clearFilters() {
    setFilterShift('all');
    setFilterStatus('all');
    setFilterPeriod('all');
    setFilterDateFrom('');
    setFilterDateTo('');
  }

  const hasActiveFilters = filterShift !== 'all' || filterStatus !== 'all' || filterPeriod !== 'all' || filterDateFrom || filterDateTo;

  if (loading) return <LoadingSpinner label="جاري تحميل التقارير..." />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-800">التقارير</h1>
        <Link to="/reports/new" className="btn-primary">
          <Plus size={18} />
          تقرير جديد
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3 text-slate-600">
          <Filter size={18} />
          <span className="font-semibold text-sm">تصفية وبحث</span>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="text-xs text-brand-600 hover:text-brand-700 mr-auto">
              مسح التصفية
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <select className="input" value={filterShift} onChange={(e) => setFilterShift(e.target.value)}>
            <option value="all">كل الورديات</option>
            {(['A', 'B', 'C', 'D'] as Shift[]).map((s) => (
              <option key={s} value={s}>{SHIFT_LABELS[s]}</option>
            ))}
          </select>
          <select className="input" value={filterPeriod} onChange={(e) => setFilterPeriod(e.target.value)}>
            <option value="all">كل الفترات</option>
            {(['morning', 'evening', 'night'] as Period[]).map((p) => (
              <option key={p} value={p}>{PERIOD_LABELS[p]}</option>
            ))}
          </select>
          <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">كل الحالات</option>
            <option value="draft">مسودة</option>
            <option value="pending">بانتظار الاعتماد</option>
            <option value="approved">معتمد</option>
          </select>
          <div>
            <input type="date" className="input" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} dir="ltr" placeholder="من تاريخ" />
          </div>
          <div>
            <input type="date" className="input" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} dir="ltr" placeholder="إلى تاريخ" />
          </div>
        </div>
        {hasActiveFilters && (
          <p className="text-xs text-slate-500 mt-2">
            عرض {filtered.length} من {reports.length} تقرير
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={48} />}
          title="لا توجد تقارير"
          subtitle={hasActiveFilters ? "لا توجد نتائج مطابقة للتصفية" : "ابدأ بإنشاء تقرير وردية جديد"}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div key={r.id} className="card p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-brand-100 text-brand-600 flex items-center justify-center shrink-0">
                    <Calendar size={22} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-800">{r.report_date}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-sm text-slate-600 font-semibold">{SHIFT_LABELS[r.shift]}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-sm text-slate-600">{PERIOD_LABELS[r.period]}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex gap-3 flex-wrap">
                      <span>الإنتاج: {r.total_tons.toLocaleString('ar-EG')} طن</span>
                      <span>الهالك: {r.total_waste_bags.toLocaleString('ar-EG')} شكارة</span>
                      <span>المعدل: {r.waste_rate.toFixed(3)}</span>
                      {r.old_tech_name && <span>فني قديم: {r.old_tech_name}</span>}
                      {r.new_tech_name && <span>فني جديد: {r.new_tech_name}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate(`/reports/${r.id}`)}
                    className="btn-ghost p-2"
                    title="عرض"
                  >
                    <Eye size={18} />
                  </button>
                  {r.status === 'pending' && canApproveReports && (
                    <button
                      onClick={() => handleApprove(r.id)}
                      className="btn-success"
                      title="اعتماد"
                    >
                      اعتماد
                    </button>
                  )}
                  {r.status === 'pending' && !canApproveReports && (
                    <span className="flex items-center gap-1 text-xs text-slate-400 px-2" title="الاعتماد متاح للأدوار المحددة في الإعدادات فقط">
                      <Lock size={14} />
                      بانتظار الاعتماد
                    </span>
                  )}
                  {canEditReports ? (
                    <button
                      onClick={() => navigate(`/reports/${r.id}/edit`)}
                      className="btn-ghost p-2"
                      title="تعديل"
                    >
                      <Pencil size={18} />
                    </button>
                  ) : (
                    <button
                      className="btn-ghost p-2 text-slate-300 cursor-not-allowed"
                      title="التعديل متاح للأدوار المحددة في الإعدادات"
                      disabled
                    >
                      <Lock size={18} />
                    </button>
                  )}
                  {canDeleteReports ? (
                    <button
                      onClick={() => setDeleteId(r.id)}
                      className="btn-ghost p-2 text-danger-600 hover:bg-danger-50"
                      title="حذف"
                    >
                      <Trash2 size={18} />
                    </button>
                  ) : (
                    <button
                      className="btn-ghost p-2 text-slate-300 cursor-not-allowed"
                      title="الحذف متاح للأدوار المحددة في الإعدادات"
                      disabled
                    >
                      <Lock size={18} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="حذف التقرير"
        message="هل أنت متأكد من حذف هذا التقرير؟ لا يمكن التراجع عن هذا الإجراء."
      />
    </div>
  );
}
