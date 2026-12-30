'use client';

import { CartProvider } from '@/providers/CartContext';
import AssistantChat from '@/components/account/AssistantChat';

export default function StorefrontProviders({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <AssistantChat />
    </CartProvider>
  );
}
