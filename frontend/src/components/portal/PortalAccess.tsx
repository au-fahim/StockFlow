'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api, ApiError, type Branch, type Business, type Me, type Membership } from '@/libs/api';

interface PortalAccessValue {
  me: Me | null;
  membership: Membership | null;
  business: Business | null;
  branches: Branch[];
  selectedBusinessId: string | null;
  selectedBranchId: string | null;
  selectedBranch: Branch | null;
  businessNames: Record<string, string>;
  authLoading: boolean;
  redirecting: boolean;
  contextLoading: boolean;
  contextError: string;
  selectBusiness: (businessId: string) => void;
  selectBranch: (branchId: string | null) => void;
  reload: () => void;
  /** Reads the business again without unmounting the open page. */
  refreshBusiness: () => Promise<void>;
  signOut: () => Promise<void>;
}

const PortalAccessContext = createContext<PortalAccessValue | null>(null);

const selectedBusinessKey = 'stockflow.portal.business';
const selectedBranchKey = (businessId: string) => `stockflow.portal.branch.${businessId}`;

export function PortalAccessProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [businessNames, setBusinessNames] = useState<Record<string, string>>({});
  const [authLoading, setAuthLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState('');

  const loadMe = useCallback(async () => {
    setAuthLoading(true);
    setRedirecting(false);
    setContextError('');
    try {
      const currentUser = await api<Me>('/auth/me');
      setMe(currentUser);
      const storedBusinessId = window.sessionStorage.getItem(selectedBusinessKey);
      const businessId = currentUser.memberships.some((item) => item.businessId === storedBusinessId)
        ? storedBusinessId
        : currentUser.memberships[0]?.businessId ?? null;
      setSelectedBusinessId(businessId);
      if (businessId) window.sessionStorage.setItem(selectedBusinessKey, businessId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setRedirecting(true);
        router.replace(`/portal/login?next=${encodeURIComponent(pathname)}`);
      } else {
        setContextError(error instanceof Error ? error.message : 'Could not load your account.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, [pathname, router]);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const membership = useMemo(
    () => me?.memberships.find((item) => item.businessId === selectedBusinessId) ?? null,
    [me, selectedBusinessId],
  );

  useEffect(() => {
    if (!me?.memberships.length) return;
    let current = true;

    void Promise.all(
      me.memberships.map(async (item, index) => {
        try {
          const result = await api<Business>(`/businesses/${item.businessId}`);
          return [item.businessId, result.name] as const;
        } catch {
          return [item.businessId, `Business ${index + 1}`] as const;
        }
      }),
    ).then((entries) => {
      if (current) setBusinessNames(Object.fromEntries(entries));
    });

    return () => {
      current = false;
    };
  }, [me]);

  useEffect(() => {
    if (!membership) {
      setBusiness(null);
      setBranches([]);
      setSelectedBranchId(null);
      return;
    }

    let current = true;
    setContextLoading(true);
    setContextError('');
    setSelectedBranchId(null);

    void Promise.all([
      api<Business>(`/businesses/${membership.businessId}`),
      api<Branch[]>(`/businesses/${membership.businessId}/branches?status=ACTIVE`),
    ])
      .then(([activeBusiness, availableBranches]) => {
        if (!current) return;
        setBusiness(activeBusiness);
        setBranches(availableBranches);
        const storedBranchId = window.sessionStorage.getItem(selectedBranchKey(membership.businessId));
        const storedIsAvailable = availableBranches.some((branch) => branch.id === storedBranchId);
        const initialBranchId = storedIsAvailable
          ? storedBranchId
          : availableBranches.length === 1
            ? availableBranches[0].id
            : null;
        setSelectedBranchId(initialBranchId);
        if (initialBranchId) window.sessionStorage.setItem(selectedBranchKey(membership.businessId), initialBranchId);
      })
      .catch((error: unknown) => {
        if (current) setContextError(error instanceof Error ? error.message : 'Could not load business context.');
      })
      .finally(() => {
        if (current) setContextLoading(false);
      });

    return () => {
      current = false;
    };
  }, [membership]);

  const selectBusiness = (businessId: string) => {
    if (!me?.memberships.some((item) => item.businessId === businessId)) return;
    setSelectedBusinessId(businessId);
    setSelectedBranchId(null);
    window.sessionStorage.setItem(selectedBusinessKey, businessId);
  };

  const selectBranch = (branchId: string | null) => {
    if (!membership) return;
    if (branchId && !branches.some((branch) => branch.id === branchId)) return;
    if (!branchId && membership.role !== 'ADMIN') return;
    setSelectedBranchId(branchId);
    const key = selectedBranchKey(membership.businessId);
    if (branchId) window.sessionStorage.setItem(key, branchId);
    else window.sessionStorage.removeItem(key);
  };

  const refreshBusiness = async () => {
    if (!membership) return;
    const latest = await api<Business>(`/businesses/${membership.businessId}`).catch(() => null);
    // The user may have switched to another business meanwhile.
    if (latest) setBusiness((open) => (open && open.id !== latest.id ? open : latest));
  };

  const signOut = async () => {
    try {
      await api('/auth/logout', 'POST');
      window.sessionStorage.removeItem(selectedBusinessKey);
      if (membership) window.sessionStorage.removeItem(selectedBranchKey(membership.businessId));
      router.replace('/portal/login');
    } catch (error) {
      setContextError(error instanceof Error ? error.message : 'Could not sign out.');
    }
  };

  const selectedBranch = branches.find((branch) => branch.id === selectedBranchId) ?? null;
  const value: PortalAccessValue = {
    me,
    membership,
    business,
    branches,
    selectedBusinessId,
    selectedBranchId,
    selectedBranch,
    businessNames,
    authLoading,
    redirecting,
    contextLoading,
    contextError,
    selectBusiness,
    selectBranch,
    reload: () => void loadMe(),
    refreshBusiness,
    signOut,
  };

  return <PortalAccessContext.Provider value={value}>{children}</PortalAccessContext.Provider>;
}

export function usePortalAccess() {
  const context = useContext(PortalAccessContext);
  if (!context) throw new Error('usePortalAccess must be used inside PortalAccessProvider');
  return context;
}
