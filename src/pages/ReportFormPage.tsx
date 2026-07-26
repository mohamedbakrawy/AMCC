import { useEffect, useState, useCallback } from 'react';
import { Save, ArrowRight, Plus, Trash2, Package, Layers, StickyNote, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Machine, Product, WasteReason, Technician, Shift, Period } from '../lib/supabase';
import { SHIFT_LABELS, PERIOD_LABELS, BAGS_PER_TON } from '../lib/supabase';
import { calcWasteRate, isWithinLimit, checkDuplicateReport, fetchFullReport } from '../lib/calculations';
import type { MachineReportData } from '../lib/calculations';
import { ErrorBanner, LoadingSpinner, WasteStatusBadge } from '../components/ui';
import { Link, useRouter } from '../lib/router';
import { useAuth } from '../lib/auth';
import { fetchPermissions, canEdit } from '../lib/permissions';
import { createNotification } from '../lib/notifications';

interface ProductEntry {
  tempId: string;
  productId: string;
  productionTons: string;
  waste: Array<{ tempId: string; reasonId: string; bagsCount: string }>;
}

interface MachineEntries {
  [machineId: string]: ProductEntry[];
}

export function ReportFormPage({ reportId }: { reportId?: string }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [wasteReasons, setWasteReasons] = useState<WasteReason[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [shift, setShift] = useState<Shift>('A');
  const [period, setPeriod] = useState<Period>('morning');
  const [oldTechId, setOldTechId] = useState('');
  const [newTechId, setNewTechId] = useState('');
  const [oldMachineEntries, setOldMachineEntries] = useState<MachineEntries>({});
  const [newMachineEntries, setNewMachineEntries] = useState<MachineEntries>({});
  const [oldSortingLanes, setOldSortingLanes] = useState('0');
  const [oldSortingAmber, setOldSortingAmber] = useState('0');
  const [oldSortedBy, setOldSortedBy] = useState('');
  const [newSortingLanes, setNewSortingLanes] = useState('0');
  const [newSortingAmber, setNewSortingAmber] = useState('0');
  const [newSortedBy, setNewSortedBy] = useState('');
  const [machineNotes, setMachineNotes] = useState<Record<string, string>>({});
  const [editBlocked, setEditBlocked] = useState(false);

  const isEditing = !!reportId;

  const loadData = useCallback(async () => {
    setLoading(true);
    const perms = await fetchPermissions();
    const userRole = user?.role ?? 'technician';
    if (reportId && !canEdit(perms, userRole)) {
      setEditBlocked(true);
      setLoading(false);
      return;
    }
    const [machinesRes, productsRes, wasteReasonsRes, techniciansRes] = await Promise.all([
      supabase.from('machines').select('*').order('packing_type, sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('waste_reasons').select('*'),
      supabase.from('technicians').select('*'),
    ]);

    setMachines(machinesRes.data as Machine[]);
    setProducts(productsRes.data as Product[]);
    setWasteReasons(wasteReasonsRes.data as WasteReason[]);
    setTechnicians(techniciansRes.data as Technician[]);

    if (reportId) {
      const fullData = await fetchFullReport(reportId);
      if (fullData) {
        setReportDate(fullData.report.report_date);
        setShift(fullData.report.shift);
        setPeriod(fullData.report.period);
        setOldTechId(fullData.oldTechnician?.id ?? '');
        setNewTechId(fullData.newTechnician?.id ?? '');
        setOldSortingLanes(String(fullData.sorting?.old_lanes_bags ?? fullData.sorting?.sorted_lanes_bags ?? 0));
        setOldSortingAmber(String(fullData.sorting?.old_amber_bags ?? fullData.sorting?.sorted_amber_bags ?? 0));
        setOldSortedBy(fullData.sorting?.old_sorted_by ?? fullData.sorting?.sorted_by ?? '');
        setNewSortingLanes(String(fullData.sorting?.new_lanes_bags ?? 0));
        setNewSortingAmber(String(fullData.sorting?.new_amber_bags ?? 0));
        setNewSortedBy(fullData.sorting?.new_sorted_by ?? '');

        const notesMap: Record<string, string> = {};
        for (const m of [...fullData.oldPacking.machines, ...fullData.newPacking.machines]) {
          if (m.note) notesMap[m.machine.id] = m.note;
        }
        setMachineNotes(notesMap);

        const buildEntries = (lineMachines: MachineReportData[], reportProducts: any[]) => {
          const entries: MachineEntries = {};
          for (const m of lineMachines) {
            entries[m.machine.id] = reportProducts
              .filter((rp) => rp.machine_id === m.machine.id)
              .map((rp) => ({
                tempId: rp.id,
                productId: rp.product_id,
                productionTons: String(rp.production_tons),
                waste: (rp.waste || []).map((w: any) => ({
                  tempId: w.waste?.id || Math.random().toString(),
                  reasonId: w.waste?.waste_reason_id || '',
                  bagsCount: String(w.waste?.bags_count || 0),
                })),
              }));
          }
          return entries;
        };

        setOldMachineEntries(buildEntries(fullData.oldPacking.machines, fullData.oldPacking.machines.flatMap((m) => m.production.map((p) => ({ ...p.reportProduct, waste: p.waste })))));
        setNewMachineEntries(buildEntries(fullData.newPacking.machines, fullData.newPacking.machines.flatMap((m) => m.production.map((p) => ({ ...p.reportProduct, waste: p.waste })))));
      }
    }
    setLoading(false);
  }, [reportId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function addProductEntry(machineId: string, target: 'old' | 'new') {
    const entry: ProductEntry = {
      tempId: Math.random().toString(36),
      productId: '',
      productionTons: '',
      waste: [],
    };
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: [...(current[machineId] ?? []), entry],
    });
  }

  function removeProductEntry(machineId: string, tempId: string, target: 'old' | 'new') {
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: (current[machineId] ?? []).filter((e) => e.tempId !== tempId),
    });
  }

  function updateProductEntry(machineId: string, tempId: string, field: keyof ProductEntry, value: string, target: 'old' | 'new') {
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: (current[machineId] ?? []).map((e) => (e.tempId === tempId ? { ...e, [field]: value } : e)),
    });
  }

  function addWasteEntry(machineId: string, productTempId: string, target: 'old' | 'new') {
    const wasteEntry = { tempId: Math.random().toString(36), reasonId: '', bagsCount: '' };
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: (current[machineId] ?? []).map((e) =>
        e.tempId === productTempId ? { ...e, waste: [...e.waste, wasteEntry] } : e,
      ),
    });
  }

  function removeWasteEntry(machineId: string, productTempId: string, wasteTempId: string, target: 'old' | 'new') {
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: (current[machineId] ?? []).map((e) =>
        e.tempId === productTempId
          ? { ...e, waste: e.waste.filter((w) => w.tempId !== wasteTempId) }
          : e,
      ),
    });
  }

  function updateWasteEntry(
    machineId: string,
    productTempId: string,
    wasteTempId: string,
    field: 'reasonId' | 'bagsCount',
    value: string,
    target: 'old' | 'new',
  ) {
    const setter = target === 'old' ? setOldMachineEntries : setNewMachineEntries;
    const current = target === 'old' ? oldMachineEntries : newMachineEntries;
    setter({
      ...current,
      [machineId]: (current[machineId] ?? []).map((e) =>
        e.tempId === productTempId
          ? { ...e, waste: e.waste.map((w) => (w.tempId === wasteTempId ? { ...w, [field]: value } : w)) }
          : e,
      ),
    });
  }

  function calcMachineStats(entries: ProductEntry[]) {
    const totalTons = entries.reduce((s, e) => s + (parseFloat(e.productionTons) || 0), 0);
    const totalBags = totalTons * BAGS_PER_TON;
    const totalWasteBags = entries.reduce(
      (s, e) => s + e.waste.reduce((sw, w) => sw + (parseInt(w.bagsCount) || 0), 0),
      0,
    );
    const rate = calcWasteRate(totalWasteBags, totalBags);
    return { totalTons, totalBags, totalWasteBags, rate, withinLimit: isWithinLimit(rate) };
  }

  async function handleSave(status: 'draft' | 'pending') {
    setError(null);
    setSaving(true);

    // Check duplicate
    const isDup = await checkDuplicateReport(reportDate, shift, reportId);
    if (isDup) {
      setError('تم تسجيل تقرير لهذه الوردية في هذا التاريخ مسبقاً');
      setSaving(false);
      return;
    }

    try {
      const reportData = {
        report_date: reportDate,
        shift,
        period,
        old_packing_technician_id: oldTechId || null,
        new_packing_technician_id: newTechId || null,
        status,
      };

      let finalReportId = reportId;

      if (isEditing) {
        const { error: updateError } = await supabase.from('reports').update(reportData).eq('id', reportId);
        if (updateError) throw updateError;
        // Delete existing children
        const { data: existingRP } = await supabase.from('report_products').select('id').eq('report_id', reportId);
        if (existingRP && existingRP.length > 0) {
          await supabase.from('report_waste').delete().in('report_product_id', existingRP.map((rp) => rp.id));
        }
        await supabase.from('report_products').delete().eq('report_id', reportId);
        await supabase.from('report_sorting').delete().eq('report_id', reportId);
        await supabase.from('report_machine_notes').delete().eq('report_id', reportId);
      } else {
        const { data: newReport, error: insertError } = await supabase.from('reports').insert(reportData).select().single();
        if (insertError) throw insertError;
        finalReportId = newReport.id;
      }

      // Insert report products and waste
      const allEntries: Array<{ machineId: string; entry: ProductEntry }> = [
        ...Object.entries(oldMachineEntries).flatMap(([machineId, entries]) => entries.map((entry) => ({ machineId, entry }))),
        ...Object.entries(newMachineEntries).flatMap(([machineId, entries]) => entries.map((entry) => ({ machineId, entry }))),
      ];

      for (const { machineId, entry } of allEntries) {
        if (!entry.productId || !entry.productionTons) continue;
        const { data: rp } = await supabase
          .from('report_products')
          .insert({
            report_id: finalReportId,
            machine_id: machineId,
            product_id: entry.productId,
            production_tons: parseFloat(entry.productionTons),
          })
          .select()
          .single();

        if (rp && entry.waste.length > 0) {
          const wasteInserts = entry.waste
            .filter((w) => w.reasonId && w.bagsCount)
            .map((w) => ({
              report_product_id: rp.id,
              waste_reason_id: w.reasonId,
              bags_count: parseInt(w.bagsCount),
            }));
          if (wasteInserts.length > 0) {
            await supabase.from('report_waste').insert(wasteInserts);
          }
        }
      }

      // Insert sorting
      await supabase.from('report_sorting').insert({
        report_id: finalReportId,
        sorted_lanes_bags: (parseInt(oldSortingLanes) || 0) + (parseInt(newSortingLanes) || 0),
        sorted_amber_bags: (parseInt(oldSortingAmber) || 0) + (parseInt(newSortingAmber) || 0),
        sorted_by: [oldSortedBy, newSortedBy].filter(Boolean).join('، '),
        old_lanes_bags: parseInt(oldSortingLanes) || 0,
        old_amber_bags: parseInt(oldSortingAmber) || 0,
        old_sorted_by: oldSortedBy,
        new_lanes_bags: parseInt(newSortingLanes) || 0,
        new_amber_bags: parseInt(newSortingAmber) || 0,
        new_sorted_by: newSortedBy,
      });

      // Save machine notes
      const noteEntries = Object.entries(machineNotes).filter(([, note]) => note.trim());
      if (noteEntries.length > 0) {
        await supabase.from('report_machine_notes').insert(
          noteEntries.map(([machineId, note]) => ({
            report_id: finalReportId,
            machine_id: machineId,
            note: note.trim(),
          }))
        );
      }

      await createNotification({
        type: isEditing ? 'report_edit' : 'report_new',
        title: isEditing ? 'تعديل تقرير' : 'تقرير جديد',
        body: `${user?.full_name ?? 'مستخدم'} — ${isEditing ? 'عدّل' : 'أنشأ'} تقرير وردية ${SHIFT_LABELS[shift]} بتاريخ ${reportDate}`,
        actor_id: user?.id ?? null,
        actor_name: user?.full_name ?? null,
        resource_id: finalReportId,
      });

      if (status === 'pending') {
        await createNotification({
          type: 'report_pending',
          title: 'تقرير بانتظار الاعتماد',
          body: `${user?.full_name ?? 'مستخدم'} أرسل تقرير وردية ${SHIFT_LABELS[shift]} بتاريخ ${reportDate} بانتظار الاعتماد`,
          target_role: 'admin',
          actor_id: user?.id ?? null,
          actor_name: user?.full_name ?? null,
          resource_id: finalReportId,
        });
      }

      navigate(`/reports/${finalReportId}`);
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء الحفظ');
    }
    setSaving(false);
  }

  if (loading) return <LoadingSpinner label="جاري تحميل البيانات..." />;

  if (editBlocked) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto pb-8">
        <div className="flex items-center gap-3">
          <Link to="/reports" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
            <ArrowRight size={22} className="text-slate-600" />
          </Link>
          <h1 className="text-2xl font-bold text-slate-800">تعديل التقرير</h1>
        </div>
        <div className="card p-8 text-center">
          <Lock className="mx-auto text-slate-300 mb-3" size={48} />
          <p className="text-slate-500 font-semibold">لا تملك صلاحية تعديل التقارير</p>
          <p className="text-slate-400 text-sm mt-1">يمكن للمدير تحديد الأدوار المسموح لها بالتعديل من صفحة الإعدادات</p>
        </div>
      </div>
    );
  }

  const oldMachines = machines.filter((m) => m.packing_type === 'old');
  const newMachines = machines.filter((m) => m.packing_type === 'new');

  function renderMachine(machine: Machine, target: 'old' | 'new') {
    const entries = (target === 'old' ? oldMachineEntries : newMachineEntries)[machine.id] ?? [];
    const stats = calcMachineStats(entries);

    return (
      <div key={machine.id} className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-bold text-slate-700">{machine.name}</h4>
          {stats.totalTons > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">الإنتاج: {stats.totalTons.toLocaleString('ar-EG')} طن</span>
              <span className="text-slate-500">الهالك: {stats.totalWasteBags.toLocaleString('ar-EG')} شكارة</span>
              <WasteStatusBadge withinLimit={stats.withinLimit} />
            </div>
          )}
        </div>

        {entries.map((entry) => {
          const tons = parseFloat(entry.productionTons) || 0;
          const bags = tons * BAGS_PER_TON;
          const wasteBags = entry.waste.reduce((s, w) => s + (parseInt(w.bagsCount) || 0), 0);
          const rate = calcWasteRate(wasteBags, bags);

          return (
            <div key={entry.tempId} className="bg-slate-50 rounded-lg p-3 mb-3 border border-slate-200">
              <div className="flex items-start gap-2 mb-3">
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="label text-xs">المنتج</label>
                    <select
                      className="input"
                      value={entry.productId}
                      onChange={(e) => updateProductEntry(machine.id, entry.tempId, 'productId', e.target.value, target)}
                    >
                      <option value="">اختر المنتج</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs">الكمية (طن)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input"
                      placeholder="0"
                      value={entry.productionTons}
                      onChange={(e) => updateProductEntry(machine.id, entry.tempId, 'productionTons', e.target.value, target)}
                    />
                  </div>
                </div>
                <button
                  onClick={() => removeProductEntry(machine.id, entry.tempId, target)}
                  className="mt-6 p-2 text-danger-600 hover:bg-danger-50 rounded-lg transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              {tons > 0 && (
                <div className="text-xs text-slate-500 mb-2 flex gap-3 flex-wrap">
                  <span>الشكاير المنتجة: {bags.toLocaleString('ar-EG')}</span>
                  <span>هالك: {wasteBags.toLocaleString('ar-EG')} شكارة</span>
                  <span>المعدل: {rate}</span>
                  <WasteStatusBadge withinLimit={isWithinLimit(rate)} />
                </div>
              )}

              {/* Waste entries */}
              {entry.waste.map((w) => (
                <div key={w.tempId} className="flex items-start gap-2 mb-2">
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                    <select
                      className="input text-sm"
                      value={w.reasonId}
                      onChange={(e) => updateWasteEntry(machine.id, entry.tempId, w.tempId, 'reasonId', e.target.value, target)}
                    >
                      <option value="">سبب الهالك</option>
                      {wasteReasons.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="input text-sm"
                      placeholder="عدد الشكاير"
                      value={w.bagsCount}
                      onChange={(e) => updateWasteEntry(machine.id, entry.tempId, w.tempId, 'bagsCount', e.target.value, target)}
                    />
                  </div>
                  <button
                    onClick={() => removeWasteEntry(machine.id, entry.tempId, w.tempId, target)}
                    className="mt-1 p-1.5 text-danger-600 hover:bg-danger-50 rounded-lg"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}

              <button
                onClick={() => addWasteEntry(machine.id, entry.tempId, target)}
                className="text-sm text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-1 mt-1"
              >
                <Plus size={16} />
                إضافة سبب هالك
              </button>
            </div>
          );
        })}

        <button
          onClick={() => addProductEntry(machine.id, target)}
          className="w-full py-2.5 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 hover:border-brand-400 hover:text-brand-600 transition-all font-semibold text-sm flex items-center justify-center gap-1"
        >
          <Plus size={18} />
          إضافة منتج
        </button>

        <div className="mt-3">
          <label className="label text-xs flex items-center gap-1">
            <StickyNote size={14} />
            ملاحظات الماكينة
          </label>
          <textarea
            className="input text-sm"
            rows={2}
            placeholder="أضف ملاحظة..."
            value={machineNotes[machine.id] ?? ''}
            onChange={(e) => setMachineNotes((prev) => ({ ...prev, [machine.id]: e.target.value }))}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-8">
      <div className="flex items-center gap-3">
        <Link to="/reports" className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowRight size={22} className="text-slate-600" />
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">{isEditing ? 'تعديل التقرير' : 'تقرير وردية جديد'}</h1>
      </div>

      <ErrorBanner message={error} />

      {/* Basic Info */}
      <div className="card p-5">
        <h2 className="font-bold text-slate-800 mb-4">البيانات الأساسية</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label">التاريخ</label>
            <input type="date" className="input" value={reportDate} onChange={(e) => setReportDate(e.target.value)} dir="ltr" />
          </div>
          <div>
            <label className="label">الوردية</label>
            <select className="input" value={shift} onChange={(e) => setShift(e.target.value as Shift)}>
              {(['A', 'B', 'C', 'D'] as Shift[]).map((s) => (
                <option key={s} value={s}>{SHIFT_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">الفترة</label>
            <select className="input" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {(['morning', 'evening', 'night'] as Period[]).map((p) => (
                <option key={p} value={p}>{PERIOD_LABELS[p]}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Old Packing */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Package size={22} className="text-brand-600" />
          <h2 className="font-bold text-slate-800">التعبئة القديمة</h2>
        </div>
        <div className="mb-4">
          <label className="label">فني التعبئة القديمة</label>
          <select className="input" value={oldTechId} onChange={(e) => setOldTechId(e.target.value)}>
            <option value="">اختر الفني</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        {oldMachines.map((m) => renderMachine(m, 'old'))}

        {/* Old Sorting */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <Layers size={20} className="text-accent-600" />
            <h3 className="font-bold text-slate-700">فرز الهالك</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="label">شكاير الحارات</label>
              <input type="number" className="input" value={oldSortingLanes} onChange={(e) => setOldSortingLanes(e.target.value)} />
            </div>
            <div>
              <label className="label">شكاير العنبر</label>
              <input type="number" className="input" value={oldSortingAmber} onChange={(e) => setOldSortingAmber(e.target.value)} />
            </div>
            <div>
              <label className="label">تم الفرز بمعرفة</label>
              <input type="text" className="input" placeholder="اسم المسؤول" value={oldSortedBy} onChange={(e) => setOldSortedBy(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      {/* New Packing */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Package size={22} className="text-brand-600" />
          <h2 className="font-bold text-slate-800">التعبئة الجديدة</h2>
        </div>
        <div className="mb-4">
          <label className="label">فني التعبئة الجديدة</label>
          <select className="input" value={newTechId} onChange={(e) => setNewTechId(e.target.value)}>
            <option value="">اختر الفني</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        {newMachines.map((m) => renderMachine(m, 'new'))}

        {/* New Sorting */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <Layers size={20} className="text-accent-600" />
            <h3 className="font-bold text-slate-700">فرز الهالك</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="label">شكاير الحارات</label>
              <input type="number" className="input" value={newSortingLanes} onChange={(e) => setNewSortingLanes(e.target.value)} />
            </div>
            <div>
              <label className="label">شكاير العنبر</label>
              <input type="number" className="input" value={newSortingAmber} onChange={(e) => setNewSortingAmber(e.target.value)} />
            </div>
            <div>
              <label className="label">تم الفرز بمعرفة</label>
              <input type="text" className="input" placeholder="اسم المسؤول" value={newSortedBy} onChange={(e) => setNewSortedBy(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 sticky bottom-4 bg-white p-4 rounded-xl shadow-lg border border-slate-200">
        <button className="btn-primary flex-1" onClick={() => handleSave('pending')} disabled={saving}>
          <Save size={18} />
          {saving ? 'جاري الحفظ...' : 'حفظ وإرسال للمراجعة'}
        </button>
        <button className="btn-secondary" onClick={() => handleSave('draft')} disabled={saving}>
          حفظ كمسودة
        </button>
      </div>
    </div>
  );
}
