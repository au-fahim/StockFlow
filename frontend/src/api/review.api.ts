import { api } from '@/libs/api';
import type { ReviewInput } from '@/schemas/storefront.schema';
import type { MyReview } from '@/types/storefront.type';

export const getMyReview = (productId: string) => api<MyReview>(`/me/reviews/${productId}`);

export const saveReview = (productId: string, values: ReviewInput) => api(`/me/reviews/${productId}`, 'PUT', values);

export const removeReview = (productId: string) => api(`/me/reviews/${productId}`, 'DELETE');
