'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type BusinessMembership, type BusinessRole, type Me } from '@/lib/api';

interface DashboardContextValue {
  me: Me | null;
  membership: BusinessMembership | null;
  businessId: string | null;
  role: BusinessRole | null;
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  loading: boolean;
}

const DashboardContext = createContext<DashboardContextValue>({
  me: null,
  membership: null,
  businessId: null,
  role: null,
  isAdmin: false,
  isManager: false,
  isStaff: false,
  loading: true,
});

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api<Me>('/auth/me')
      .then((user) => {
        if (active) setMe(user);
      })
      .catch(() => {
        if (active) setMe(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const membership = me?.membership ?? me?.memberships?.[0] ?? null;
  const role = membership?.role ?? null;
  const businessId = membership?.businessId ?? null;

  return (
    <DashboardContext.Provider
      value={{
        me,
        membership,
        businessId,
        role,
        isAdmin: role === 'ADMIN',
        isManager: role === 'MANAGER',
        isStaff: role === 'STAFF',
        loading,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  return useContext(DashboardContext);
}
