'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as auditApi from '@/api/audit.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { businessKeys } from '@/libs/query-keys';
import type { AuditFilters } from '@/types/audit.type';

const PAGE_SIZE = 25;

/** For Managers and Admins. Covers the last 30 days unless there are dates. */
export function useAuditLogs(wanted: Omit<AuditFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({
    queryKey: businessKeys.auditLogList(id, filters),
    queryFn: () => auditApi.getAuditLogs(id, filters),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useAuditLog(auditLogId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.auditLog(id, auditLogId), queryFn: () => auditApi.getAuditLog(id, auditLogId) });
}
