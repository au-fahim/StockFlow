import type { Metadata } from 'next';
import './portal-theme.css';
import { PortalAccessProvider } from '@/components/portal/PortalAccess';
import PortalShell from '@/components/portal/PortalShell';

export const metadata: Metadata = {
  title: { default: 'Portal', template: '%s | StockFlow' },
  description: 'StockFlow business management portal.',
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalAccessProvider>
      <PortalShell>{children}</PortalShell>
    </PortalAccessProvider>
  );
}
