import type { Attributes } from './product.type';

export type DraftStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

export interface DraftFilters {
  page: number;
  limit: number;
  status?: DraftStatus;
}

export interface ProductDraft {
  id: string;
  jobId: string;
  requestedByUserId: string;
  suggestedCategoryId: string | null;
  productId: string | null;
  status: DraftStatus;
  title: string;
  description: string | null;
  attributes: Attributes | null;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  sourceImageUrl: string | null;
  reviewNote: string | null;
  createdAt: string;
}

/** The AI request that wrote a draft. */
export interface DraftJob {
  id: string;
  status: string;
  model: string;
  errorCode: string | null;
  createdAt: string;
  completedAt: string | null;
}
