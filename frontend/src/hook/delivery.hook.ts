'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as deliveryApi from '@/api/delivery.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { notify } from '@/libs/notify';
import { businessKeys } from '@/libs/query-keys';
import type { DeliveryPolicyInput } from '@/schemas/delivery.schema';
import type { DeliveryPolicy } from '@/types/delivery.type';

/** Pass null to work on the whole business, which only Admins may do. */
export function useDeliveryPolicies(branchId: string | null) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.deliveryPolicyList(id, branchId), queryFn: () => deliveryApi.getDeliveryPolicies(id, branchId) });
}

const usePolicyMutation = <Variables,>(mutationFn: (businessId: string, variables: Variables) => Promise<unknown>, success: string) => {
  const { id } = usePortalBusiness();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => mutationFn(id, variables),
    onSuccess: () => notify.success(success),
    onSettled: () => queryClient.invalidateQueries({ queryKey: businessKeys.deliveryPolicies(id) }),
  });
};

/** Pass the policy to change it, or null to create one. */
export const useSaveDeliveryPolicy = (branchId: string | null, policy: DeliveryPolicy | null) =>
  usePolicyMutation(
    (businessId, values: DeliveryPolicyInput) =>
      policy ? deliveryApi.updateDeliveryPolicy(businessId, branchId, policy.id, values) : deliveryApi.createDeliveryPolicy(businessId, branchId, values),
    'Delivery policy saved.',
  );

export const useDeactivateDeliveryPolicy = (branchId: string | null) =>
  usePolicyMutation((businessId, policyId: string) => deliveryApi.deactivateDeliveryPolicy(businessId, branchId, policyId), 'Policy deactivated.');
