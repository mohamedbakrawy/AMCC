import { supabase } from './supabase';
import type {
  Report,
  ReportProduct,
  ReportWaste,
  ReportSorting,
  ReportMachineNote,
  Machine,
  Product,
  WasteReason,
  Technician,
} from './supabase';
import { BAGS_PER_TON, WASTE_LIMIT } from './supabase';

export interface MachineProduction {
  reportProduct: ReportProduct;
  product: Product;
  waste: Array<{ waste: ReportWaste; reason: WasteReason }>;
}

export interface MachineReportData {
  machine: Machine;
  production: MachineProduction[];
  totalTons: number;
  totalBags: number;
  totalWasteBags: number;
  wasteRate: number;
  withinLimit: boolean;
  note: string;
}

export interface PackingLineData {
  machines: MachineReportData[];
  totalTons: number;
  totalWasteBags: number;
  totalBags: number;
  wasteRate: number;
  withinLimit: boolean;
}

export interface FullReportData {
  report: Report;
  oldPacking: PackingLineData;
  newPacking: PackingLineData;
  sorting: ReportSorting | null;
  oldTechnician: Technician | null;
  newTechnician: Technician | null;
  grandTotalTons: number;
  grandTotalWasteBags: number;
  grandTotalBags: number;
  grandWasteRate: number;
  grandWithinLimit: boolean;
  activeMachineCount: number;
}

export function calcWasteRate(totalWasteBags: number, totalBags: number): number {
  if (totalBags === 0) return 0;
  return totalWasteBags / totalBags;
}

export function isWithinLimit(rate: number): boolean {
  return rate <= WASTE_LIMIT + 1e-9;
}

export function formatWasteRate(rate: number): string {
  if (rate === 0) return '0';
  return rate.toFixed(3);
}

export function tonsToBags(tons: number): number {
  return tons * BAGS_PER_TON;
}

export async function fetchFullReport(reportId: string): Promise<FullReportData | null> {
  const { data: report, error: reportError } = await supabase
    .from('reports')
    .select('*')
    .eq('id', reportId)
    .maybeSingle();
  if (reportError || !report) return null;

  const [machinesRes, productsRes, wasteReasonsRes, reportProductsRes, sortingRes, techniciansRes, notesRes] =
    await Promise.all([
      supabase.from('machines').select('*').order('packing_type, sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('waste_reasons').select('*'),
      supabase.from('report_products').select('*').eq('report_id', reportId),
      supabase.from('report_sorting').select('*').eq('report_id', reportId).maybeSingle(),
      supabase.from('technicians').select('*'),
      supabase.from('report_machine_notes').select('*').eq('report_id', reportId),
    ]);

  if (reportProductsRes.error) return null;

  const machines = machinesRes.data as Machine[];
  const products = productsRes.data as Product[];
  const wasteReasons = wasteReasonsRes.data as WasteReason[];
  const reportProducts = reportProductsRes.data as ReportProduct[];
  const sorting = sortingRes.data as ReportSorting | null;
  const technicians = techniciansRes.data as Technician[];
  const machineNotes = (notesRes.data ?? []) as ReportMachineNote[];

  const oldTechnician = technicians.find((t) => t.id === report.old_packing_technician_id) ?? null;
  const newTechnician = technicians.find((t) => t.id === report.new_packing_technician_id) ?? null;

  const reportProductIds = reportProducts.map((rp) => rp.id);
  let wasteMap: Record<string, ReportWaste[]> = {};
  if (reportProductIds.length > 0) {
    const { data: wasteData } = await supabase
      .from('report_waste')
      .select('*')
      .in('report_product_id', reportProductIds);
    if (wasteData) {
      wasteMap = (wasteData as ReportWaste[]).reduce((acc, w) => {
        (acc[w.report_product_id] ??= []).push(w);
        return acc;
      }, {} as Record<string, ReportWaste[]>);
    }
  }

  function buildLineData(packingType: 'old' | 'new'): PackingLineData {
    const lineMachines = machines.filter((m) => m.packing_type === packingType);
    const machineData: MachineReportData[] = lineMachines.map((machine) => {
      const rpList = reportProducts.filter((rp) => rp.machine_id === machine.id);
      const production: MachineProduction[] = rpList.map((rp) => {
        const product = products.find((p) => p.id === rp.product_id)!;
        const waste = (wasteMap[rp.id] ?? []).map((w) => ({
          waste: w,
          reason: wasteReasons.find((r) => r.id === w.waste_reason_id)!,
        }));
        return { reportProduct: rp, product, waste };
      });
      const totalTons = rpList.reduce((sum, rp) => sum + Number(rp.production_tons), 0);
      const totalBags = tonsToBags(totalTons);
      const totalWasteBags = production.reduce(
        (sum, p) => sum + p.waste.reduce((s, w) => s + w.waste.bags_count, 0),
        0,
      );
      const wasteRate = calcWasteRate(totalWasteBags, totalBags);
      return {
        machine,
        production,
        totalTons,
        totalBags,
        totalWasteBags,
        wasteRate,
        withinLimit: isWithinLimit(wasteRate),
        note: machineNotes.find((n) => n.machine_id === machine.id)?.note ?? '',
      };
    });

    const totalTons = machineData.reduce((s, m) => s + m.totalTons, 0);
    const totalBags = machineData.reduce((s, m) => s + m.totalBags, 0);
    const totalWasteBags = machineData.reduce((s, m) => s + m.totalWasteBags, 0);
    const wasteRate = calcWasteRate(totalWasteBags, totalBags);
    return {
      machines: machineData,
      totalTons,
      totalBags,
      totalWasteBags,
      wasteRate,
      withinLimit: isWithinLimit(wasteRate),
    };
  }

  const oldPacking = buildLineData('old');
  const newPacking = buildLineData('new');

  const grandTotalTons = oldPacking.totalTons + newPacking.totalTons;
  const grandTotalBags = oldPacking.totalBags + newPacking.totalBags;
  const grandTotalWasteBags = oldPacking.totalWasteBags + newPacking.totalWasteBags;
  const grandWasteRate = calcWasteRate(grandTotalWasteBags, grandTotalBags);
  const activeMachineCount =
    oldPacking.machines.filter((m) => m.totalTons > 0).length +
    newPacking.machines.filter((m) => m.totalTons > 0).length;

  return {
    report: report as Report,
    oldPacking,
    newPacking,
    sorting,
    oldTechnician,
    newTechnician,
    grandTotalTons,
    grandTotalWasteBags,
    grandTotalBags,
    grandWasteRate,
    grandWithinLimit: isWithinLimit(grandWasteRate),
    activeMachineCount,
  };
}

export async function checkDuplicateReport(
  reportDate: string,
  shift: string,
  excludeId?: string,
): Promise<boolean> {
  let query = supabase.from('reports').select('id').eq('report_date', reportDate).eq('shift', shift);
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query.maybeSingle();
  if (error) return false;
  return !!data;
}
