'use client';

import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import * as draftApi from '@/api/draft.api';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { usePortalMutation } from '@/hook/portal-mutation.hook';
import { businessKeys, storefrontKeys } from '@/libs/query-keys';
import type { ApproveDraftInput, DraftContentInput, GenerateDraftInput } from '@/schemas/draft.schema';
import type { DraftFilters } from '@/types/draft.type';

const PAGE_SIZE = 20;

export function useDrafts(wanted: Omit<DraftFilters, 'limit'>) {
  const { id } = usePortalBusiness();
  const filters = { ...wanted, limit: PAGE_SIZE };
  return useQuery({ queryKey: businessKeys.draftList(id, filters), queryFn: () => draftApi.getDrafts(filters), placeholderData: keepPreviousData });
}

export function useDraft(draftId: string) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.draft(id, draftId), queryFn: () => draftApi.getDraft(draftId) });
}

/** The AI request behind a draft. Its ID is known only after the draft has loaded. */
export function useDraftJob(jobId: string | undefined) {
  const { id } = usePortalBusiness();
  return useQuery({ queryKey: businessKeys.draftJob(id, jobId), queryFn: jobId ? () => draftApi.getDraftJob(jobId) : skipToken });
}

const useDraftMutation = <Variables = void, Result = unknown>(mutationFn: (variables: Variables) => Promise<Result>, success: string) =>
  usePortalMutation((_businessId, variables: Variables) => mutationFn(variables), () => success, (businessId) => [businessKeys.drafts(businessId)]);

export const useGenerateDraft = () => useDraftMutation((values: GenerateDraftInput) => draftApi.generateDraft(values), 'Draft created.');

export const useSaveDraft = (draftId: string) => useDraftMutation((values: DraftContentInput) => draftApi.updateDraft(draftId, values), 'Draft saved.');

export const useSubmitDraft = (draftId: string) => useDraftMutation(() => draftApi.submitDraft(draftId), 'Submitted for review.');

export const useRejectDraft = (draftId: string) => useDraftMutation((note: string) => draftApi.rejectDraft(draftId, note), 'Draft rejected.');

/** Publishes the draft as a product. */
export const useApproveDraft = (draftId: string) =>
  usePortalMutation(
    (_businessId, values: ApproveDraftInput) => draftApi.approveDraft(draftId, values),
    () => 'Approved. The product is now published; make it available at a branch to sell it.',
    (businessId) => [businessKeys.drafts(businessId), businessKeys.products(businessId), storefrontKeys.products()],
  );
