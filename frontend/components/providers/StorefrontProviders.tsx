'use client';

import { CartProvider } from '@/app/context/CartContext';
import AssistantChat from '@/components/account/AssistantChat';

export default function StorefrontProviders({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <AssistantChat />
    </CartProvider>
  );
}
