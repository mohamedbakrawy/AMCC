import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export type UserRole = 'technician' | 'supervisor' | 'admin' | 'assistant' | 'counter';

export interface AppUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  technician_id: string | null;
  created_at: string;
  is_approved: boolean;
  approved_by: string | null;
  approved_at: string | null;
}

export interface Machine {
  id: string;
  name: string;
  packing_type: 'old' | 'new';
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface WasteReason {
  id: string;
  name: string;
  created_at: string;
}

export interface Technician {
  id: string;
  name: string;
  created_at: string;
}

export type Shift = 'A' | 'B' | 'C' | 'D';
export type Period = 'morning' | 'evening' | 'night';
export type ReportStatus = 'draft' | 'pending' | 'approved';

export interface Report {
  id: string;
  report_date: string;
  shift: Shift;
  period: Period;
  old_packing_technician_id: string | null;
  new_packing_technician_id: string | null;
  status: ReportStatus;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportProduct {
  id: string;
  report_id: string;
  machine_id: string;
  product_id: string;
  production_tons: number;
  created_at: string;
}

export interface ReportWaste {
  id: string;
  report_product_id: string;
  waste_reason_id: string;
  bags_count: number;
  created_at: string;
}

export interface ReportSorting {
  id: string;
  report_id: string;
  sorted_lanes_bags: number;
  sorted_amber_bags: number;
  sorted_by: string;
  old_lanes_bags: number;
  old_amber_bags: number;
  old_sorted_by: string;
  new_lanes_bags: number;
  new_amber_bags: number;
  new_sorted_by: string;
  created_at: string;
}

export interface ReportMachineNote {
  id: string;
  report_id: string;
  machine_id: string;
  note: string;
  created_at: string;
}

export interface RolePermissions {
  id: string;
  can_edit_reports: string[];
  can_delete_reports: string[];
  can_approve_reports: string[];
  updated_at: string;
}

export interface Instruction {
  id: string;
  title: string;
  body: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type NotificationType =
  | 'signup'
  | 'report_new'
  | 'report_edit'
  | 'report_pending'
  | 'report_approved'
  | 'report_deleted'
  | 'instruction'
  | 'user_approved'
  | 'user_added';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  target_role: UserRole | null;
  is_read: boolean;
  actor_id: string | null;
  actor_name: string | null;
  resource_id: string | null;
  created_at: string;
}

export const BAGS_PER_TON = 20;
export const WASTE_LIMIT = 0.001;

export const SHIFT_LABELS: Record<Shift, string> = {
  A: 'الوردية A',
  B: 'الوردية B',
  C: 'الوردية C',
  D: 'الوردية D',
};

export const PERIOD_LABELS: Record<Period, string> = {
  morning: 'صباحية',
  evening: 'مسائية',
  night: 'ليلية',
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  draft: 'مسودة',
  pending: 'بانتظار الاعتماد',
  approved: 'معتمد',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'إدارة',
  supervisor: 'مشرف',
  technician: 'فني',
  assistant: 'مساعد',
  counter: 'عداد',
};
