import { api } from '@/libs/api';
import type { DeliveryPolicyInput } from '@/schemas/delivery.schema';
import type { DeliveryPolicy } from '@/types/delivery.type';

/** Managers may only use the address of their branch. Without a branch it is the whole business. */
const base = (businessId: string, branchId: string | null) => `/businesses/${businessId}${branchId ? `/branches/${branchId}` : ''}/delivery-policies`;

export const getDeliveryPolicies = (businessId: string, branchId: string | null) => api<DeliveryPolicy[]>(base(businessId, branchId));

export const createDeliveryPolicy = (businessId: string, branchId: string | null, values: DeliveryPolicyInput) =>
  api(base(businessId, branchId), 'POST', values);

export const updateDeliveryPolicy = (businessId: string, branchId: string | null, policyId: string, values: DeliveryPolicyInput) =>
  api(`${base(businessId, branchId)}/${policyId}`, 'PATCH', values);

export const deactivateDeliveryPolicy = (businessId: string, branchId: string | null, policyId: string) =>
  api(`${base(businessId, branchId)}/${policyId}`, 'DELETE');
