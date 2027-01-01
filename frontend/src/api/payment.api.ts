import { api } from '@/libs/api';
import type { PayProvider } from '@/types/payment.type';

export const getPayProviders = () => api<PayProvider[]>('/payments/providers');

/** Returns the address of the provider's payment page. */
export const startPayment = (orderId: string, provider: PayProvider) => api<{ url: string }>(`/me/orders/${orderId}/pay`, 'POST', { provider });

/** Makes the server ask the provider for the real result. */
export const checkPayment = (orderId: string) => api<{ paid: boolean }>(`/me/orders/${orderId}/payment-check`, 'POST');
