import { supabase } from './supabase';
import type { RolePermissions, UserRole } from './supabase';

let cached: RolePermissions | null = null;

export async function fetchPermissions(): Promise<RolePermissions> {
  if (cached) return cached;
  const { data } = await supabase.from('role_permissions').select('*').limit(1).maybeSingle();
  if (data) {
    cached = data as RolePermissions;
    return cached;
  }
  // Fallback defaults
  const fallback: RolePermissions = {
    id: '',
    can_edit_reports: ['technician', 'supervisor', 'admin', 'assistant', 'counter'],
    can_delete_reports: ['admin'],
    can_approve_reports: ['supervisor', 'admin'],
    updated_at: '',
  };
  return fallback;
}

export function clearPermissionsCache() {
  cached = null;
}

export function canEdit(permissions: RolePermissions, role: UserRole): boolean {
  return permissions.can_edit_reports.includes(role);
}

export function canDelete(permissions: RolePermissions, role: UserRole): boolean {
  return permissions.can_delete_reports.includes(role);
}

export function canApprove(permissions: RolePermissions, role: UserRole): boolean {
  return permissions.can_approve_reports.includes(role);
}
