import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { supabase } from './supabase';
import { createNotification } from './notifications';
import type { AppUser, UserRole } from './supabase';

const STORAGE_KEY = 'cement_app_user_id';

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string) => Promise<{ error: string | null }>;
  signUp: (email: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) {
      localStorage.removeItem(STORAGE_KEY);
      setUser(null);
    } else {
      setUser(data as AppUser);
    }
  }, []);

  useEffect(() => {
    const storedId = localStorage.getItem(STORAGE_KEY);
    if (storedId) {
      fetchUser(storedId).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [fetchUser]);

  const signIn = useCallback(async (email: string) => {
    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', email.toLowerCase().trim())
      .maybeSingle();
    if (error) return { error: error.message };
    if (!data) return { error: 'البريد الإلكتروني غير مسجل. يرجى إنشاء حساب جديد.' };
    localStorage.setItem(STORAGE_KEY, data.id);
    setUser(data as AppUser);
    return { error: null };
  }, []);

  const signUp = useCallback(async (email: string, fullName: string) => {
    const cleanEmail = email.toLowerCase().trim();
    const { data: existing } = await supabase
      .from('app_users')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();
    if (existing) return { error: 'هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.' };

    const { data, error } = await supabase
      .from('app_users')
      .insert({ email: cleanEmail, full_name: fullName, role: 'technician', is_approved: false })
      .select()
      .single();
    if (error) return { error: error.message };
    localStorage.setItem(STORAGE_KEY, data.id);
    setUser(data as AppUser);
    await createNotification({
      type: 'signup',
      title: 'طلب تسجيل جديد',
      body: `قام ${fullName} بإنشاء حساب جديد بانتظار الموافقة`,
      target_role: 'admin',
      actor_id: data.id,
      actor_name: fullName,
    });
    return { error: null };
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (user) await fetchUser(user.id);
  }, [user, fetchUser]);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function hasRole(user: AppUser | null, ...roles: UserRole[]): boolean {
  return !!user && roles.includes(user.role);
}
