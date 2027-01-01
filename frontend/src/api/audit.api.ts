import { api, apiPage } from '@/libs/api';
import type { AuditFilters, AuditLog } from '@/types/audit.type';
import { toQuery } from '@/utils/query';

const auditLogs = (businessId: string) => `/businesses/${businessId}/audit-logs`;

export const getAuditLogs = (businessId: string, filters: AuditFilters) => apiPage<AuditLog[]>(`${auditLogs(businessId)}?${toQuery(filters)}`);

export const getAuditLog = (businessId: string, auditLogId: string) => api<AuditLog>(`${auditLogs(businessId)}/${auditLogId}`);
