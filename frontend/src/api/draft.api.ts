import { api, apiPage } from '@/libs/api';
import type { ApproveDraftInput, DraftContentInput, GenerateDraftInput } from '@/schemas/draft.schema';
import type { DraftFilters, DraftJob, ProductDraft } from '@/types/draft.type';
import { toQuery } from '@/utils/query';

const one = (draftId: string) => `/product-drafts/${draftId}`;

/** The drafts the person may see, newest first. */
export const getDrafts = (filters: DraftFilters) => apiPage<ProductDraft[]>(`/product-drafts?${toQuery(filters)}`);

export const getDraft = (draftId: string) => api<ProductDraft>(one(draftId));

export const getDraftJob = (jobId: string) => api<DraftJob>(`/ai/product-onboarding/${jobId}`);

/** Takes up to 30 seconds, because the answer waits for the AI. */
export const generateDraft = (values: GenerateDraftInput) => api<{ draft: ProductDraft }>('/ai/product-onboarding', 'POST', values);

export const updateDraft = (draftId: string, values: DraftContentInput) => api<ProductDraft>(one(draftId), 'PATCH', values);

export const submitDraft = (draftId: string) => api(`${one(draftId)}/submit-for-review`, 'POST');

export const approveDraft = (draftId: string, values: ApproveDraftInput) => api(`${one(draftId)}/approve`, 'POST', values);

export const rejectDraft = (draftId: string, note: string) => api(`${one(draftId)}/reject`, 'POST', { note });
