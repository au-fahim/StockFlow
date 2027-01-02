'use client';

import { CartProvider } from '@/providers/CartContext';
import AssistantChat from '@/components/account/AssistantChat';
import GoogleWelcome from '@/components/account/GoogleWelcome';

export default function StorefrontProviders({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <AssistantChat />
      <GoogleWelcome />
    </CartProvider>
  );
}
