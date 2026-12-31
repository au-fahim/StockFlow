'use client';

import { CartProvider } from '@/providers/CartContext';
import { SessionProvider } from '@/providers/SessionProvider';
import AssistantChat from '@/components/account/AssistantChat';

export default function StorefrontProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <CartProvider>
        {children}
        <AssistantChat />
      </CartProvider>
    </SessionProvider>
  );
}
