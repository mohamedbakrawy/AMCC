import { Clock } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { NotificationsProvider } from './lib/notifications';
import { RouterProvider, useRouter } from './lib/router';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportFormPage } from './pages/ReportFormPage';
import { ReportsListPage } from './pages/ReportsListPage';
import { ReportViewPage } from './pages/ReportViewPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';
import { AccountPage } from './pages/AccountPage';
import { InstructionsPage } from './pages/InstructionsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { LoadingSpinner } from './components/ui';
import type { UserRole } from './lib/supabase';

function AppRoutes() {
  const { user, loading, signOut } = useAuth();
  const { path, navigate } = useRouter();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner label="جاري التحميل..." />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (!user.is_approved) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950">
        <div className="w-full max-w-md text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 backdrop-blur rounded-2xl mb-4">
            <Clock size={36} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">في انتظار الموافقة</h1>
          <p className="text-brand-300 text-sm mb-6">
            تم إنشاء حسابك بنجاح. يجب أن يقوم مدير النظام بالموافقة على حسابك قبل أن تتمكن من استخدام النظام.
          </p>
          <button
            className="btn-primary w-full"
            onClick={() => { signOut(); navigate('/login'); }}
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  const role: UserRole = user.role;

  const protectedRoutes: Record<string, UserRole[]> = {
    '/settings': ['admin'],
    '/users': ['admin'],
  };

  for (const [route, allowedRoles] of Object.entries(protectedRoutes)) {
    if (path === route || path.startsWith(route + '/')) {
      if (!allowedRoles.includes(role)) {
        return (
          <Layout>
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <p className="text-lg font-bold text-slate-700">لا تملك صلاحية الوصول لهذه الصفحة</p>
            </div>
          </Layout>
        );
      }
    }
  }

  let content: React.ReactNode;

  if (path === '/dashboard') {
    content = <DashboardPage />;
  } else if (path === '/reports/new') {
    content = <ReportFormPage />;
  } else if (path === '/reports') {
    content = <ReportsListPage />;
  } else if (path.match(/^\/reports\/[^/]+\/edit$/)) {
    const id = path.split('/')[2];
    content = <ReportFormPage reportId={id} />;
  } else if (path.match(/^\/reports\/[^/]+$/)) {
    const id = path.split('/')[2];
    content = <ReportViewPage reportId={id} />;
  } else if (path === '/account') {
    content = <AccountPage />;
  } else if (path === '/instructions') {
    content = <InstructionsPage />;
  } else if (path === '/notifications') {
    content = <NotificationsPage />;
  } else if (path === '/settings') {
    content = <SettingsPage />;
  } else if (path === '/users') {
    content = <UsersPage />;
  } else {
    content = <DashboardPage />;
  }

  return <Layout>{content}</Layout>;
}

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider>
        <NotificationsProvider>
          <AppRoutes />
        </NotificationsProvider>
      </RouterProvider>
    </AuthProvider>
  );
}
