import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

export function EmptyState({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-slate-300 mb-4">{icon}</div>
      <p className="text-slate-500 font-semibold text-lg">{title}</p>
      {subtitle && <p className="text-slate-400 text-sm mt-1">{subtitle}</p>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-2 bg-danger-50 border border-danger-200 text-danger-700 px-4 py-3 rounded-lg text-sm">
      <AlertCircle size={18} className="shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingSpinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      {label && <p className="mt-3 text-slate-500 text-sm">{label}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: 'draft' | 'pending' | 'approved' }) {
  const config = {
    draft: { label: 'مسودة', class: 'bg-slate-100 text-slate-600' },
    pending: { label: 'بانتظار الاعتماد', class: 'bg-warning-100 text-warning-700' },
    approved: { label: 'معتمد', class: 'bg-success-100 text-success-700' },
  }[status];
  return <span className={`badge ${config.class}`}>{config.label}</span>;
}

export function WasteStatusBadge({ withinLimit }: { withinLimit: boolean }) {
  return withinLimit ? (
    <span className="badge bg-success-100 text-success-700">🟢 ضمن المسموح</span>
  ) : (
    <span className="badge bg-danger-100 text-danger-700">🔴 تجاوز الحد المسموح</span>
  );
}
