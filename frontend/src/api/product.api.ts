import { apiPage, type Product } from '@/libs/api';

export const getBusinessProducts = (businessId: string, page: number, limit: number) =>
  apiPage<Product[]>(`/products/${businessId}?page=${page}&limit=${limit}`);
