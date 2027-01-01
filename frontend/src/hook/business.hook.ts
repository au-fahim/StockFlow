import { queryOptions, skipToken } from '@tanstack/react-query';
import { getActiveBranches, getBusiness } from '@/api/business.api';
import { businessKeys } from '@/libs/query-keys';

/** Pass null while the business is not known yet. */
export const businessQuery = (businessId: string | null) =>
  queryOptions({
    queryKey: businessKeys.detail(businessId),
    queryFn: businessId ? () => getBusiness(businessId) : skipToken,
  });

export const activeBranchesQuery = (businessId: string | null) =>
  queryOptions({
    queryKey: businessKeys.activeBranches(businessId),
    queryFn: businessId ? () => getActiveBranches(businessId) : skipToken,
  });
