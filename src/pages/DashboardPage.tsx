import { useEffect, useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Package,
  Factory,
  Activity,
  BarChart3,
  PieChart,
  Layers,
  Search,
  Calendar,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Machine, Product, WasteReason, Shift } from '../lib/supabase';
import { SHIFT_LABELS, BAGS_PER_TON } from '../lib/supabase';
import { calcWasteRate, isWithinLimit, formatWasteRate } from '../lib/calculations';
import { BarChart, DonutChart, GroupedBarChart } from '../components/charts';
import { LoadingSpinner, EmptyState } from '../components/ui';
import { Link } from '../lib/router';

const COLORS = ['#3b76e6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316'];

type SearchMode = 'today' | 'shift' | 'day' | 'month';

interface DashboardData {
  totalTons: number;
  totalWasteBags: number;
  totalWasteRate: number;
  withinLimit: boolean;
  activeMachines: number;
  inactiveMachines: number;
  machineProduction: Array<{ label: string; value: number }>;
  machineWaste: Array<{ label: string; value: number }>;
  productProduction: Array<{ label: string; value: number; color: string }>;
  productWaste: Array<{ label: string; value: number; color: string }>;
  wasteReasonsData: Array<{ label: string; value: number; color: string }>;
  dailyProduction: Array<{ label: string; values: Array<{ name: string; value: number; color: string }> }>;
  reportCount: number;
}

interface MonthlySummary {
  month: string;
  totalTons: number;
  totalWasteBags: number;
  wasteRate: number;
  reportCount: number;
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchMode, setSearchMode] = useState<SearchMode>('today');
  const [searchShift, setSearchShift] = useState<Shift>('A');
  const [searchDate, setSearchDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchMonth, setSearchMonth] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    loadDashboard();
  }, [searchMode, searchShift, searchDate, searchMonth]);

  async function loadDashboard() {
    setLoading(true);

    const [machinesRes, productsRes, wasteReasonsRes, reportsRes] = await Promise.all([
      supabase.from('machines').select('*').order('packing_type, sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('waste_reasons').select('*'),
      supabase.from('reports').select('id, report_date, shift, status'),
    ]);

    const machines = machinesRes.data as Machine[];
    const products = productsRes.data as Product[];
    const wasteReasons = wasteReasonsRes.data as WasteReason[];
    const allReports = reportsRes.data ?? [];

    // Filter reports based on search mode
    let filteredReports = allReports;
    if (searchMode === 'today') {
      const today = new Date().toISOString().split('T')[0];
      filteredReports = allReports.filter((r) => r.report_date === today);
    } else if (searchMode === 'shift') {
      filteredReports = allReports.filter((r) => r.shift === searchShift);
    } else if (searchMode === 'day') {
      filteredReports = allReports.filter((r) => r.report_date === searchDate);
    } else if (searchMode === 'month') {
      filteredReports = allReports.filter((r) => r.report_date.startsWith(searchMonth));
    }

    const reportIds = filteredReports.map((r) => r.id);
    let reportProducts: any[] = [];
    let wasteEntries: any[] = [];

    if (reportIds.length > 0) {
      const rpRes = await supabase.from('report_products').select('*').in('report_id', reportIds);
      reportProducts = rpRes.data ?? [];
      const rpIds = reportProducts.map((rp) => rp.id);
      if (rpIds.length > 0) {
        const wasteRes = await supabase.from('report_waste').select('*').in('report_product_id', rpIds);
        wasteEntries = wasteRes.data ?? [];
      }
    }

    const totalTons = reportProducts.reduce((s, rp) => s + Number(rp.production_tons), 0);
    const totalBags = totalTons * BAGS_PER_TON;
    const totalWasteBags = wasteEntries.reduce((s, w) => s + w.bags_count, 0);
    const totalWasteRate = calcWasteRate(totalWasteBags, totalBags);

    const activeMachineIds = new Set(reportProducts.map((rp) => rp.machine_id));
    const activeMachines = machines.filter((m) => activeMachineIds.has(m.id)).length;
    const inactiveMachines = machines.length - activeMachines;

    const machineProduction = machines.map((m) => ({
      label: m.name,
      value: reportProducts.filter((rp) => rp.machine_id === m.id).reduce((s, rp) => s + Number(rp.production_tons), 0),
    }));

    const machineWaste = machines.map((m) => {
      const rpIds = reportProducts.filter((rp) => rp.machine_id === m.id).map((rp) => rp.id);
      const waste = wasteEntries.filter((w) => rpIds.includes(w.report_product_id));
      return { label: m.name, value: waste.reduce((s, w) => s + w.bags_count, 0) };
    });

    const productProduction = products.map((p, i) => ({
      label: p.name,
      value: reportProducts.filter((rp) => rp.product_id === p.id).reduce((s, rp) => s + Number(rp.production_tons), 0),
      color: COLORS[i % COLORS.length],
    }));

    const productWaste = products.map((p, i) => {
      const rpIds = reportProducts.filter((rp) => rp.product_id === p.id).map((rp) => rp.id);
      const waste = wasteEntries.filter((w) => rpIds.includes(w.report_product_id));
      return { label: p.name, value: waste.reduce((s, w) => s + w.bags_count, 0), color: COLORS[i % COLORS.length] };
    });

    const wasteReasonsData = wasteReasons.map((wr, i) => ({
      label: wr.name,
      value: wasteEntries.filter((w) => w.waste_reason_id === wr.id).reduce((s, w) => s + w.bags_count, 0),
      color: COLORS[i % COLORS.length],
    }));

    // Build daily production grouped data (old packing tons, new packing tons, waste bags)
    const dailyMap: Record<string, { oldTons: number; newTons: number; wasteBags: number }> = {};
    for (const rp of reportProducts) {
      const report = filteredReports.find((r) => r.id === rp.report_id);
      if (!report) continue;
      const day = report.report_date;
      if (!dailyMap[day]) dailyMap[day] = { oldTons: 0, newTons: 0, wasteBags: 0 };
      const machine = machines.find((m) => m.id === rp.machine_id);
      if (machine?.packing_type === 'old') dailyMap[day].oldTons += Number(rp.production_tons);
      else dailyMap[day].newTons += Number(rp.production_tons);
    }
    for (const w of wasteEntries) {
      const rp = reportProducts.find((r) => r.id === w.report_product_id);
      if (!rp) continue;
      const report = filteredReports.find((r) => r.id === rp.report_id);
      if (!report) continue;
      const day = report.report_date;
      if (!dailyMap[day]) dailyMap[day] = { oldTons: 0, newTons: 0, wasteBags: 0 };
      dailyMap[day].wasteBags += w.bags_count;
    }
    const dailyProduction = Object.entries(dailyMap)
      .map(([day, v]) => ({
        label: day.slice(5),
        values: [
          { name: 'تعبئة قديمة', value: v.oldTons, color: '#3b76e6' },
          { name: 'تعبئة جديدة', value: v.newTons, color: '#22c55e' },
          { name: 'هالك', value: v.wasteBags, color: '#ef4444' },
        ],
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
      .slice(-14);

    setData({
      totalTons,
      totalWasteBags,
      totalWasteRate,
      withinLimit: isWithinLimit(totalWasteRate),
      activeMachines,
      inactiveMachines,
      machineProduction,
      machineWaste,
      productProduction,
      productWaste,
      wasteReasonsData,
      dailyProduction,
      reportCount: filteredReports.length,
    });

    // Build monthly summary (last 12 months)
    const monthlyMap: Record<string, { tons: number; wasteBags: number; bags: number; count: number }> = {};
    const allReportIds = allReports.map((r) => r.id);
    let allRP: any[] = [];
    let allWaste: any[] = [];
    if (allReportIds.length > 0) {
      const allRPRes = await supabase.from('report_products').select('*').in('report_id', allReportIds);
      allRP = allRPRes.data ?? [];
      const allRPIds = allRP.map((rp) => rp.id);
      if (allRPIds.length > 0) {
        const allWasteRes = await supabase.from('report_waste').select('*').in('report_product_id', allRPIds);
        allWaste = allWasteRes.data ?? [];
      }
    }

    for (const r of allReports) {
      const month = r.report_date.slice(0, 7);
      if (!monthlyMap[month]) monthlyMap[month] = { tons: 0, wasteBags: 0, bags: 0, count: 0 };
      monthlyMap[month].count++;
    }
    for (const rp of allRP) {
      const report = allReports.find((r) => r.id === rp.report_id);
      if (!report) continue;
      const month = report.report_date.slice(0, 7);
      if (!monthlyMap[month]) monthlyMap[month] = { tons: 0, wasteBags: 0, bags: 0, count: 0 };
      monthlyMap[month].tons += Number(rp.production_tons);
      monthlyMap[month].bags += Number(rp.production_tons) * BAGS_PER_TON;
    }
    for (const w of allWaste) {
      const rp = allRP.find((r) => r.id === w.report_product_id);
      if (!rp) continue;
      const report = allReports.find((r) => r.id === rp.report_id);
      if (!report) continue;
      const month = report.report_date.slice(0, 7);
      if (!monthlyMap[month]) monthlyMap[month] = { tons: 0, wasteBags: 0, bags: 0, count: 0 };
      monthlyMap[month].wasteBags += w.bags_count;
    }

    const monthly: MonthlySummary[] = Object.entries(monthlyMap)
      .map(([month, v]) => ({
        month,
        totalTons: v.tons,
        totalWasteBags: v.wasteBags,
        wasteRate: calcWasteRate(v.wasteBags, v.bags),
        reportCount: v.count,
      }))
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 12);

    setMonthlyData(monthly);
    setLoading(false);
  }

  const searchLabel = useMemo(() => {
    if (searchMode === 'today') return 'اليوم';
    if (searchMode === 'shift') return SHIFT_LABELS[searchShift];
    if (searchMode === 'day') return searchDate;
    if (searchMode === 'month') return searchMonth;
    return '';
  }, [searchMode, searchShift, searchDate, searchMonth]);

  if (loading) return <LoadingSpinner label="جاري تحميل لوحة التحكم..." />;
  if (!data) return <EmptyState icon={<BarChart3 size={48} />} title="لا توجد بيانات" />;

  const kpis = [
    { label: 'إجمالي الإنتاج', value: `${data.totalTons.toLocaleString('ar-EG')} طن`, icon: <TrendingUp size={24} />, color: 'brand' },
    { label: 'إجمالي الهالك', value: `${data.totalWasteBags.toLocaleString('ar-EG')} شكارة`, icon: <TrendingDown size={24} />, color: 'danger' },
    { label: 'معدل الهالك', value: formatWasteRate(data.totalWasteRate), icon: <Activity size={24} />, color: data.withinLimit ? 'success' : 'danger' },
    { label: 'ماكينات عاملة', value: data.activeMachines.toLocaleString('ar-EG'), icon: <Factory size={24} />, color: 'success' },
    { label: 'ماكينات متوقفة', value: data.inactiveMachines.toLocaleString('ar-EG'), icon: <AlertTriangle size={24} />, color: 'warning' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-800">لوحة التحكم</h1>
        <Link to="/reports/new" className="btn-primary">
          <Package size={18} />
          تقرير جديد
        </Link>
      </div>

      {/* Search Controls */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3 text-slate-600">
          <Search size={18} />
          <span className="font-semibold text-sm">البحث والتصفية</span>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          {([
            { mode: 'today', label: 'اليوم' },
            { mode: 'shift', label: 'بالوردية' },
            { mode: 'day', label: 'باليوم' },
            { mode: 'month', label: 'بالشهر' },
          ] as const).map((opt) => (
            <button
              key={opt.mode}
              onClick={() => setSearchMode(opt.mode)}
              className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                searchMode === opt.mode ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          {searchMode === 'shift' && (
            <select className="input flex-1 min-w-[150px]" value={searchShift} onChange={(e) => setSearchShift(e.target.value as Shift)}>
              {(['A', 'B', 'C', 'D'] as Shift[]).map((s) => (
                <option key={s} value={s}>{SHIFT_LABELS[s]}</option>
              ))}
            </select>
          )}
          {searchMode === 'day' && (
            <input type="date" className="input flex-1 min-w-[150px]" value={searchDate} onChange={(e) => setSearchDate(e.target.value)} dir="ltr" />
          )}
          {searchMode === 'month' && (
            <input type="month" className="input flex-1 min-w-[150px]" value={searchMonth} onChange={(e) => setSearchMonth(e.target.value)} dir="ltr" />
          )}
        </div>
        <div className="mt-3 text-sm text-slate-500">
          عرض بيانات: <strong className="text-brand-600">{searchLabel}</strong> — عدد التقارير: <strong>{data.reportCount}</strong>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((kpi, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center bg-${kpi.color}-100 text-${kpi.color}-600`}>
                {kpi.icon}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 font-medium">{kpi.label}</p>
                <p className="text-lg font-bold text-slate-800 truncate">{kpi.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Daily Production Grouped Chart */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <BarChart3 size={20} className="text-brand-600" />
          <h3 className="font-bold text-slate-800">الإنتاج اليومي للتعبئة والهالك</h3>
          <div className="flex items-center gap-4 mr-auto">
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded bg-brand-500" />تعبئة قديمة (طن)</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded bg-success-500" />تعبئة جديدة (طن)</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded bg-danger-500" />هالك (شكارة)</span>
          </div>
        </div>
        {data.dailyProduction.length > 0 ? (
          <GroupedBarChart data={data.dailyProduction} height={240} />
        ) : (
          <p className="text-slate-400 text-sm text-center py-8">لا توجد بيانات للفترة المحددة</p>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={20} className="text-brand-600" />
            <h3 className="font-bold text-slate-800">إنتاج الماكينات (طن)</h3>
          </div>
          <BarChart data={data.machineProduction} unit=" طن" />
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={20} className="text-danger-600" />
            <h3 className="font-bold text-slate-800">هالك الماكينات (شكارة)</h3>
          </div>
          <BarChart data={data.machineWaste} unit=" شكارة" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <PieChart size={20} className="text-brand-600" />
            <h3 className="font-bold text-slate-800">إنتاج المنتجات (طن)</h3>
          </div>
          <DonutChart data={data.productProduction} />
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <PieChart size={20} className="text-danger-600" />
            <h3 className="font-bold text-slate-800">هالك المنتجات (شكارة)</h3>
          </div>
          <DonutChart data={data.productWaste} />
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Layers size={20} className="text-accent-600" />
          <h3 className="font-bold text-slate-800">أسباب الهالك الأكثر تكراراً</h3>
        </div>
        <BarChart data={data.wasteReasonsData} unit=" شكارة" />
      </div>

      {/* Monthly Summary */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calendar size={20} className="text-brand-600" />
          <h3 className="font-bold text-slate-800">ملخص الشهر</h3>
        </div>
        {monthlyData.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">لا توجد بيانات شهرية</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-right py-2 px-3 font-semibold text-slate-600">الشهر</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-600">عدد التقارير</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-600">الإنتاج (طن)</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-600">الهالك (شكارة)</th>
                  <th className="text-right py-2 px-3 font-semibold text-slate-600">معدل الهالك</th>
                </tr>
              </thead>
              <tbody>
                {monthlyData.map((m) => (
                  <tr key={m.month} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-semibold text-slate-700">{m.month}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.reportCount}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.totalTons.toLocaleString('ar-EG')}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.totalWasteBags.toLocaleString('ar-EG')}</td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${isWithinLimit(m.wasteRate) ? 'bg-success-100 text-success-700' : 'bg-danger-100 text-danger-700'}`}>
                        {formatWasteRate(m.wasteRate)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
