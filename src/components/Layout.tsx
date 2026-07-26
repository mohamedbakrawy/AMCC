import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  FilePlus,
  ListChecks,
  Settings,
  Users,
  Menu,
  X,
  Factory,
  ChevronLeft,
  LogOut,
  UserCircle,
  ClipboardList,
  Bell,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useNotifications } from '../lib/notifications';
import { Link, useRouter } from '../lib/router';
import { ROLE_LABELS } from '../lib/supabase';
import type { UserRole } from '../lib/supabase';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'لوحة التحكم', icon: <LayoutDashboard size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/reports/new', label: 'تقرير وردية جديد', icon: <FilePlus size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/reports', label: 'التقارير', icon: <ListChecks size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/instructions', label: 'التعليمات', icon: <ClipboardList size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/account', label: 'حسابي', icon: <UserCircle size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/notifications', label: 'الإشعارات', icon: <Bell size={20} />, roles: ['technician', 'supervisor', 'admin', 'assistant', 'counter'] },
  { to: '/settings', label: 'الإعدادات', icon: <Settings size={20} />, roles: ['admin'] },
  { to: '/users', label: 'إدارة المستخدمين', icon: <Users size={20} />, roles: ['admin'] },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const { path, navigate } = useRouter();
  const { unreadCount, visibleNotifications, markAllAsRead, markAsRead } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));
  const isActive = (to: string) => path === to || (to !== '/dashboard' && path.startsWith(to));

  const handleSignOut = () => {
    signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-100">
      <aside
        className={`fixed lg:sticky top-0 right-0 h-screen w-72 bg-brand-900 text-white flex flex-col z-40 transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-3 px-6 py-5 border-b border-brand-800">
          <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center shrink-0">
            <Factory size={24} />
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-base leading-tight">نظام التعبئة والهالك</h1>
            <p className="text-xs text-brand-300">أسمنت العامرية</p>
          </div>
          <button
            className="lg:hidden mr-auto p-1.5 rounded-lg hover:bg-brand-800"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {visibleItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg font-semibold text-sm transition-all ${
                isActive(item.to)
                  ? 'bg-brand-600 text-white shadow-lg'
                  : 'text-brand-200 hover:bg-brand-800 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {isActive(item.to) && <ChevronLeft size={16} className="mr-auto" />}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t border-brand-800">
          <div className="flex items-center gap-3 px-3 py-2 mb-2">
            <div className="w-9 h-9 bg-brand-600 rounded-full flex items-center justify-center font-bold text-sm shrink-0">
              {user?.full_name?.charAt(0) ?? '?'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{user?.full_name || 'مستخدم'}</p>
              <p className="text-xs text-brand-300">{user ? ROLE_LABELS[user.role] : ''}</p>
            </div>
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg hover:bg-brand-800 transition-colors"
                aria-label="الإشعارات"
              >
                <Bell size={20} className="text-brand-200" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-danger-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute bottom-full mb-2 right-0 w-80 max-w-[calc(100vw-2rem)] bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <span className="font-bold text-sm">الإشعارات</span>
                    {unreadCount > 0 && (
                      <button onClick={markAllAsRead} className="text-xs text-brand-600 hover:text-brand-700 font-semibold">
                        تعليم الكل كمقروء
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {visibleNotifications.length === 0 ? (
                      <p className="text-center text-slate-400 text-sm py-6">لا توجد إشعارات</p>
                    ) : (
                      visibleNotifications.slice(0, 20).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markAsRead(n.id)}
                          className={`w-full text-right px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors flex gap-2 ${!n.is_read ? 'bg-brand-50/50' : ''}`}
                        >
                          {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm text-slate-800 truncate">{n.title}</p>
                            <p className="text-xs text-slate-500 line-clamp-2">{n.body}</p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(n.created_at).toLocaleString('ar-EG')}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-brand-200 hover:bg-brand-800 hover:text-white transition-all w-full font-semibold text-sm"
          >
            <LogOut size={18} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>
      {notifOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
      )}

      {mobileOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center gap-3 bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-20">
          <button onClick={() => setMobileOpen(true)} className="p-1.5 rounded-lg hover:bg-slate-100">
            <Menu size={22} />
          </button>
          <span className="font-bold text-slate-800">نظام التعبئة والهالك</span>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl mx-auto w-full">{children}</main>
      </div>
    </div>
  );
}
