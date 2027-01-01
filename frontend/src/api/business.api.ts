import { api } from '@/libs/api';
import type { StorefrontSettingsInput } from '@/schemas/business.schema';
import type { Business } from '@/types/business.type';

export const getBusiness = (businessId: string) => api<Business>(`/businesses/${businessId}`);

export const updateBusiness = (businessId: string, values: { name: string; slug?: string; settings: Record<string, unknown> }) =>
  api<Business>(`/businesses/${businessId}`, 'PATCH', values);

export const saveStorefront = (businessId: string, values: StorefrontSettingsInput) =>
  api(`/businesses/${businessId}/storefront-branding`, 'PUT', values);
