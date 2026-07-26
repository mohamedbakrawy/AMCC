import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { supabase } from './supabase';
import type { AppNotification, NotificationType } from './supabase';
import { useAuth } from './auth';

export interface NotificationSetting {
  id: string;
  type: NotificationType;
  label: string;
  is_enabled: boolean;
  target_all: boolean;
  updated_at: string;
}

export async function createNotification(n: {
  type: NotificationType;
  title: string;
  body: string;
  target_role?: string | null;
  actor_id?: string | null;
  actor_name?: string | null;
  resource_id?: string | null;
}): Promise<void> {
  const { data: setting } = await supabase
    .from('notification_settings')
    .select('is_enabled, target_all')
    .eq('type', n.type)
    .maybeSingle();
  if (setting && !setting.is_enabled) return;
  const targetRole = setting && !setting.target_all ? (n.target_role ?? null) : null;
  await supabase.from('notifications').insert({
    type: n.type,
    title: n.title,
    body: n.body,
    target_role: targetRole,
    actor_id: n.actor_id ?? null,
    actor_name: n.actor_name ?? null,
    resource_id: n.resource_id ?? null,
  });
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  visibleNotifications: AppNotification[];
  settings: NotificationSetting[];
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  pushNotification: (n: {
    type: NotificationType;
    title: string;
    body: string;
    target_role?: string | null;
    actor_id?: string | null;
    actor_name?: string | null;
    resource_id?: string | null;
  }) => Promise<void>;
  refresh: () => Promise<void>;
  updateSetting: (type: NotificationType, patch: Partial<Pick<NotificationSetting, 'is_enabled' | 'target_all'>>) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [settings, setSettings] = useState<NotificationSetting[]>([]);

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setNotifications((data as AppNotification[]) ?? []);
  }, []);

  const refreshSettings = useCallback(async () => {
    const { data } = await supabase
      .from('notification_settings')
      .select('*')
      .order('updated_at', { ascending: true });
    setSettings((data as NotificationSetting[]) ?? []);
  }, []);

  useEffect(() => {
    refresh();
    refreshSettings();
    const channel = supabase
      .channel('notifications-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        refresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notification_settings' }, () => {
        refreshSettings();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [refresh, refreshSettings]);

  const visibleNotifications = notifications.filter(
    (n) => !n.target_role || n.target_role === user?.role,
  );

  const unreadCount = visibleNotifications.filter((n) => !n.is_read).length;

  const markAsRead = useCallback(async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }, []);

  const markAllAsRead = useCallback(async () => {
    const ids = visibleNotifications.filter((n) => !n.is_read).map((n) => n.id);
    if (ids.length === 0) return;
    await supabase.from('notifications').update({ is_read: true }).in('id', ids);
    setNotifications((prev) => prev.map((n) => (n.is_read ? n : { ...n, is_read: true })));
  }, [visibleNotifications]);

  const pushNotification = useCallback(async (n: {
    type: NotificationType;
    title: string;
    body: string;
    target_role?: string | null;
    actor_id?: string | null;
    actor_name?: string | null;
    resource_id?: string | null;
  }) => {
    const setting = settings.find((s) => s.type === n.type);
    if (setting && !setting.is_enabled) return;
    await supabase.from('notifications').insert({
      type: n.type,
      title: n.title,
      body: n.body,
      target_role: setting && !setting.target_all ? (n.target_role ?? null) : null,
      actor_id: n.actor_id ?? null,
      actor_name: n.actor_name ?? null,
      resource_id: n.resource_id ?? null,
    });
    refresh();
  }, [refresh, settings]);

  const updateSetting = useCallback(async (type: NotificationType, patch: Partial<Pick<NotificationSetting, 'is_enabled' | 'target_all'>>) => {
    setSettings((prev) => prev.map((s) => (s.type === type ? { ...s, ...patch } : s)));
    await supabase
      .from('notification_settings')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('type', type);
    refreshSettings();
  }, [refreshSettings]);

  return (
    <NotificationsContext.Provider
      value={{ notifications, unreadCount, visibleNotifications, settings, markAsRead, markAllAsRead, pushNotification, refresh, updateSetting }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
}
