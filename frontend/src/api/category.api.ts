import { api } from '@/libs/api';
import type { CategoryInput } from '@/schemas/product.schema';
import type { Category } from '@/types/product.type';

const base = (businessId: string) => `/businesses/${businessId}/categories`;

export const getCategories = (businessId: string, activeOnly: boolean) => api<Category[]>(`${base(businessId)}${activeOnly ? '?status=ACTIVE' : ''}`);

export const createCategory = (businessId: string, name: string) => api<Category>(base(businessId), 'POST', { name });

export const updateCategory = (businessId: string, categoryId: string, values: Partial<CategoryInput> | Pick<Category, 'status'>) =>
  api<Category>(`${base(businessId)}/${categoryId}`, 'PATCH', values);

export const deleteCategory = (businessId: string, categoryId: string) => api(`${base(businessId)}/${categoryId}`, 'DELETE');
