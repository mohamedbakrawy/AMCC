import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Printer,
  FileSpreadsheet,
  MessageCircle,
  CheckCircle,
  Pencil,
  StickyNote,
  Trash2,
  Lock,
} from 'lucide-react';
import { fetchFullReport, formatWasteRate } from '../lib/calculations';
import type { FullReportData, MachineReportData } from '../lib/calculations';
import { supabase } from '../lib/supabase';
import { SHIFT_LABELS, PERIOD_LABELS, STATUS_LABELS } from '../lib/supabase';
import { Link, useRouter } from '../lib/router';
import { LoadingSpinner, WasteStatusBadge } from '../components/ui';
import { ConfirmModal } from '../components/Modal';
import { useAuth } from '../lib/auth';
import { fetchPermissions, canEdit, canDelete, canApprove } from '../lib/permissions';
import type { RolePermissions } from '../lib/supabase';
import { createNotification } from '../lib/notifications';

export function ReportViewPage({ reportId }: { reportId: string }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<FullReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);

  useEffect(() => {
    loadReport();
    fetchPermissions().then(setPermissions);
  }, [reportId]);

  async function loadReport() {
    setLoading(true);
    const d = await fetchFullReport(reportId);
    setData(d);
    setLoading(false);
  }

  async function handleApprove() {
    const { error } = await supabase
      .from('reports')
      .update({ status: 'approved', approved_at: new Date().toISOString(), approved_by: user?.id ?? null })
      .eq('id', reportId);
    if (error) {
      alert('فشل الاعتماد: ' + error.message);
      return;
    }
    await createNotification({
      type: 'report_approved',
      title: 'اعتماد تقرير',
      body: `${user?.full_name ?? 'مستخدم'} اعتمد تقرير وردية ${SHIFT_LABELS[data?.report.shift ?? 'morning']} بتاريخ ${data?.report.report_date ?? ''}`,
      target_role: 'technician',
      actor_id: user?.id ?? null,
      actor_name: user?.full_name ?? null,
      resource_id: reportId,
    });
    loadReport();
  }

  async function handleDelete() {
    await supabase.from('reports').delete().eq('id', reportId);
    await createNotification({
      type: 'report_deleted',
      title: 'حذف تقرير',
      body: `${user?.full_name ?? 'مستخدم'} حذف تقرير وردية ${SHIFT_LABELS[data?.report.shift ?? 'morning']} بتاريخ ${data?.report.report_date ?? ''}`,
      target_role: 'admin',
      actor_id: user?.id ?? null,
      actor_name: user?.full_name ?? null,
    });
    setDeleteOpen(false);
    navigate('/reports');
  }

  function handlePrint() {
    window.print();
  }

  async function handleExportExcel() {
    if (!data) return;
    const lines: string[] = [];
    lines.push(`تقرير ${SHIFT_LABELS[data.report.shift]} - ${data.report.report_date}`);
    lines.push('');
    for (const [label, lineData, techName] of [
      ['التعبئة القديمة', data.oldPacking, data.oldTechnician?.name],
      ['التعبئة الجديدة', data.newPacking, data.newTechnician?.name],
    ] as const) {
      lines.push(label);
      if (techName) lines.push(`الفني\t${techName}`);
      lines.push(`الإنتاج\t${lineData.totalTons} طن`);
      lines.push(`الهالك\t${lineData.totalWasteBags} شكارة`);
      lines.push(`المعدل\t${formatWasteRate(lineData.wasteRate)}`);
      for (const m of lineData.machines) {
        if (m.totalTons === 0) continue;
        lines.push(`\t${m.machine.name}\t${m.totalTons} طن\tهالك ${m.totalWasteBags}\t${formatWasteRate(m.wasteRate)}`);
        for (const p of m.production) {
          lines.push(`\t\t${p.product.name}\t${p.reportProduct.production_tons} طن`);
          for (const w of p.waste) {
            lines.push(`\t\t\t${w.reason.name}\t${w.waste.bags_count}`);
          }
        }
        if (m.note) lines.push(`\t\tملاحظة\t${m.note}`);
      }
      if (label === 'التعبئة القديمة' && data.sorting) {
        lines.push(`فرز الهالك\tحارات ${data.sorting.old_lanes_bags}\tعنبر ${data.sorting.old_amber_bags}`);
        if (data.sorting.old_sorted_by) lines.push(`\t${data.sorting.old_sorted_by}`);
      }
      if (label === 'التعبئة الجديدة' && data.sorting) {
        lines.push(`فرز الهالك\tحارات ${data.sorting.new_lanes_bags}\tعنبر ${data.sorting.new_amber_bags}`);
        if (data.sorting.new_sorted_by) lines.push(`\t${data.sorting.new_sorted_by}`);
      }
      lines.push('');
    }
    lines.push(`الإجمالي\t${data.grandTotalTons} طن\tهالك ${data.grandTotalWasteBags}\t${formatWasteRate(data.grandWasteRate)}`);
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير_${data.report.report_date}_${data.report.shift}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleWhatsApp() {
    if (!data) return;
    const L: string[] = [];
    L.push(`*تقرير ${SHIFT_LABELS[data.report.shift]}*`);
    L.push(`${data.report.report_date} - ${PERIOD_LABELS[data.report.period]}`);
    L.push('');
    for (const [label, lineData, techName] of [
      ['التعبئة القديمة', data.oldPacking, data.oldTechnician?.name],
      ['التعبئة الجديدة', data.newPacking, data.newTechnician?.name],
    ] as const) {
      const active = lineData.machines.filter((m) => m.totalTons > 0);
      if (active.length === 0) continue;
      L.push(`*${label}*`);
      if (techName) L.push(`الفني: ${techName}`);
      L.push(`إنتاج: ${lineData.totalTons} طن | هالك: ${lineData.totalWasteBags} | المعدل: ${formatWasteRate(lineData.wasteRate)}`);
      for (const m of active) {
        let line = `• ${m.machine.name}: ${m.totalTons}طن | هالك ${m.totalWasteBags} | ${formatWasteRate(m.wasteRate)}`;
        L.push(line);
        for (const p of m.production) {
          const wasteStr = p.waste.map((w) => `${w.reason.name}:${w.waste.bags_count}`).join('، ');
          L.push(`  ${p.product.name} ${p.reportProduct.production_tons}طن${wasteStr ? ` | ${wasteStr}` : ''}`);
        }
        if (m.note) L.push(`  📝 ${m.note}`);
      }
      if (label === 'التعبئة القديمة' && data.sorting && (data.sorting.old_lanes_bags || data.sorting.old_amber_bags)) {
        L.push(`فرز: حارات ${data.sorting.old_lanes_bags} | عنبر ${data.sorting.old_amber_bags}${data.sorting.old_sorted_by ? ` | ${data.sorting.old_sorted_by}` : ''}`);
      }
      if (label === 'التعبئة الجديدة' && data.sorting && (data.sorting.new_lanes_bags || data.sorting.new_amber_bags)) {
        L.push(`فرز: حارات ${data.sorting.new_lanes_bags} | عنبر ${data.sorting.new_amber_bags}${data.sorting.new_sorted_by ? ` | ${data.sorting.new_sorted_by}` : ''}`);
      }
      L.push('');
    }
    L.push(`*الإجمالي: ${data.grandTotalTons} طن | هالك ${data.grandTotalWasteBags} | ${formatWasteRate(data.grandWasteRate)}*`);
    const text = encodeURIComponent(L.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }

  if (loading) return <LoadingSpinner label="جاري تحميل التقرير..." />;
  if (!data) return <div className="text-center py-20 text-slate-500">التقرير غير موجود</div>;

  const userRole = user?.role ?? 'technician';
  const canApproveReport = data.report.status === 'pending' && permissions ? canApprove(permissions, userRole) : false;
  const canEditReport = permissions ? canEdit(permissions, userRole) : false;
  const canDeleteReport = permissions ? canDelete(permissions, userRole) : false;

  function renderMachine(m: MachineReportData) {
    if (m.totalTons === 0) return null;
    return (
      <div key={m.machine.id} className="border border-slate-200 rounded-lg p-3 mb-2 bg-slate-50">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
          <h4 className="font-bold text-slate-800 text-sm">{m.machine.name}</h4>
          <span className="text-xs text-slate-600 font-semibold">
            {m.totalTons} طن | هالك {m.totalWasteBags} | {formatWasteRate(m.wasteRate)}
          </span>
        </div>
        {m.production.map((p, i) => (
          <div key={i} className="text-xs text-slate-600 mb-1 pr-2 border-r-2 border-brand-300">
            <span className="font-semibold">{p.product.name}: {p.reportProduct.production_tons} طن</span>
            {p.waste.length > 0 && (
              <span className="text-slate-500"> — {p.waste.map((w) => `${w.reason.name} ${w.waste.bags_count}`).join('، ')}</span>
            )}
          </div>
        ))}
        {m.note && (
          <div className="flex items-start gap-1 mt-1.5 text-xs text-amber-700 bg-amber-50 rounded p-1.5">
            <StickyNote size={12} className="mt-0.5 shrink-0" />
            <span>{m.note}</span>
          </div>
        )}
      </div>
    );
  }

  function renderPackingSection(label: string, lineData: FullReportData['oldPacking'], techName: string | null, sorting: 'old' | 'new' | null, sortingData: FullReportData['sorting']) {
    const activeMachines = lineData.machines.filter((m) => m.totalTons > 0);
    if (activeMachines.length === 0 && !sorting) return null;
    return (
      <div className="mb-4">
        <h3 className="text-base font-bold text-brand-700 mb-2 pb-1 border-b-2 border-brand-200">{label}</h3>
        {techName && <p className="text-xs text-slate-600 mb-2">الفني: <span className="font-semibold">{techName}</span></p>}
        <div className="flex gap-2 mb-3 text-xs">
          <span className="bg-brand-50 rounded px-2 py-1">إنتاج: <strong>{lineData.totalTons} طن</strong></span>
          <span className="bg-danger-50 rounded px-2 py-1">هالك: <strong>{lineData.totalWasteBags}</strong></span>
          <span className="bg-slate-50 rounded px-2 py-1">المعدل: <strong>{formatWasteRate(lineData.wasteRate)}</strong></span>
        </div>
        {activeMachines.map(renderMachine)}
        {sorting === 'old' && sortingData && (sortingData.old_lanes_bags > 0 || sortingData.old_amber_bags > 0 || sortingData.old_sorted_by) && (
          <div className="bg-accent-50 rounded-lg p-2.5 text-xs">
            <span className="font-bold text-accent-700">فرز الهالك: </span>
            <span className="text-slate-600">
              حارات {sortingData.old_lanes_bags} | عنبر {sortingData.old_amber_bags}
              {sortingData.old_sorted_by ? ` | ${sortingData.old_sorted_by}` : ''}
            </span>
          </div>
        )}
        {sorting === 'new' && sortingData && (sortingData.new_lanes_bags > 0 || sortingData.new_amber_bags > 0 || sortingData.new_sorted_by) && (
          <div className="bg-accent-50 rounded-lg p-2.5 text-xs">
            <span className="font-bold text-accent-700">فرز الهالك: </span>
            <span className="text-slate-600">
              حارات {sortingData.new_lanes_bags} | عنبر {sortingData.new_amber_bags}
              {sortingData.new_sorted_by ? ` | ${sortingData.new_sorted_by}` : ''}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto pb-8">
      {/* Toolbar */}
      <div className="no-print flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Link to="/reports" className="p-2 rounded-lg hover:bg-slate-100">
            <ArrowRight size={20} className="text-slate-600" />
          </Link>
          <h1 className="text-xl font-bold text-slate-800">التقرير</h1>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {canApproveReport && (
            <button className="btn-success" onClick={handleApprove}>
              <CheckCircle size={16} />
              اعتماد
            </button>
          )}
          {canEditReport ? (
            <button className="btn-secondary" onClick={() => navigate(`/reports/${reportId}/edit`)}>
              <Pencil size={16} />
              تعديل
            </button>
          ) : (
            <button className="btn-secondary text-slate-400 cursor-not-allowed" disabled title="التعديل متاح للأدوار المحددة في الإعدادات">
              <Lock size={16} />
              تعديل
            </button>
          )}
          {canDeleteReport ? (
            <button className="btn-ghost text-danger-600 hover:bg-danger-50" onClick={() => setDeleteOpen(true)} title="حذف">
              <Trash2 size={16} />
            </button>
          ) : (
            <button className="btn-ghost text-slate-300 cursor-not-allowed" disabled title="الحذف متاح للأدوار المحددة في الإعدادات">
              <Lock size={16} />
            </button>
          )}
          <button className="btn-ghost" onClick={handlePrint}>
            <Printer size={16} />
          </button>
          <button className="btn-ghost" onClick={handleExportExcel}>
            <FileSpreadsheet size={16} />
          </button>
          <button className="btn-primary" onClick={handleWhatsApp}>
            <MessageCircle size={16} />
            واتساب
          </button>
        </div>
      </div>

      {/* Report content */}
      <div className="card p-4 lg:p-6" id="report-content">
        {/* Compact Header */}
        <div className="text-center mb-4 pb-2 border-b-2 border-slate-200">
          <h1 className="text-lg font-bold text-slate-800">تقرير {SHIFT_LABELS[data.report.shift]} — {data.report.report_date}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {PERIOD_LABELS[data.report.period]} | {STATUS_LABELS[data.report.status]}
          </p>
        </div>

        {/* Old Packing + Sorting */}
        {renderPackingSection('التعبئة القديمة', data.oldPacking, data.oldTechnician?.name ?? null, 'old', data.sorting)}

        {/* New Packing + Sorting */}
        {renderPackingSection('التعبئة الجديدة', data.newPacking, data.newTechnician?.name ?? null, 'new', data.sorting)}

        {/* Compact Summary */}
        <div className="bg-brand-50 rounded-lg p-3">
          <div className="flex items-center justify-between flex-wrap gap-2 text-sm">
            <span className="font-bold text-brand-800">الإجمالي:</span>
            <span className="text-slate-700">{data.grandTotalTons} طن</span>
            <span className="text-slate-700">هالك: {data.grandTotalWasteBags}</span>
            <span className="font-bold text-slate-800">{formatWasteRate(data.grandWasteRate)}</span>
            <WasteStatusBadge withinLimit={data.grandWithinLimit} />
          </div>
        </div>
      </div>

      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="حذف التقرير"
        message="هل أنت متأكد من حذف هذا التقرير؟ لا يمكن التراجع عن هذا الإجراء."
      />
    </div>
  );
}
