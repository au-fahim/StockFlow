'use client';

import { queryOptions, skipToken, useMutation, useQueryClient } from '@tanstack/react-query';
import { getBranches } from '@/api/branch.api';
import * as businessApi from '@/api/business.api';
import { uploadStoreImage } from '@/libs/cloudinaryUpload';
import { notify } from '@/libs/notify';
import { businessKeys } from '@/libs/query-keys';
import { useBranding } from '@/providers/BrandingProvider';
import type { BusinessSettingsInput, StorefrontSettingsInput } from '@/schemas/business.schema';
import type { BranchStatus, Business } from '@/types/business.type';

/** Pass null while the business is not known yet. */
export const businessQuery = (businessId: string | null) =>
  queryOptions({
    queryKey: businessKeys.detail(businessId),
    queryFn: businessId ? () => businessApi.getBusiness(businessId) : skipToken,
  });

export const branchesQuery = (businessId: string | null, status: BranchStatus) =>
  queryOptions({
    queryKey: businessKeys.branchList(businessId, status),
    queryFn: businessId ? () => getBranches(businessId, status) : skipToken,
  });

export function useSaveBusinessSettings(business: Business) {
  const queryClient = useQueryClient();
  const { refresh: refreshBranding } = useBranding();
  return useMutation({
    mutationFn: async ({ name, slug, returnWindowDays }: BusinessSettingsInput) => {
      // PATCH replaces the whole settings object, so start from the newest copy.
      const latest = await businessApi.getBusiness(business.id);
      return businessApi.updateBusiness(business.id, {
        name,
        ...(slug !== business.slug ? { slug } : {}),
        settings: { ...latest.settings, returnWindowDays },
      });
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(businessQuery(business.id).queryKey, saved);
      notify.success('Business settings saved.');
      void refreshBranding();
    },
  });
}

export function useSaveStorefront(businessId: string) {
  const queryClient = useQueryClient();
  const { refresh: refreshBranding } = useBranding();
  return useMutation({
    mutationFn: (values: StorefrontSettingsInput) => businessApi.saveStorefront(businessId, values),
    onSuccess: () => {
      notify.success('Storefront settings saved.');
      return Promise.all([queryClient.invalidateQueries({ queryKey: businessKeys.detail(businessId), exact: true }), refreshBranding()]);
    },
  });
}

export function useUploadImage(businessId: string) {
  return useMutation({
    mutationFn: (file: File) => uploadStoreImage(businessId, file),
    onSuccess: () => notify.success('Image uploaded. Save to keep it.'),
  });
}
