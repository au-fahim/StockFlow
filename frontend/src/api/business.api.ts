import { api, type Branch, type Business } from '@/libs/api';

export const getBusiness = (businessId: string) => api<Business>(`/businesses/${businessId}`);

export const getActiveBranches = (businessId: string) => api<Branch[]>(`/businesses/${businessId}/branches?status=ACTIVE`);
