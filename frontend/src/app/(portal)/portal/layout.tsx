import type { Metadata } from 'next';
import './portal-theme.css';
import { PortalAccessProvider } from '@/components/portal/PortalAccess';
import PortalShell from '@/components/portal/PortalShell';
import { brandOf } from '@/libs/branding';
import { getBranding } from '@/libs/branding.server';

// Browsers must not keep portal pages, or tabs show the old store name after it changes.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { name } = brandOf(await getBranding());
  return { title: { default: 'Portal', template: `%s | ${name}` }, description: `${name} business management portal.` };
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalAccessProvider>
      <PortalShell>{children}</PortalShell>
    </PortalAccessProvider>
  );
}
