'use client';

import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useLogout, useSession } from '@/hook/auth.hook';
import { branchesQuery, businessQuery } from '@/hook/business.hook';
import { errorMessage, type Me, type Membership } from '@/libs/api';
import { authKeys, businessKeys } from '@/libs/query-keys';
import type { Branch, Business } from '@/types/business.type';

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
  signingOut: boolean;
  selectBusiness: (businessId: string) => void;
  selectBranch: (branchId: string | null) => void;
  /** Reads the account, business and branches again without unmounting the open page. */
  reload: () => void;
  signOut: () => void;
}

const PortalAccessContext = createContext<PortalAccessValue | null>(null);

const selectedBusinessKey = 'stockflow.portal.business';
const selectedBranchKey = (businessId: string) => `stockflow.portal.branch.${businessId}`;

export function PortalAccessProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { me, status, error: sessionError } = useSession();
  const [chosenBusinessId, setChosenBusinessId] = useState<string | null>(null);
  const [chosenBranch, setChosenBranch] = useState<{ businessId: string; branchId: string | null } | null>(null);

  // The choices are remembered for this browser tab only.
  const wantedBusinessId = me ? chosenBusinessId ?? window.sessionStorage.getItem(selectedBusinessKey) : null;
  const membership = me?.memberships.find((item) => item.businessId === wantedBusinessId) ?? me?.memberships[0] ?? null;
  const businessId = membership?.businessId ?? null;

  const memberships = me?.memberships ?? [];
  const businesses = useQueries({ queries: memberships.map((item) => businessQuery(item.businessId)) });
  const businessNames = Object.fromEntries(memberships.map((item, index) => [item.businessId, businesses[index]?.data?.name ?? `Business ${index + 1}`]));

  const activeBusiness = useQuery(businessQuery(businessId));
  const activeBranches = useQuery(branchesQuery(businessId, 'ACTIVE'));
  const ready = activeBusiness.data && activeBranches.data;
  const business = ready ? activeBusiness.data : null;
  const branches = (ready && activeBranches.data) || [];
  const contextProblem = status === 'unknown' ? sessionError : ready ? null : activeBusiness.error ?? activeBranches.error;

  const isOpen = (branchId: string | null) => branches.some((branch) => branch.id === branchId);
  const startBranchId = () => {
    const stored = businessId && window.sessionStorage.getItem(selectedBranchKey(businessId));
    if (stored && isOpen(stored)) return stored;
    return branches.length === 1 ? branches[0].id : null;
  };
  const chosen = chosenBranch?.businessId === businessId ? chosenBranch : null;
  const selectedBranchId = chosen && (chosen.branchId === null || isOpen(chosen.branchId)) ? chosen.branchId : startBranchId();

  useEffect(() => {
    if (status === 'out') router.replace(`/portal/login?next=${encodeURIComponent(pathname)}`);
  }, [status, pathname, router]);

  // Access and branches may have changed since the last page, so each page change checks them in the background.
  const checkedPath = useRef(pathname);
  useEffect(() => {
    if (checkedPath.current === pathname) return;
    checkedPath.current = pathname;
    void queryClient.invalidateQueries({ queryKey: authKeys.session() });
    // The new page may have just started loading its own data, which then needs no second request.
    void queryClient.invalidateQueries({ queryKey: businessKeys.all }, { cancelRefetch: false });
  }, [pathname, queryClient]);

  const selectBusiness = (nextBusinessId: string) => {
    if (!memberships.some((item) => item.businessId === nextBusinessId)) return;
    setChosenBusinessId(nextBusinessId);
    setChosenBranch(null);
    window.sessionStorage.setItem(selectedBusinessKey, nextBusinessId);
  };

  const selectBranch = (branchId: string | null) => {
    if (!membership) return;
    if (branchId && !isOpen(branchId)) return;
    if (!branchId && membership.role !== 'ADMIN') return;
    setChosenBranch({ businessId: membership.businessId, branchId });
    const key = selectedBranchKey(membership.businessId);
    if (branchId) window.sessionStorage.setItem(key, branchId);
    else window.sessionStorage.removeItem(key);
  };

  const logout = useLogout(() => {
    window.sessionStorage.removeItem(selectedBusinessKey);
    if (businessId) window.sessionStorage.removeItem(selectedBranchKey(businessId));
    router.replace('/portal/login');
  });

  const value: PortalAccessValue = {
    me,
    membership,
    business,
    branches,
    selectedBusinessId: businessId,
    selectedBranchId,
    selectedBranch: branches.find((branch) => branch.id === selectedBranchId) ?? null,
    businessNames,
    authLoading: status === 'loading',
    redirecting: status === 'out' || status === 'left',
    contextLoading: membership !== null && !ready && !contextProblem,
    contextError: contextProblem ? errorMessage(contextProblem) : '',
    signingOut: logout.isPending,
    selectBusiness,
    selectBranch,
    reload: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.session() });
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
    },
    signOut: () => logout.mutate(),
  };

  return <PortalAccessContext.Provider value={value}>{children}</PortalAccessContext.Provider>;
}

export function usePortalAccess() {
  const context = useContext(PortalAccessContext);
  if (!context) throw new Error('usePortalAccess must be used inside PortalAccessProvider');
  return context;
}

/** The open business. PortalShell shows a page only after the business has loaded. */
export function usePortalBusiness() {
  const { business } = usePortalAccess();
  if (!business) throw new Error('usePortalBusiness must be used inside a page of PortalShell');
  return business;
}
